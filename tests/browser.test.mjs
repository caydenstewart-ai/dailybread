import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { launchBrowser, openPage, viewports } from "../scripts/browser.mjs";
import { serve } from "../scripts/serve.mjs";

let server;
let browser;
const isolatedBrowser = process.env.BAKEHOUSE_BROWSER_PER_TEST === "1";
before(async () => {
  server = await serve(process.env.BAKEHOUSE_DIST || "dist");
  if (!isolatedBrowser) browser = await launchBrowser();
});
after(async () => {
  await browser?.close();
  await server?.close();
});

async function journey(viewport, run) {
  const instance = browser ?? (await launchBrowser());
  const page = await openPage(instance, viewport);
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  try {
    await run(page, server.origin);
    assert.deepEqual(errors, []);
  } finally {
    await page.context().close();
    if (isolatedBrowser) await instance.close();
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

test("browser metadata follows storefront navigation and keeps the share URL on the home document", () =>
  journey(viewports[1], async (page, origin) => {
    await page.goto(origin + "/#locations");
    const description = page.locator('meta[name="description"]');
    const canonical = page.locator('link[rel="canonical"]');
    const homeUrl = await canonical.getAttribute("href");
    assert.equal(new URL(homeUrl).pathname, "/");
    assert.equal(await page.title(), "Auckland Bakery Locations & Opening Hours | Daily Bread");
    assert.match(await description.getAttribute("content"), /Find your nearest Daily Bread bakery/);

    await page.goto(origin + "/#p-3");
    await page.locator("#v-product.on").waitFor();
    assert.equal(await page.title(), "Rēwena sourdough | Daily Bread");
    assert.match(await description.getAttribute("content"), /fermented potato starter/);
    assert.equal(await canonical.getAttribute("href"), homeUrl);
    assert.equal(await page.locator('meta[property="og:url"]').getAttribute("content"), homeUrl);

    await page.goBack();
    await page.locator("#v-locations.on").waitFor();
    assert.equal(await page.title(), "Auckland Bakery Locations & Opening Hours | Daily Bread");
    await page.goto(origin + "/#unknown-route");
    await page.locator("#v-home.on").waitFor();
    assert.equal(await page.title(), "Daily Bread | Auckland Bakery & Deli");

    const holiday = await page.request.get(origin + "/holiday-hours");
    assert.ok(holiday.ok());
    assert.match(
      await holiday.text(),
      /property="og:url" content="https?:\/\/[^"]+\/holiday-hours"/,
    );
    for (const [path, type] of [
      ["/favicon.ico", "image/vnd.microsoft.icon"],
      ["/favicon-96.png", "image/png"],
      ["/apple-touch-icon.png", "image/png"],
      ["/social-bakehouse.jpg", "image/jpeg"],
    ]) {
      const asset = await page.request.get(origin + path);
      assert.ok(asset.ok(), path);
      assert.equal(asset.headers()["content-type"], type);
    }
  }));

async function addRewena(page, origin, quantity = 1) {
  await page.goto(origin + "/#p-3");
  for (let count = 1; count < quantity; count++) {
    await page.getByRole("button", { name: "Increase product quantity" }).click();
  }
  await page
    .getByRole("combobox", { name: /^slicing$/i })
    .selectOption({ label: "Toast slice · $13.00" });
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
      await page.locator(".holiday-bakery").first().waitFor();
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

const layoutSizes = [320, 375, 390, 430, 768, 1024, 1280, 1440, 1920]
  .map((width) => [width, 844])
  .concat([
    [812, 375],
    [844, 390],
  ]);
for (const [width, height] of layoutSizes) {
  test(`key pages fit the ${width}×${height} layout`, () =>
    journey({ width, height, hasTouch: width < 768 || height < 450 }, async (page, origin) => {
      for (const route of ["/", "/#shop", "/#p-3", "/?preview=cart#cart", "/holiday-hours"]) {
        await page.goto(origin + route);
        assert.ok(
          await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1),
          route + " overflow",
        );
      }
    }));
}

test("browsing a product pickup date preserves both variants and the saved cart date", () =>
  journey(viewports[1], async (page, origin) => {
    await page.goto(origin + "/#p-3");
    const slicing = page.getByRole("combobox", { name: /^slicing$/i });
    const add = page.getByRole("button", { name: "Add to cart", exact: true });
    for (const label of ["Toast slice · $13.00", "Sandwich slice · $13.00"]) {
      await slicing.selectOption({ label });
      await add.click();
    }
    await cart(page).click();
    await pickupBakery(page).selectOption("New Lynn");
    await pickupDate(page).selectOption("2026-12-19");
    await page.goto(origin + "/#p-3");
    await page.locator("#product-pickup summary").click();
    await page.locator("#product-pickup").getByLabel("Pickup date").selectOption("2026-12-18");
    await cart(page).click();
    await page.getByText(/Pickup at New Lynn · Sat, 19 December/).waitFor();
    await page.reload();
    await page.getByText(/Pickup at New Lynn · Sat, 19 December/).waitFor();
    assert.equal(await page.locator("#tot").innerText(), "$26.00");
    assert.match(await page.locator("#items").innerText(), /Toast slice/);
    assert.match(await page.locator("#items").innerText(), /Sandwich slice/);
    await review(page).click();
    assert.match(await page.locator(".fulfilment").innerText(), /Sat, 19 December/);
  }));

test("pickup edits require Save and keep the previous pickup on Cancel", () =>
  journey(viewports[0], async (page, origin) => {
    await addRewena(page, origin);
    await pickupBakery(page).selectOption("New Lynn");
    await pickupDate(page).selectOption("2026-12-19");
    const edit = page.getByRole("button", { name: "Edit pickup" });
    await edit.click();
    await pickupBakery(page).selectOption("Federal St");
    assert.equal(await pickupDate(page).inputValue(), "");
    await page.getByRole("button", { name: "Cancel", exact: true }).click();
    await page.getByText(/Pickup at New Lynn · Sat, 19 December/).waitFor();
    await edit.click();
    await pickupDate(page).selectOption("2026-12-18");
    await page.getByText("Saving changes pickup for all items in your cart.").waitFor();
    await page.getByRole("button", { name: "Save pickup" }).click();
    await page.reload();
    await page.getByText(/Pickup at New Lynn · Fri, 18 December/).waitFor();
  }));

test("an incompatible preorder asks for a pickup change before adding anything", () =>
  journey(viewports[1], async (page, origin) => {
    await addRewena(page, origin);
    await pickupBakery(page).selectOption("New Lynn");
    await pickupDate(page).selectOption("2026-12-19");
    await page.goto(origin + "/#p-46");
    await page.getByRole("button", { name: "Add preorder to cart" }).click();
    const conflict = page.locator("#product-pickup-conflict");
    assert.match(await conflict.innerText(), /unavailable on your saved pickup date/);
    await conflict.getByRole("link", { name: "View cart" }).click();
    await page.getByText(/Pickup at New Lynn · Sat, 19 December/).waitFor();
    assert.equal(await page.locator("[data-cart-line]").count(), 1);
    await page.getByRole("button", { name: "Edit pickup" }).click();
    await pickupDate(page).selectOption("2026-12-18");
    await page.getByRole("button", { name: "Save pickup" }).click();
    await page.goto(origin + "/#p-46");
    await page.getByRole("button", { name: "Add preorder to cart" }).click();
    await cart(page).click();
    await page.getByText(/Pickup at New Lynn · Fri, 18 December/).waitFor();
    assert.equal(await page.locator("[data-cart-line]").count(), 2);
  }));

test("product labels distinguish earliest availability from a saved pickup", () =>
  journey(viewports[1], async (page, origin) => {
    await page.clock.setFixedTime(new Date("2026-12-13T22:00:00Z"));
    await page.goto(origin + "/#p-3");
    const summary = page.locator("#product-pickup-date");
    assert.match(await summary.innerText(), /Earliest pickup: Thu, 17 December/);
    await page.locator("#product-pickup summary").click();
    await page.locator("#product-bakery").selectOption("New Lynn");
    await page.locator("#product-pickup-day").selectOption("2026-12-19");
    await page.getByRole("button", { name: "Add to cart", exact: true }).click();
    await cart(page).click();
    await page.getByText(/Pickup at New Lynn · Sat, 19 December/).waitFor();
    await page.goto(origin + "/#p-3");
    assert.match(await summary.innerText(), /Saved pickup · New Lynn · Sat, 19 December/);
    await page.locator("#product-pickup summary").click();
    assert.equal((await datesOf(page.locator("#product-pickup-day")))[0], "2026-12-17");
  }));

test("product pickup dates refresh at Auckland noon without rescheduling the cart", () =>
  journey(viewports[1], async (page, origin) => {
    await page.clock.setFixedTime(new Date("2026-12-13T22:59:00Z"));
    await addRewena(page, origin);
    await pickupBakery(page).selectOption("New Lynn");
    await pickupDate(page).selectOption("2026-12-19");
    await page.goto(origin + "/#p-3");
    await page.locator("#product-pickup summary").click();
    const productDate = page.locator("#product-pickup-day");
    await productDate.selectOption("2026-12-17");
    await page.clock.setFixedTime(new Date("2026-12-13T23:00:00Z"));
    await page.evaluate(() => window.dispatchEvent(new Event("focus")));
    assert.equal(await productDate.inputValue(), "");
    assert.equal((await datesOf(productDate))[0], "2026-12-18");
    await cart(page).click();
    await page.getByText(/Pickup at New Lynn · Sat, 19 December/).waitFor();
  }));

test("seasonal slideshow responds to mouse drags and keyboard arrows", () =>
  journey(viewports[1], async (page, origin) => {
    await page.goto(origin);
    const track = page.locator("#seasonal-track");
    await track.scrollIntoViewIfNeeded();
    const playback = page.getByRole("button", { name: "Pause slideshow" });
    assert.equal(await playback.innerText(), "");
    assert.equal(await playback.isDisabled(), true);
    const box = await track.boundingBox();
    const x = box.x + box.width / 2;
    const y = box.y + Math.min(70, box.height / 2);
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x - 100, y, { steps: 6 });
    await page.mouse.up();
    assert.ok(Math.abs((await track.evaluate((el) => el.scrollLeft)) - box.width) <= 1);
    await track.press("ArrowLeft");
    assert.equal(await track.evaluate((el) => el.scrollLeft), 0);
  }));

test("removing pickup-only items restores delivery and keeps both slicing variants", () =>
  journey(viewports[0], async (page, origin) => {
    await addRewena(page, origin);
    await page.goto(origin + "/#p-3");
    await page
      .getByRole("combobox", { name: /^slicing$/i })
      .selectOption({ label: "Sandwich slice · $13.00" });
    await page.getByRole("button", { name: "Add to cart", exact: true }).click();
    await page.goto(origin + "/#p-46");
    await page.getByRole("button", { name: "Add preorder to cart" }).click();
    await cart(page).click();
    const local = page.getByRole("radio", { name: "Local delivery" });
    assert.equal(await local.isDisabled(), true);
    assert.match(
      await page.locator("#cart-pickup-explanation").innerText(),
      /Panettone classico is pickup only/,
    );
    await page.getByRole("button", { name: "Remove pickup-only items" }).click();
    await local.check();
    await page.getByLabel("Delivery postcode", { exact: true }).fill("0600");
    await review(page).click();
    assert.match(await page.locator(".fulfilment").innerText(), /Local delivery to 0600/);
    const items = await page.locator(".review-items").innerText();
    assert.match(items, /Toast slice/);
    assert.match(items, /Sandwich slice/);
    assert.doesNotMatch(items, /Panettone/);
  }));

test("the Delivery page checks the same postcode zones as the cart", () =>
  journey(viewports[0], async (page, origin) => {
    await addRewena(page, origin, 2);
    await page.goto(origin + "/#p-3");
    await page.getByRole("link", { name: "delivery areas and fees" }).click();
    await page.getByRole("heading", { name: "Holiday orders" }).waitFor();
    const postcode = page.getByLabel("Check your local delivery postcode");
    const check = page.getByRole("button", { name: "Check postcode" });
    await postcode.fill("0600");
    await check.click();
    assert.match(await page.locator("#delivery-postcode-result").innerText(), /Central.*\$12.00/);
    await postcode.fill("9999");
    await check.click();
    assert.match(await page.locator("#delivery-postcode-result").innerText(), /outside/);
    await page.getByRole("link", { name: "Find a bakery for pickup" }).click();
    await cart(page).click();
    assert.equal(await page.locator("#tot").innerText(), "$26.00");
  }));

test("a second tab receives saved pickup changes and updated cart lines", () =>
  journey(viewports[1], async (page, origin) => {
    await addRewena(page, origin);
    await pickupBakery(page).selectOption("New Lynn");
    await pickupDate(page).selectOption("2026-12-19");
    const other = await page.context().newPage();
    await other.clock.setFixedTime(new Date("2026-12-12T22:00:00Z"));
    await other.goto(origin + "/#cart");
    await other.getByText(/Pickup at New Lynn · Sat, 19 December/).waitFor();
    await page.getByRole("button", { name: "Edit pickup" }).click();
    await pickupDate(page).selectOption("2026-12-18");
    await page.getByRole("button", { name: "Save pickup" }).click();
    await other.getByText(/Pickup at New Lynn · Fri, 18 December/).waitFor();
    await page.getByRole("button", { name: "Increase quantity" }).click();
    await other.getByText("$26.00", { exact: true }).first().waitFor();
    assert.equal(await other.locator("#tot").innerText(), "$26.00");
    await other.close();
  }));

test("a preorder cannot silently turn an existing delivery cart into pickup", () =>
  journey(viewports[0], async (page, origin) => {
    await addRewena(page, origin, 2);
    await page.getByRole("radio", { name: "Local delivery" }).check();
    await page.goto(origin + "/#p-46");
    await page.getByRole("button", { name: "Add preorder to cart" }).click();
    const conflict = page.locator("#product-pickup-conflict");
    assert.match(await conflict.innerText(), /This preorder is pickup only/);
    await conflict.getByRole("link", { name: "View cart" }).click();
    assert.equal(await page.getByRole("radio", { name: "Local delivery" }).isChecked(), true);
    assert.equal(await page.locator("#tot").innerText(), "$26.00");
  }));

test("keyboard users can reach the main content and review a pickup order", () =>
  journey(viewports[1], async (page, origin) => {
    await page.goto(origin + "/#p-3");
    await page.keyboard.press("Tab");
    assert.equal(
      await page.evaluate(() => document.activeElement.textContent.trim()),
      "Skip to content",
    );
    await page.keyboard.press("Enter");
    assert.equal(
      await page.evaluate(() => document.activeElement.textContent.trim()),
      "Rēwena sourdough",
    );
    await page
      .getByRole("combobox", { name: /^slicing$/i })
      .selectOption({ label: "Toast slice · $13.00" });
    await page.getByRole("button", { name: "Add to cart", exact: true }).press("Enter");
    await cart(page).press("Enter");
    await page.getByRole("heading", { name: "Your cart" }).waitFor();
    await pickupBakery(page).focus();
    await page.keyboard.press("n");
    await page.keyboard.press("Enter");
    assert.equal(await pickupBakery(page).inputValue(), "New Lynn");
    await pickupDate(page).press("w");
    assert.equal(await pickupDate(page).inputValue(), "2026-12-16");
    await review(page).press("Enter");
    await page.getByRole("dialog").waitFor();
    await page.keyboard.press("Escape");
    await page.getByRole("dialog").waitFor({ state: "hidden" });
  }));

test("responsive homepage photography stays in the original desktop grid and mobile flow", () =>
  journey(viewports[1], async (page, origin) => {
    await page.goto(origin);
    const photo = page.locator(".front-photo img");
    const copy = page.locator(".front-copy");
    await photo.waitFor();
    const desktopPhoto = await photo.boundingBox();
    const desktopCopy = await copy.boundingBox();
    assert.ok(desktopPhoto.x >= desktopCopy.x + desktopCopy.width - 1);
    assert.ok(desktopPhoto.y <= desktopCopy.y + 1);
    assert.match(await photo.evaluate((img) => img.currentSrc), /\.(?:avif|webp)$/);
    await page.setViewportSize({ width: 390, height: 844 });
    const mobilePhoto = await photo.boundingBox();
    const mobileCopy = await copy.boundingBox();
    assert.ok(mobilePhoto.y >= mobileCopy.y + mobileCopy.height - 1);
    assert.equal(Math.round(mobilePhoto.width), 390);
  }));

test("mobile menu and product search expose state and restore keyboard focus", () =>
  journey(viewports[0], async (page, origin) => {
    await page.goto(origin);
    const menu = page.locator(".menu-toggle");
    await menu.press("Enter");
    assert.equal(await menu.getAttribute("aria-expanded"), "true");
    assert.ok(
      await page.locator("#nav summary").evaluate((summary) => summary === document.activeElement),
    );
    await page.keyboard.press("Escape");
    assert.equal(await menu.getAttribute("aria-expanded"), "false");
    assert.ok(await menu.evaluate((button) => button === document.activeElement));

    const searchButton = page.getByRole("button", { name: "Search products" });
    await searchButton.press("Enter");
    const search = page.getByRole("searchbox", { name: "Search products" });
    await search.fill("rewena");
    assert.match(await page.locator("#search-feedback").textContent(), /suggestion/);
    await search.press("ArrowDown");
    assert.ok(
      await page
        .locator("#suggestions a")
        .first()
        .evaluate((a) => a === document.activeElement),
    );
    await page.keyboard.press("Escape");
    assert.ok(await searchButton.evaluate((button) => button === document.activeElement));
    assert.equal(await searchButton.getAttribute("aria-expanded"), "false");
  }));

test("the carousel exposes one slide, announces keyboard changes and stops when focused", () =>
  journey(viewports[0], async (page, origin) => {
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await page.clock.install({ time: new Date("2026-12-12T22:00:00Z") });
    await page.goto(origin);
    const carousel = page.getByRole("region", { name: "Christmas mince tarts" });
    const track = carousel.locator(".seasonal-track");
    const pause = carousel.getByRole("button", { name: "Pause slideshow" });
    await track.focus();
    assert.equal(await pause.getAttribute("aria-pressed"), "true");
    await page.clock.fastForward(5100);
    assert.equal(await track.evaluate((element) => element.scrollLeft), 0);
    assert.equal(await carousel.getByRole("article").count(), 1);
    await page.emulateMedia({ reducedMotion: "reduce" });
    await track.press("ArrowRight");
    await page.waitForFunction(() =>
      document.querySelector("#seasonal-status").textContent.includes("Slide 2 of 3"),
    );
    assert.equal(await carousel.getByRole("article").count(), 1);
    assert.match(await carousel.getByRole("article").textContent(), /Traditional strawberry/);
    await page.keyboard.press("Tab");
    assert.ok(
      await carousel
        .getByRole("link", { name: /traditional strawberry/ })
        .evaluate((link) => link === document.activeElement),
    );
  }));

test("a direct product visit defers the home hero and still loads it on return", () =>
  journey(viewports[0], async (page, origin) => {
    const heroRequests = [];
    page.on("request", (request) => {
      if (/\/bakehouse-\d+\.(avif|webp)$/.test(request.url())) heroRequests.push(request);
    });
    await page.goto(origin + "/#p-3");
    await page.locator("#v-product.on .pim").evaluate((photo) => photo.decode());
    assert.equal(heroRequests.length, 0);
    await page.getByRole("link", { name: "Daily Bread", exact: true }).click();
    await page.locator(".front-photo img").evaluate((photo) => photo.decode());
    assert.equal(heroRequests.length, 1);
  }));
