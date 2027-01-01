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
  // The server sends the built security headers, so any violation of the report-only policy fails.
  const violations = [];
  await page.exposeFunction("reportPolicyViolation", (violation) => violations.push(violation));
  await page.addInitScript(() =>
    document.addEventListener("securitypolicyviolation", (event) =>
      globalThis.reportPolicyViolation(event.violatedDirective + " " + event.blockedURI),
    ),
  );
  try {
    await run(page, server.origin);
    assert.deepEqual(errors, []);
    assert.deepEqual(violations, []);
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
const addProduct = (page) =>
  page.locator("#pd").getByRole("button", { name: "Add to cart", exact: true });
const shopLink = (page) => page.locator("main").getByRole("link", { name: "Browse the shop" });
const postcodeField = (page) => page.getByRole("textbox", { name: "Delivery postcode" });

test("browser metadata follows storefront navigation and keeps the share URL on the home document", () =>
  journey(viewports[1], async (page, origin) => {
    await page.goto(origin + "/#locations");
    await page.locator("#v-locations.on").waitFor();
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
    await page.getByRole("heading", { name: "Page not found" }).waitFor();
    assert.equal(await page.title(), "Page not found | Daily Bread");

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
    const search = page.getByRole("searchbox", { name: "Search products" });
    await search.fill("croisant");
    assert.equal(await page.locator("#suggestions a").first().innerText(), "Croissant");
    await search.press("Enter");
    await page.locator("#products").getByRole("link", { name: "Croissant", exact: true }).waitFor();
    assert.equal(new URLSearchParams(new URL(page.url()).hash.slice(8)).get("q"), "croisant");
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
        if (route.endsWith("#cart")) {
          const photo = page.locator(".cart-photo img");
          await photo.waitFor();
          const { width, height } = await photo.boundingBox();
          assert.equal(height, width, "Cart photo must stay square");
        }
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
    const conflict = page.locator("#pd .add-feedback");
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
    const conflict = page.locator("#pd .add-feedback");
    assert.match(await conflict.innerText(), /This preorder is pickup only/);
    await conflict.getByRole("link", { name: "View cart" }).click();
    assert.equal(await page.getByRole("radio", { name: "Local delivery" }).isChecked(), true);
    assert.equal(await page.locator("#tot").innerText(), "$26.00");
  }));

test("the search box empties when another page opens", () =>
  journey(viewports[1], async (page, origin) => {
    await page.goto(origin);
    const searchbox = page.getByRole("searchbox", { name: "Search products" });
    await searchbox.fill("rewena");
    await page.locator("#suggestions").getByText("Rēwena sourdough").waitFor();
    await page.locator("#nav").getByRole("link", { name: "Catering" }).click();
    await page.getByRole("heading", { level: 1, name: /catering/i }).waitFor();
    assert.equal(await searchbox.inputValue(), "");
    assert.ok(!(await page.locator("#suggestions").isVisible()));
  }));

// The height a phone browser leaves between its own bars, and a small older phone.
for (const [width, height] of [
  [390, 664],
  [375, 667],
]) {
  test(`Add to cart is on the first screen of a ${width} by ${height} phone`, () =>
    journey({ width, height, hasTouch: true }, async (page, origin) => {
      await page.goto(origin + "/#p-3");
      const button = await page.locator("#pd [data-add-selection]").boundingBox();
      assert.ok(button.y + button.height <= height, `ends at ${button.y + button.height}`);
    }));
}

test("previous and next product share a line on phones", () =>
  journey({ width: 320, height: 568, hasTouch: true }, async (page, origin) => {
    for (const width of [320, 375, 390]) {
      await page.setViewportSize({ width, height: 700 });
      await page.goto(origin + "/#p-3");
      const links = page.locator("#pd .product-navigation");
      const previous = await links.getByRole("link", { name: "Previous product" }).boundingBox();
      const next = await links.getByRole("link", { name: "Next product" }).boundingBox();
      assert.equal(previous.y, next.y, `${width} wide`);
      assert.ok(next.x + next.width <= width, `${width} wide`);
    }
  }));

test("opening a page focuses its heading without drawing a box around it", () =>
  journey(viewports[1], async (page, origin) => {
    const outline = () =>
      page.evaluate(() => globalThis.getComputedStyle(document.activeElement).outlineStyle);
    await page.goto(origin);
    await page.locator("#nav").getByRole("link", { name: "Catering" }).focus();
    await page.keyboard.press("Enter");
    const heading = page.locator("#v-catering h1");
    await heading.waitFor();
    // Screen readers still need the focus, so only the outline goes.
    assert.ok(await heading.evaluate((element) => element === document.activeElement));
    assert.equal(await outline(), "none");
    await page.keyboard.press("Tab");
    assert.equal(await outline(), "solid");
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

for (const viewport of viewports) {
  test(`${viewport.name} recovers from missing paths, broken product links and empty searches`, () =>
    journey(viewport, async (page, origin) => {
      const response = await page.goto(origin + "/old/products/unknown");
      assert.equal(response.status(), 404);
      await page.getByRole("heading", { name: "Page not found" }).waitFor();
      assert.equal(
        await page.locator("header .logo img").evaluate((img) => img.naturalWidth > 0),
        true,
      );
      await shopLink(page).click();
      await page.getByRole("heading", { name: "Shop the bakery" }).waitFor();

      for (const hash of ["#p-99999", "#p-invalid", "#product"]) {
        await page.goto(origin + "/" + hash);
        await page.getByRole("heading", { name: "Product not found" }).waitFor();
      }
      await page.goto(origin + "/#unknown-page");
      await page.getByRole("heading", { name: "Page not found" }).waitFor();

      const initialSearch = "anything-<unknown>";
      await page.goto(origin + "/#search?" + new URLSearchParams({ q: initialSearch }));
      await page
        .getByRole("heading", { name: `No products found for “${initialSearch}”` })
        .waitFor();
      await page.getByRole("button", { name: "Search again" }).click();
      const searchbox = page.getByRole("searchbox", { name: "Search products" });
      assert.equal(await searchbox.inputValue(), initialSearch);
      assert.equal(await searchbox.evaluate((element) => document.activeElement === element), true);
      await searchbox.fill("rewena");
      await page.locator("#suggestions").getByRole("link", { name: "Rēwena sourdough" }).click();
      await page.getByRole("heading", { name: "Rēwena sourdough" }).waitFor();
      await page.goBack();
      await page.getByRole("heading", { name: /No products found/ }).waitFor();
      await page.getByRole("link", { name: "Browse all products" }).click();
      await page.locator("#products .card-link").first().waitFor();
    }));

  test(`${viewport.name} confirms a single add and enforces quantity limits without changing saved variants`, () =>
    journey(viewport, async (page, origin) => {
      await page.addInitScript(() => {
        if (!localStorage.getItem("dailybread-demo-cart-v2")) {
          localStorage.setItem("dailybread-demo-cart-v2", JSON.stringify({ "3_1": 98, "3_2": 1 }));
          localStorage.setItem(
            "dailybread-demo-pickup",
            JSON.stringify({ bakery: "New Lynn", date: "2026-12-19" }),
          );
        }
      });
      await page.goto(origin + "/#p-3");
      await page.getByRole("combobox", { name: /^slicing$/i }).selectOption("1");
      await addProduct(page).dblclick();
      const feedback = page.locator("#pd .add-feedback");
      assert.match(
        await feedback.innerText(),
        /1 × Rēwena sourdough · Sandwich slice added to cart/,
      );
      assert.equal(
        await feedback.getByRole("link", { name: "Browse the shop" }).isVisible(),
        false,
      );
      await page.getByRole("button", { name: "Increase product quantity" }).click();
      await addProduct(page).click();
      assert.match(await feedback.innerText(), /up to 99/);
      await feedback.getByRole("link", { name: "View cart" }).click();
      await page.getByText(/Pickup at New Lynn · Sat, 19 December/).waitFor();
      const sandwich = page.locator('[data-cart-line="3_1"]');
      const toast = page.locator('[data-cart-line="3_2"]');
      assert.equal(await sandwich.locator(".sheet-qty span").innerText(), "99");
      await sandwich.getByRole("button", { name: "Increase quantity" }).click();
      await page.getByText(/You can add up to 99 of each item per option/).waitFor();
      await toast.getByRole("button", { name: "Edit" }).click();
      await toast.getByRole("combobox").selectOption("1");
      await toast.getByRole("button", { name: "Save" }).click();
      assert.match(await toast.getByRole("status").innerText(), /Reduce the quantity/);
      await toast.getByRole("button", { name: "Cancel" }).click();
      await page.reload();
      await page.getByText(/Pickup at New Lynn · Sat, 19 December/).waitFor();
      assert.equal(await sandwich.locator(".sheet-qty span").innerText(), "99");
      assert.equal(await toast.locator(".sheet-qty span").innerText(), "1");
      await sandwich.getByRole("button", { name: /Remove .* from cart/ }).click();
      await toast.getByRole("button", { name: /Remove .* from cart/ }).click();
      await page.getByRole("heading", { name: "Your cart is empty." }).waitFor();
      assert.equal(await review(page).isVisible(), false);
      await shopLink(page).click();
      await page.getByRole("heading", { name: "Shop the bakery" }).waitFor();
    }));

  test(`${viewport.name} recovers from sold-out items, failed photos and expired preorders`, () =>
    journey(viewport, async (page, origin) => {
      await page.goto(origin + "/#p-18");
      await page
        .locator("#pd .purchase-unavailable")
        .getByText(/sold out/)
        .waitFor();
      assert.equal(await addProduct(page).count(), 0);
      await page.locator("#pd").getByRole("link", { name: "Browse the shop" }).click();
      await page.locator("#products .card-link").first().waitFor();

      await page.route(/\/product-panettone(?:-\d+)?\.(?:jpg|webp)$/, (route) => route.abort());
      await page.goto(origin + "/#p-46");
      await page.locator("#pd .product-photo").getByText("Photo unavailable").waitFor();
      await page.locator("#pd [data-photo='1']").click();
      assert.equal(
        await page.locator("#pd .pim").getAttribute("src"),
        "product-panettone-detail.jpg",
      );
      await page.clock.setFixedTime(new Date("2026-12-22T22:00:00Z"));
      await page.reload();
      await page.getByText(/There are no pickup dates left for this preorder/).waitFor();
      assert.equal(await page.getByRole("button", { name: "Add preorder to cart" }).count(), 0);
    }));

  test(`${viewport.name} gives pickup and delivery recovery while retaining the cart`, () =>
    journey(viewport, async (page, origin) => {
      await page.goto(origin + "/#p-3");
      await addProduct(page).click();
      await page.locator("#pd .add-feedback").getByRole("link", { name: "View cart" }).click();
      await review(page).click();
      await page.getByText("Choose a bakery for pickup.").waitFor();
      await pickupBakery(page).selectOption("New Lynn");
      await review(page).click();
      await page.getByText("Choose a pickup date.", { exact: true }).waitFor();
      await pickupDate(page).selectOption("2026-12-16");
      await page.getByRole("radio", { name: "Local delivery" }).check();
      await postcodeField(page).fill("xx");
      await page.getByRole("button", { name: "Check", exact: true }).click();
      await page.getByText("Enter a four-digit NZ postcode.").waitFor();
      await postcodeField(page).fill("9999");
      await page.getByText(/outside our local delivery area/).waitFor();
      assert.match(await page.locator("#tax-note").innerText(), /unavailable for 9999/);
      await postcodeField(page).fill("0600");
      await page.getByRole("button", { name: "Check", exact: true }).click();
      assert.match(await page.locator("#postcode-result").innerText(), /minimum/);
      assert.match(await page.locator("#tax-note").innerText(), /0600 has a \$25 minimum/);
      await page.getByRole("button", { name: "Increase quantity" }).click();
      assert.match(await page.locator("#delivery-cost").innerText(), /\$38.00/);
      assert.match(await page.locator("#tax-note").innerText(), /delivery to 0600\.$/);
      await page.getByRole("button", { name: "Decrease quantity" }).click();
      assert.match(await page.locator("#tax-note").innerText(), /0600 has a \$25 minimum/);
      await page.getByRole("button", { name: "Choose pickup" }).click();
      await page.getByText(/Pickup at New Lynn · Wed, 16 December/).waitFor();
      await page.getByRole("radio", { name: "Nationwide shipping" }).check();
      const date = page.getByLabel("Nationwide dispatch date");
      const previous = await date.inputValue();
      await review(page).dblclick();
      await page.getByRole("dialog").waitFor();
      await page.clock.setFixedTime(new Date("2026-12-12T23:00:00Z"));
      await page.evaluate(() => window.dispatchEvent(new Event("focus")));
      await page.getByRole("dialog").waitFor({ state: "hidden" });
      await page.getByText("That date is no longer available. Choose a dispatch date.").waitFor();
      assert.equal(await date.inputValue(), "");
      assert.equal((await datesOf(date)).includes(previous), false);
      await review(page).click();
      assert.equal(await page.getByRole("dialog").isVisible(), false);
      await date.selectOption((await datesOf(date))[0]);
      await review(page).click();
      await page.getByRole("dialog").waitFor();
      assert.match(await page.locator(".review-items").innerText(), /1 × Rēwena sourdough/);
      await page.getByRole("button", { name: "Back to cart" }).click();
      await page.getByRole("radio", { name: "Store pickup" }).check();
      await page
        .locator("#pickup-message")
        .getByText(/cutoff/)
        .waitFor();
      assert.equal(await pickupDate(page).inputValue(), "");
    }));

  test(`${viewport.name} shows real loading, retries a failed page file and restores the saved cart`, () =>
    journey(viewport, async (page, origin) => {
      await page.addInitScript(() => {
        localStorage.setItem("dailybread-demo-cart-v2", JSON.stringify({ "3_2": 2 }));
      });
      let release;
      const pending = new Promise((resolve) => {
        release = resolve;
      });
      await page.route(
        "**/browse/products.js",
        async (route) => {
          await pending;
          await route.abort();
        },
        { times: 1 },
      );
      await page.goto(origin + "/#cart", { waitUntil: "commit" });
      await page.getByText("Loading Daily Bread…").waitFor();
      release();
      await page.getByRole("heading", { name: "This page couldn’t load" }).waitFor();
      assert.equal(await page.getByText("Loading Daily Bread…").isVisible(), false);
      await page.getByRole("button", { name: "Try again" }).click();
      await page.getByRole("heading", { name: "Your cart", exact: true }).waitFor();
      assert.match(await page.locator("#items").innerText(), /Toast slice/);
      assert.equal(await page.locator("#tot").innerText(), "$26.00");

      await page.route("**/browse/products.js", (route) => route.abort(), { times: 1 });
      await page.reload();
      await page.getByRole("heading", { name: "This page couldn’t load" }).waitFor();
      await page.getByRole("link", { name: "Back to home" }).click();
      await page.locator("#v-home.on").waitFor();
      assert.equal(page.url(), origin + "/");

      await page.route("**/holiday-hours.js", (route) => route.abort(), { times: 1 });
      await page.goto(origin + "/holiday-hours");
      await page.getByRole("heading", { name: "This page couldn’t load" }).waitFor();
      await page.getByRole("button", { name: "Try again" }).click();
      await page.locator(".holiday-bakery").first().waitFor();
    }));
}

for (const viewport of viewports) {
  test(`${viewport.name} keeps shopping available when a card photo and browser storage fail`, () =>
    journey(viewport, async (page, origin) => {
      await page.addInitScript(() => {
        const storage = Object.getPrototypeOf(localStorage);
        const write = storage.setItem;
        storage.setItem = function (key, value) {
          if (key.startsWith("dailybread-demo-")) throw new Error("Storage is unavailable");
          return write.call(this, key, value);
        };
      });
      await page.route(/\/photo-d93f1ff05ad7(?:-\d+)?\.(?:jpg|webp)$/, (route) => route.abort());
      await page.goto(origin + "/#shop-bread");
      const item = page.locator("#products .card").filter({
        has: page.getByRole("heading", { name: "Cheese bun", exact: true }),
      });
      await item.getByRole("button", { name: "Add to cart" }).click();
      await item.getByText("Photo unavailable", { exact: true }).waitFor();
      await item
        .getByText(/Cheese bun added to cart. Your cart is only saved in this tab/)
        .waitFor();
      await item.getByRole("link", { name: "View cart" }).click();
      await page
        .locator("#cart-storage-message")
        .getByText(/Keep this page open/)
        .waitFor();
      await page.locator(".cart-photo .photo-fallback").waitFor();
      await pickupBakery(page).selectOption("New Lynn");
      await pickupDate(page).selectOption("2026-12-16");
      await page.getByText(/Your pickup is only saved in this tab/).waitFor();
      await review(page).click();
      await page.getByRole("dialog").waitFor();
      assert.match(await page.locator(".review-items").innerText(), /1 × Cheese bun/);
    }));
}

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

for (const viewport of viewports) {
  test(`${viewport.name} treats hostile search text and saved browser data as plain data`, () =>
    journey(viewport, async (page, origin) => {
      const markup = '<img src=x onerror="window.injected=1"><script>window.injected=1</script>';
      await page.addInitScript(() => {
        localStorage.setItem(
          "dailybread-demo-pickup",
          JSON.stringify({ bakery: "<img src=x onerror=window.injected=1>", date: "2026-12-20" }),
        );
        localStorage.setItem(
          "dailybread-demo-cart-v2",
          JSON.stringify({ "<img src=x>_0": 1, __proto__: 1, "3_<b>": 1, "3_0": 2 }),
        );
      });
      await page.goto(origin + "/#search?" + new URLSearchParams({ q: markup }));
      await page.getByRole("heading", { name: /No products found/ }).waitFor();
      assert.equal(await page.locator("#products img, #products script").count(), 0);
      assert.match(await page.locator("#v-shop").innerText(), /<img src=x onerror/);

      await page.goto(origin + "/#cart");
      assert.equal(await page.locator("#items img[src='x'], #items script").count(), 0);
      assert.match(await cart(page).innerText(), /\(\s*2\s*\)/);
      assert.equal(await page.locator("#bakery").inputValue(), "");
      assert.equal(await page.evaluate(() => window.injected), undefined);
    }));
}

test("the local delivery review repeats the cart's structured estimate, including gift cards", () =>
  journey(viewports[1], async (page, origin) => {
    await page.goto(origin + "/#p-3");
    await addProduct(page).click();
    await page.goto(origin + "/#p-39");
    await addProduct(page).click();
    await page.goto(origin + "/#cart");
    await page.getByRole("radio", { name: "Local delivery" }).check();
    await postcodeField(page).fill("0600");
    await page.getByRole("button", { name: "Check", exact: true }).click();
    // $13 bread and one $10 gift card is under the minimum. A second card meets it, because
    // gift cards currently count towards delivery thresholds (an unconfirmed policy).
    assert.match(await page.locator("#tax-note").innerText(), /0600 has a \$25 minimum/);
    await page.goto(origin + "/#p-39");
    await addProduct(page).click();
    await page.goto(origin + "/#cart");
    await page.getByRole("radio", { name: "Local delivery" }).check();
    await postcodeField(page).fill("0600");
    await page.getByRole("button", { name: "Check", exact: true }).click();
    assert.match(await page.locator("#delivery-cost").innerText(), /\$12\.00[\s\S]*\$45\.00/);
    const date = page.getByLabel("Local delivery date");
    await date.selectOption((await datesOf(date))[0]);
    await review(page).click();
    await page.getByRole("dialog").waitFor();
    assert.equal(
      await page.locator("#review .summary").innerText(),
      "Subtotal $33.00 · Local delivery $12.00 · Estimated total $45.00",
    );
  }));

test("a cart change in another tab closes a stale order review there", () =>
  journey(viewports[1], async (page, origin) => {
    await addRewena(page, origin);
    await pickupBakery(page).selectOption("New Lynn");
    await pickupDate(page).selectOption("2026-12-19");
    const other = await page.context().newPage();
    await other.clock.setFixedTime(new Date("2026-12-12T22:00:00Z"));
    await other.goto(origin + "/#cart");
    await other.getByText(/Pickup at New Lynn · Sat, 19 December/).waitFor();
    await review(other).click();
    await other.getByRole("dialog").waitFor();
    assert.match(await other.locator("#review .summary").innerText(), /\$13\.00/);
    await page.getByRole("button", { name: "Increase quantity" }).click();
    await other.getByRole("dialog").waitFor({ state: "hidden" });
    assert.equal(await other.locator("#tot").innerText(), "$26.00");
    await review(other).click();
    await other.getByRole("dialog").waitFor();
    assert.match(await other.locator("#review .summary").innerText(), /\$26\.00/);
    await page.getByRole("button", { name: /^Remove / }).click();
    await other.getByRole("dialog").waitFor({ state: "hidden" });
    await other.getByText("Your cart is empty.").waitFor();
    await other.close();
  }));

test("a tampered saved cart restores one capped line and tells the customer what was removed", () =>
  journey(viewports[0], async (page, origin) => {
    await page.goto(origin + "/");
    await page.evaluate(() =>
      localStorage.setItem(
        "dailybread-demo-cart-v2",
        JSON.stringify({ "3_0": 99, "3_00": 99, "41_0": 1, "999_0": 1 }),
      ),
    );
    await page.goto(origin + "/#cart");
    await page.reload();
    await page.getByRole("heading", { name: "Your cart" }).waitFor();
    assert.equal(await page.locator("[data-cart-line]").count(), 1);
    assert.equal(await page.locator('[data-cart-line="3_0"] .sheet-qty span').innerText(), "99");
    assert.equal(await page.locator("#n").innerText(), "99");
    assert.match(
      await page.locator("#cart-recovery-message").innerText(),
      /no longer available and were removed/,
    );
    const saved = await page.evaluate(() => localStorage.getItem("dailybread-demo-cart-v2"));
    assert.deepEqual(JSON.parse(saved), { "3_0": 99 });
  }));

for (const viewport of viewports) {
  test(`${viewport.name} merges repeat baguette adds into one line that survives refresh`, () =>
    journey(viewport, async (page, origin) => {
      const tap = (locator) => (viewport.hasTouch ? locator.tap() : locator.click());
      await page.goto(origin + "/#shop-bread");
      const card = page.locator('main [data-add-product="35"]');
      await tap(card);
      await page.waitForTimeout(600);
      await tap(card);
      await page.goto(origin + "/#p-35");
      const add = page.locator("#pd [data-add-selection]");
      await tap(add);
      // A second press within half a second is treated as the same gesture (double-tap guard).
      await tap(add);
      await page.reload();
      await page.goto(origin + "/#cart");
      assert.equal(await page.locator("[data-cart-line]").count(), 1);
      assert.equal(await page.locator('[data-cart-line="35_0"] .sheet-qty span').innerText(), "3");
    }));

  test(`${viewport.name} disclosure controls open, close and reopen without changing the method`, () =>
    journey(viewport, async (page, origin) => {
      const tap = (locator) => (viewport.hasTouch ? locator.tap() : locator.click());
      const method = () =>
        page.evaluate(() => document.querySelector("[name=method]:checked").value);
      const threeTaps = async (summary, details) => {
        const states = [];
        for (let count = 0; count < 3; count++) {
          await tap(summary);
          states.push(await details.evaluate((element) => element.open));
        }
        assert.deepEqual(states, [true, false, true]);
      };
      await page.goto(origin + "/#p-35");
      await threeTaps(page.locator("#product-pickup summary"), page.locator("details.collect"));
      assert.equal(await method(), "pickup");
      await page.locator("#pd [data-add-selection]").click();
      await page.goto(origin + "/#cart");
      await page.getByRole("radio", { name: "Local delivery" }).check();
      await threeTaps(page.locator(".cart-notes summary"), page.locator(".cart-notes"));
      assert.equal(await method(), "local");
      if (viewport.hasTouch) await tap(page.locator(".menu-toggle"));
      await threeTaps(page.locator("#nav .shop-nav summary"), page.locator("#nav .shop-nav"));
      assert.equal(await method(), "local");
    }));

  test(`${viewport.name} typed or pasted postcodes with spaces check the same zone in cart and Delivery page`, () =>
    journey(viewport, async (page, origin) => {
      await page.goto(origin + "/");
      await page.evaluate(() =>
        localStorage.setItem("dailybread-demo-cart-v2", JSON.stringify({ "3_0": 4 })),
      );
      await page.goto(origin + "/#cart");
      await page.reload();
      await page.getByRole("radio", { name: "Local delivery" }).check();
      const cases = [
        ["0602", /Central delivery · \$12\.00/, "$64.00"],
        [" 0604 ", /West delivery · \$17\.00/, "$69.00"],
        ["06 22", /Neighbouring delivery · \$7\.00/, "$59.00"],
        ["\u00a00602", /Central delivery · \$12\.00/, "$64.00"],
        ["2013", /outside our local delivery area/, ""],
      ];
      const field = postcodeField(page);
      for (const [index, [entry, quote, total]] of cases.entries()) {
        await field.fill("");
        await field.click();
        if (index % 2) await field.pressSequentially(entry);
        else await page.keyboard.insertText(entry);
        await page.getByRole("button", { name: "Check", exact: true }).click();
        assert.match(await page.locator("#postcode-result").innerText(), quote, entry);
        const cost = await page.locator("#delivery-cost").innerText();
        if (total) assert.match(cost, new RegExp(total.replace("$", "\\$")), entry);
        else assert.equal(cost, "", entry);
      }
      await field.fill("06021");
      await page.getByRole("button", { name: "Check", exact: true }).click();
      await page.getByText("Enter a four-digit NZ postcode.").first().waitFor();

      await page.goto(origin + "/#delivery");
      const checker = page.locator("#delivery-postcode");
      const result = page.locator("#delivery-postcode-result");
      for (const [entry, expected] of [
        [" 0602", /Central local delivery costs \$12\.00/],
        ["06 04", /West local delivery costs \$17\.00/],
        ["0622 ", /Neighbouring local delivery costs \$7\.00/],
        ["2013", /outside our local delivery area/],
      ]) {
        await checker.fill("");
        await checker.click();
        await page.keyboard.insertText(entry);
        await page.getByRole("button", { name: "Check postcode" }).click();
        assert.match(await result.innerText(), expected, entry);
      }
    }));
}

test("the holiday page shows how many items are in the cart", () =>
  journey(viewports[0], async (page, origin) => {
    await page.goto(origin + "/holiday-hours");
    await page.locator(".cartbtn", { hasText: "Cart (0)" }).waitFor();
    await page.evaluate(() =>
      localStorage.setItem("dailybread-demo-cart-v2", JSON.stringify({ "3_0": 2 })),
    );
    await page.reload();
    await page.locator(".cartbtn", { hasText: "Cart (2)" }).waitFor();
  }));

test("the event enquiry button opens an email", () =>
  journey(viewports[0], async (page, origin) => {
    await page.goto(origin + "/#catering");
    const link = page.getByRole("link", { name: "Email us about your event" });
    assert.match(await link.getAttribute("href"), /^mailto:.+subject=Event%20enquiry$/);
  }));
