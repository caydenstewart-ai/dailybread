import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { launchBrowser, openPage, viewports } from "../scripts/browser.mjs";
import { serve } from "../scripts/serve.mjs";

let server;
let browser;
before(async () => {
  server = await serve(process.env.BAKEHOUSE_DIST || "dist");
  browser = await launchBrowser();
});
after(async () => {
  await browser?.close();
  await server?.close();
});

async function journey(viewport, run) {
  const page = await openPage(browser, viewport);
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  try {
    await run(page, server.origin);
    assert.deepEqual(errors, []);
  } finally {
    await page.close();
  }
}

const pickupBakery = (page) => page.locator("#bakery");
const pickupDate = (page) => page.locator("#pickup-day");
const cart = (page) => page.getByRole("button", { name: /^Cart \(/ });
const datesOf = async (date) =>
  (
    await date.locator("option").evaluateAll((options) => options.map((option) => option.value))
  ).filter(Boolean);
const review = (page) => page.getByRole("button", { name: "Review order · demo" });
async function addRewena(page, origin, quantity = 1) {
  await page.goto(origin + "/#p-3");
  for (let count = 1; count < quantity; count++) {
    await page.getByRole("button", { name: "Increase product quantity" }).click();
  }
  await page.getByLabel("Slicing").selectOption({ label: "Toast slice · $13.00" });
  await page.getByRole("button", { name: "Add to cart", exact: true }).click();
  await cart(page).click();
  await page.getByRole("heading", { name: "Your cart" }).waitFor();
}

for (const viewport of viewports) {
  test(`${viewport.name} keeps the internal holiday route and reloads the saved New Lynn date`, () =>
    journey(viewport, async (page, origin) => {
      await page.goto(origin);
      await page.locator(".bar").getByRole("link", { name: "Holiday hours" }).click();
      assert.equal(page.url(), origin + "/holiday-hours");
      await page.getByRole("heading", { name: "Holiday hours", exact: true }).waitFor();
      assert.equal(await page.locator(".holiday-bakery").count(), 10);
      await addRewena(page, origin);
      await pickupBakery(page).selectOption("New Lynn");
      assert.ok(!(await datesOf(pickupDate(page))).includes("2026-12-24"));
      await pickupDate(page).selectOption("2026-12-16");
      await page.reload();
      await page.getByText(/Pickup at New Lynn · Wed, 16 December/).waitFor();
      assert.equal(await pickupBakery(page).inputValue(), "New Lynn");
      assert.equal(await pickupDate(page).inputValue(), "2026-12-16");
      await review(page).click();
      assert.match(
        await page.locator(".review-items").innerText(),
        /Rēwena sourdough · Toast slice · \$13.00/,
      );
    }));
}

test("Panettone intersects dates with the bakery schedule and restores delivery after removal", () =>
  journey(viewports[0], async (page, origin) => {
    await page.goto(origin + "/#p-46");
    await page.getByRole("button", { name: "Add preorder to cart" }).click();
    await cart(page).click();
    assert.equal(await page.getByRole("radio", { name: "Local delivery" }).isDisabled(), true);
    await pickupBakery(page).selectOption("Federal St");
    assert.deepEqual(await datesOf(pickupDate(page)), ["2026-12-17"]);
    await page.getByRole("button", { name: "Remove Panettone classico from cart" }).click();
    await page.getByText("Your cart is empty.").waitFor();
    await addRewena(page, origin);
    assert.equal(await page.getByRole("radio", { name: "Local delivery" }).isEnabled(), true);
  }));

test("the Auckland cutoff closes a stale review and clears the pickup date", () =>
  journey(viewports[0], async (page, origin) => {
    await addRewena(page, origin);
    await pickupBakery(page).selectOption("New Lynn");
    await pickupDate(page).selectOption("2026-12-16");
    await review(page).click();
    await page.getByRole("dialog").waitFor();
    await page.clock.setFixedTime(new Date("2026-12-12T23:00:00Z"));
    await page.evaluate(() => window.dispatchEvent(new Event("focus")));
    await page.getByRole("dialog").waitFor({ state: "hidden" });
    assert.equal(await pickupDate(page).inputValue(), "");
    assert.match(await page.locator("#pickup-message").innerText(), /cutoff/);
  }));

test("the original saved cart migrates without replacing the retired gift card", () =>
  journey(viewports[1], async (page, origin) => {
    await page.addInitScript(() => {
      localStorage.setItem("dailybread-demo-cart", JSON.stringify({ "39_3": 1, "3_2": 2 }));
    });
    await page.goto(origin + "/#cart");
    assert.match(await page.locator("#cart-catalogue-update").innerText(), /NZ\$25 gift card/);
    assert.equal(await page.locator("#tot").innerText(), "$26.00");
    assert.match(await page.locator("#items").innerText(), /Toast slice/);
    await page.getByRole("radio", { name: "Local delivery" }).check();
    await page.locator("#postcode-form input").fill("0600");
    assert.match(await page.locator("#delivery-cost").innerText(), /\$38.00/);
    await review(page).click();
    assert.match(await page.locator(".fulfilment").innerText(), /Local delivery to 0600/);
  }));

test("search, category controls, galleries and location menus still work", () =>
  journey(viewports[1], async (page, origin) => {
    await page.goto(origin);
    await page.getByRole("searchbox", { name: "Search products" }).fill("rewena");
    await page.locator("#suggestions").getByRole("link", { name: "Rēwena sourdough" }).click();
    await page.getByRole("heading", { name: "Rēwena sourdough" }).waitFor();
    await page.goto(origin + "/#shop-christmas");
    await page.getByRole("link", { name: "Panettone classico", exact: true }).click();
    const image = page.locator("#pd .pim");
    await image.waitFor();
    await page.locator("#pd [data-photo='1']").press("Enter");
    assert.equal(await image.getAttribute("src"), "product-panettone-detail.jpg");
    await page.goto(origin + "/#locations");
    await page.getByRole("link", { name: "View menu for New Lynn" }).click();
    await page.getByText(/Reduced menu/).waitFor();
    await page.goto(origin + "/#catering");
    await page.locator("#dish-query").fill("sandwich");
    assert.match(await page.locator("#dish-count").innerText(), /found/);
    assert.match(
      await page.getByRole("link", { name: "Order catering" }).getAttribute("href"),
      /deliverectdirect/,
    );
  }));

for (const width of [320, 390, 768, 1440]) {
  test(`key pages fit the ${width}px layout`, () =>
    journey({ width, height: 844, hasTouch: width < 768 }, async (page, origin) => {
      for (const route of ["/", "/#shop", "/#p-3", "/?preview=cart#cart", "/holiday-hours"]) {
        await page.goto(origin + route);
        assert.ok(
          await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1),
          route + " overflow",
        );
      }
    }));
}
