import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { createAnalytics } from "../dist/helpers/analytics.js";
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

async function storefront(run) {
  const instance = browser ?? (await launchBrowser());
  const page = await openPage(instance, viewports[1]);
  const errors = [];
  const outbound = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.context().route("**/*", (route) => {
    const url = new URL(route.request().url());
    if (url.origin === server.origin) return route.continue();
    outbound.push(url.origin);
    return route.abort();
  });
  await page.addInitScript(() => {
    const events = (globalThis.analyticsEvents = []);
    const original = console.info;
    console.info = (prefix, name, params) => {
      if (prefix === "[Daily Bread analytics]") events.push({ name, params });
      else original(prefix, name, params);
    };
  });
  const events = () => page.evaluate(() => globalThis.analyticsEvents);
  try {
    await run(page, events, server.origin);
    assert.deepEqual(errors, []);
    assert.deepEqual(outbound, []);
  } finally {
    await page.context().close();
    if (isolatedBrowser) await instance.close();
  }
}

test("the adapter requires explicit consent on each event and has no browser purchase method", () => {
  let consent;
  const received = [];
  const analytics = createAnalytics({
    send: (event) => received.push(event),
    hasConsent: () => consent,
  });
  analytics.pageView("home");
  consent = "granted";
  analytics.pageView("home");
  consent = true;
  analytics.pageView("private@example.test");
  analytics.pageView("search");
  analytics.productSearch("private@example.test", 0, "results");
  analytics.selectBakery("20 Example Road", "cart");
  analytics.deliveryFailure("0600", "cart_postcode");
  consent = false;
  analytics.pageView("home");
  assert.deepEqual(received, [
    { name: "page_view", params: { page_path: "/#search", page_name: "search" } },
    ...["search", "search_no_results"].map((name) => ({
      name,
      params: { search_term: "(unclassified)", result_count: 0, search_surface: "results" },
    })),
  ]);
  assert.equal(analytics.purchase, undefined);
  assert.doesNotThrow(() =>
    createAnalytics({
      send: () => {
        throw new Error("adapter unavailable");
      },
      hasConsent: () => true,
    }).pageView("home"),
  );
});

test("analytics is quiet by default, and a debug flag on a non-loopback host stays quiet", () =>
  storefront(async (page, events, origin) => {
    const cart = page.getByRole("button", { name: /^Cart \(/ });
    await page.goto(origin + "/#p-3");
    await page.getByRole("button", { name: "Add to cart", exact: true }).click();
    await cart.click();
    await page.locator("#v-cart.on").waitFor();
    assert.deepEqual(await events(), []);

    await page.context().route("http://daily-bread.test/**", async (route) => {
      const url = new URL(route.request().url());
      const response = await route.fetch({ url: origin + url.pathname + url.search });
      await route.fulfill({ response });
    });
    await page.goto("http://daily-bread.test/?analytics=debug#p-3");
    await page.locator("#v-product.on").waitFor();
    assert.deepEqual(await events(), []);
  }));

test("debug search and view events count interactions without copying private URLs or terms", () =>
  storefront(async (page, events, origin) => {
    const debug = origin + "/?analytics=debug&email=private@example.test";
    await page.goto(debug);
    const search = page.getByRole("searchbox", { name: "Search products" });
    await search.fill("Rewena Sourdough");
    assert.equal((await events()).length, 1);
    await search.press("Enter");
    await page.locator("#v-shop.on").waitFor();
    await page
      .locator("#products")
      .getByRole("link", { name: "Rēwena sourdough", exact: true })
      .click();
    await page.locator("#v-product.on").waitFor();
    await page.goBack();
    await page.locator("#v-shop.on").waitFor();
    await search.fill("private@example.test 20 Example Road");
    await search.press("Enter");
    await page.getByRole("heading", { name: /^No products found for/ }).waitFor();

    const seen = await events();
    assert.deepEqual(
      seen.filter(({ name }) => name.startsWith("search")),
      [
        {
          name: "search",
          params: { search_term: "Rēwena sourdough", result_count: 1, search_surface: "results" },
        },
        ...["search", "search_no_results"].map((name) => ({
          name,
          params: { search_term: "(unclassified)", result_count: 0, search_surface: "results" },
        })),
      ],
    );
    assert.deepEqual(
      seen.filter(({ name }) => name === "page_view").map(({ params }) => params.page_path),
      ["/", "/#search", "/#p-3", "/#search", "/#search"],
    );
    assert.equal(seen.filter(({ name }) => name === "view_item").length, 1);
    assert.doesNotMatch(JSON.stringify(seen), /private@example|Example Road|analytics=debug/);
  }));

test("debug cart actions capture deltas, selections and a single validated demo checkout", () =>
  storefront(async (page, events, origin) => {
    await page.goto(origin + "/?analytics=debug#p-3");
    await page
      .getByRole("combobox", { name: /^slicing$/i })
      .selectOption({ label: "Toast slice · $13.00" });
    await page.getByRole("button", { name: "Add to cart", exact: true }).click();
    const cart = page.getByRole("button", { name: /^Cart \(/ });
    await cart.click();
    await page.locator("#v-cart.on").waitFor();
    await cart.click();
    await page.getByRole("radio", { name: "Local delivery" }).check();
    const postcode = page.locator("#postcode-form input");
    const check = page.locator("#postcode-form button");
    const review = page.getByRole("button", { name: "Review order · demo" });
    await review.click();
    await postcode.fill("9999");
    await check.click();
    await postcode.fill("0600");
    await review.click();
    await page.getByRole("button", { name: "Increase quantity", exact: true }).click();
    await page.locator(".cart-notes summary").click();
    await page.locator(".cart-notes textarea").fill("Private note: call private@example.test");
    await review.click();
    await page.getByRole("dialog").waitFor();
    await page.getByRole("button", { name: "Back to cart" }).click();
    await review.click();
    await page.getByRole("button", { name: "Back to cart" }).click();
    await page.getByRole("radio", { name: "Store pickup" }).check();
    await page.locator("#bakery").selectOption("New Lynn");
    await page.getByRole("button", { name: "Decrease quantity", exact: true }).click();
    await page.getByRole("button", { name: "Edit", exact: true }).click();
    await page.getByLabel("Option for Rēwena sourdough").selectOption("0");
    await page.getByRole("button", { name: "Save", exact: true }).click();
    await page.getByRole("button", { name: "Remove Rēwena sourdough from cart" }).click();

    const seen = await events();
    const named = (name) => seen.filter((event) => event.name === name).map(({ params }) => params);
    assert.equal(named("view_cart").length, 1);
    assert.deepEqual(
      named("add_to_cart").map(({ cart_action, value }) => [cart_action, value]),
      [
        ["add", 13],
        ["quantity_change", 13],
        ["variant_change", 13],
      ],
    );
    assert.deepEqual(
      named("remove_from_cart").map(({ cart_action, value }) => [cart_action, value]),
      [
        ["quantity_change", 13],
        ["variant_change", 13],
        ["remove", 13],
      ],
    );
    assert.deepEqual(
      named("select_fulfilment_method").map(({ fulfilment_method }) => fulfilment_method),
      ["local_delivery", "pickup"],
    );
    assert.deepEqual(named("select_bakery"), [
      { bakery_location: "New Lynn", event_source: "cart" },
    ]);
    assert.deepEqual(
      named("delivery_eligibility_failure").map(({ failure_reason, event_source }) => [
        failure_reason,
        event_source,
      ]),
      [
        ["invalid_postcode", "cart_postcode"],
        ["out_of_area", "cart_postcode"],
        ["below_minimum", "order_review"],
      ],
    );
    assert.equal(named("begin_checkout").length, 1);
    assert.equal(named("begin_checkout")[0].checkout_stage, "demo_review");
    assert.equal(named("begin_checkout")[0].currency, "NZD");
    assert.equal(named("begin_checkout")[0].value, 26);
    assert.equal(named("begin_checkout")[0].items[0].item_variant, "Toast slice");
    assert.equal(named("purchase").length, 0);
    assert.doesNotMatch(JSON.stringify(seen), /9999|0600|Private note|private@example/);
  }));

test("local menu, directions, catering and the standalone Holiday Hours page have explicit events", () =>
  storefront(async (page, events, origin) => {
    await page.goto(origin + "/?analytics=debug#menu");
    const botany = page.locator("#mtabs").getByRole("button", { name: "Botany & Stonefields" });
    await botany.click();
    await page.locator("#mtabs").getByRole("button", { name: "New Lynn" }).click();
    function testLinkClick(selector) {
      return page
        .locator(selector)
        .first()
        .evaluate((link) => {
          // Dispatch a real bubbling click and suppress navigation in the test only.
          document.addEventListener("click", (event) => event.preventDefault(), { once: true });
          link.click();
        });
    }
    await testLinkClick('#menu-addresses a[data-directions-location="New Lynn"]');
    await page.locator('#nav [data-catering-link="catering_page"]').click();
    await page.locator("#v-catering.on").waitFor();
    await testLinkClick('[data-catering-link="ordering_provider"]');
    await testLinkClick('[data-catering-link="enquiry"]');
    let seen = await events();
    assert.deepEqual(
      seen.filter(({ name }) => name === "menu_view").map(({ params }) => params.menu_name),
      ["Botany & Stonefields", "New Lynn"],
    );
    assert.deepEqual(
      seen
        .filter(({ name }) => name === "catering_link_click")
        .map(({ params }) => params.link_destination),
      ["catering_page", "ordering_provider", "enquiry"],
    );
    assert.deepEqual(seen.find(({ name }) => name === "store_directions_click").params, {
      bakery_location: "New Lynn",
      event_source: "menu",
    });
    assert.doesNotMatch(JSON.stringify(seen), /https?:|mailto:|@|Portage Road/);

    await page
      .locator(".bar")
      .getByRole("link", { name: /Free local delivery/ })
      .click();
    await page.locator("#v-delivery.on").waitFor();
    const deliveryCheck = page.getByRole("button", { name: "Check postcode", exact: true });
    await deliveryCheck.click();
    await page.locator("#delivery-postcode").fill("9999");
    await deliveryCheck.click();
    const failures = (await events()).filter(({ name }) => name === "delivery_eligibility_failure");
    assert.deepEqual(
      failures.map(({ params }) => params),
      [
        { failure_reason: "invalid_postcode", event_source: "delivery_page" },
        { failure_reason: "out_of_area", event_source: "delivery_page" },
      ],
    );

    await page.goto(origin + "/holiday-hours?analytics=debug#new-lynn");
    await page.locator("#holiday-jump").selectOption("botany");
    seen = await events();
    assert.deepEqual(seen, [
      { name: "page_view", params: { page_path: "/holiday-hours", page_name: "holiday-hours" } },
      {
        name: "select_bakery",
        params: { bakery_location: "Botany", event_source: "holiday_hours" },
      },
    ]);
  }));
