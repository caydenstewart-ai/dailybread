import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { after, before, test } from "node:test";
import { bakeryCalendar } from "../dist/bakery-calendar.js";
import { schedule } from "../dist/bakery-schedule.js";
import { delivery } from "../dist/data/business.js";
import * as original from "../dist/shop/shopify.js";
import { launchBrowser, openPage, viewports } from "../scripts/browser.mjs";
import { themeCopies } from "../scripts/sync-theme-assets.mjs";
import * as note from "../theme/assets/fulfilment-note.js";
import { groupBlocks, importMap, renderSection, themeSettings } from "./helpers/render-theme.mjs";

let browser;
before(async () => (browser = await launchBrowser()));
after(async () => browser?.close());

test("theme copies of the date, delivery and pickup code are up to date", () => {
  for (const [path, contents] of themeCopies())
    assert.equal(
      readFileSync(path, "utf8"),
      contents,
      path + ": run scripts/sync-theme-assets.mjs",
    );
});

test("the order note and attributes match the static site's wording", () => {
  for (const method of ["pickup", "local", "shipping", "digital"]) {
    const request = { method, bakery: "Ponsonby", date: "2026-12-16", postcode: "1011" };
    assert.deepEqual(note.checkoutAttributes(request), original.checkoutAttributes(request));
    assert.equal(
      note.composeNote("Hi", note.fulfilmentSummary(request)),
      original.composeNote("Hi", original.fulfilmentSummary(request)),
    );
  }
});

const line = (overrides = {}) => ({
  key: "11:abc",
  variant_id: 11,
  quantity: 2,
  final_price: 1300,
  final_line_price: 2600,
  gift_card: false,
  image: null,
  variant: { title: "Default Title" },
  product: {
    title: "Rēwena sourdough",
    has_only_default_variant: true,
    variants: [],
    metafields: { custom: {} },
  },
  ...overrides,
});

async function cartSection(items) {
  const total = items.reduce((sum, item) => sum + item.final_price * item.quantity, 0);
  const count = items.reduce((sum, item) => sum + item.quantity, 0);
  return renderSection("main-cart", {
    cart: { items, item_count: count, total_price: total, note: "", attributes: {} },
  });
}

async function open(items, { bakeries = groupBlocks("footer-group", "footer") } = {}) {
  const fake = { items: structuredClone(items), saved: [], changes: [] };
  const globals = { settings: themeSettings() };
  const footer = await renderSection("footer", globals, {}, bakeries);
  const rules = await renderSection(
    "fulfilment-rules",
    globals,
    {},
    groupBlocks("footer-group", "rules"),
  );
  const page = await openPage(browser, viewports[0]);
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  const cartJson = () => ({
    items: fake.items.map(({ key, variant_id, quantity, final_price }) => ({
      key,
      variant_id,
      quantity,
      final_price,
    })),
  });
  await page.route("http://theme.test/**", async (route) => {
    const request = route.request();
    const { pathname, searchParams } = new URL(request.url());
    if (pathname.startsWith("/assets/")) {
      return route.fulfill({
        contentType: pathname.endsWith(".js") ? "text/javascript" : "text/css",
        body: readFileSync("theme" + pathname, "utf8"),
      });
    }
    if (pathname === "/cart.js") return route.fulfill({ json: cartJson() });
    if (pathname === "/cart/change.js") {
      const { id, quantity } = request.postDataJSON();
      fake.changes.push({ id, quantity });
      fake.items = fake.items
        .map((item) => (item.key === id ? { ...item, quantity } : item))
        .filter((item) => item.quantity);
      return route.fulfill({ json: cartJson() });
    }
    if (pathname === "/cart/update.js") {
      fake.saved.push(request.postDataJSON());
      return route.fulfill({ json: cartJson() });
    }
    if (pathname === "/checkout")
      return route.fulfill({ contentType: "text/html", body: "<h1>Shopify checkout</h1>" });
    const section = await cartSection(fake.items);
    const body = searchParams.has("section_id")
      ? section
      : `<!doctype html><head>${importMap()}<link rel="stylesheet" href="/assets/bakery.css"><link rel="stylesheet" href="/assets/theme.css"></head><body><span id="n"></span><main>${section}</main>${footer}${rules}</body>`;
    return route.fulfill({ contentType: "text/html; charset=utf-8", body });
  });
  await page.goto("http://theme.test/cart");
  return { page, fake, errors };
}

test("the theme's default settings reproduce the current bakery and delivery rules", async () => {
  const { page, errors } = await open([line()]);
  await page.waitForSelector("#checkout:not([hidden])");
  const config = await page.evaluate(async () => {
    const { schedule, delivery } = await import("theme-config");
    return { schedule, delivery };
  });
  assert.deepEqual(config.delivery.zones, delivery.zones);
  for (const key of ["minimum", "freeAbove", "leadDays", "cutoff", "bookingDays"])
    assert.equal(config.delivery[key], delivery[key], key);
  assert.deepEqual(config.delivery.closedMonthDays, delivery.closedMonthDays);
  assert.deepEqual(config.schedule.retailPickup, schedule.retailPickup);
  assert.deepEqual(Object.keys(config.schedule.locations), Object.keys(schedule.locations));
  const { createBakeryCalendar } = await import("../dist/bakery-calendar.js");
  const theme = createBakeryCalendar(config.schedule);
  const now = { date: "2026-12-13", time: "11:00" };
  for (const name of Object.keys(schedule.locations)) {
    assert.deepEqual(theme.pickupDates(name, now), bakeryCalendar.pickupDates(name, now), name);
    assert.equal(theme.regularHours(name), bakeryCalendar.regularHours(name));
    const footerText = await page.locator("#footer-locations a", { hasText: name }).textContent();
    assert.ok(footerText.includes(bakeryCalendar.regularHours(name)), name + ": " + footerText);
  }
  assert.deepEqual(errors, []);
  await page.close();
});

test("pickup needs a bakery and date, then saves them and opens checkout", async () => {
  const { page, fake, errors } = await open([line()]);
  await page.click("#checkout");
  assert.match(await page.textContent("#pickup-message"), /Choose a bakery/);
  assert.equal(fake.saved.length, 0);
  await page.selectOption("#bakery", "Ponsonby");
  await page.selectOption("#pickup-day", "2026-12-16");
  await page.click("#checkout");
  await page.waitForURL("**/checkout");
  assert.equal(fake.saved[0].attributes["Pickup location"], "Ponsonby");
  assert.equal(fake.saved[0].attributes["Requested date"], "2026-12-16");
  assert.match(fake.saved[0].note, /Pickup at Ponsonby/);
  assert.deepEqual(errors, []);
  await page.close();
});

test("local delivery checks the postcode zone and minimum", async () => {
  const { page, fake } = await open([line({ quantity: 1 })]);
  await page.check('[name=method][value="local"]');
  await page.fill("#postcode-form input", "1011");
  assert.match(await page.textContent("#postcode-result"), /\$25 minimum/);
  await page.click("#checkout");
  assert.equal(fake.saved.length, 0);
  await page.click('[data-action="increase"]');
  await page.waitForFunction(() => document.querySelector("#tot").textContent === "$26.00");
  await page.waitForFunction(() => !document.querySelector("#checkout").disabled);
  assert.deepEqual(fake.changes, [{ id: "11:abc", quantity: 2 }]);
  assert.match(await page.textContent("#postcode-result"), /local delivery area/);
  await page.click("#checkout");
  await page.waitForURL("**/checkout");
  assert.equal(fake.saved[0].attributes["Delivery postcode"], "1011");
  await page.close();
});

test("a preorder limits the cart to pickup on its dates", async () => {
  const preorder = line();
  preorder.product.metafields.custom.pickup_dates = { value: ["2026-12-17", "2026-12-18"] };
  const { page } = await open([preorder]);
  assert.equal(await page.isDisabled('[name=method][value="local"]'), true);
  await page.selectOption("#bakery", "Ponsonby");
  const dates = await page
    .locator("#pickup-day option")
    .evaluateAll((options) => options.map((option) => option.value).filter(Boolean));
  assert.deepEqual(dates, ["2026-12-17", "2026-12-18"]);
  await page.close();
});

test("removing the last item shows the empty cart", async () => {
  const { page } = await open([line()]);
  await page.click('[data-action="remove"]');
  await page.waitForSelector("text=Your cart is empty.");
  assert.equal(await page.isVisible("#cart-options"), false);
  assert.equal(await page.textContent("#n"), "0");
  await page.close();
});

test("a mistake in the theme settings pauses checkout", async () => {
  const bakeries = groupBlocks("footer-group", "footer");
  bakeries[0] = { ...bakeries[0], settings: { ...bakeries[0].settings, opens: "7am" } };
  const { page } = await open([line()], { bakeries });
  await page.waitForSelector("text=checkout is paused");
  assert.equal(await page.isVisible("#checkout"), false);
  await page.close();
});
