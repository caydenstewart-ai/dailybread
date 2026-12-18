import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { launchBrowser, openPage, viewports } from "../scripts/browser.mjs";
import { serve } from "../scripts/serve.mjs";
import { createFakeShopify, rewenaVariants, shopifyConfig } from "./helpers/fake-shopify.mjs";

// Drives the real storefront in a browser against a fake Shopify Ajax cart, the same way the
// theme runs it: `window.dbShopify` is what the Liquid snippet publishes. Live Shopify behaviour
// is checked separately on an unpublished development theme.
let server;
let browser;
before(async () => {
  server = await serve("dist");
  browser = await launchBrowser();
});
after(async () => {
  await browser?.close();
  await server?.close();
});

async function shop(viewport, run, { variants = rewenaVariants, delay = 0 } = {}) {
  const fake = createFakeShopify(variants);
  const page = await openPage(browser, viewport);
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.clock.setFixedTime(new Date("2026-12-12T23:00:00Z"));
  await page.addInitScript((config) => (globalThis.dbShopify = config), shopifyConfig(variants));
  await page.route(/\/cart(\/(add|change|update))?\.js$/, async (route) => {
    const request = route.request();
    if (delay) await new Promise((resolve) => setTimeout(resolve, delay));
    const body = request.postData();
    let result;
    try {
      result = fake.handle(
        request.method(),
        new URL(request.url()).pathname,
        body && JSON.parse(body),
      );
    } catch {
      return route.abort("failed");
    }
    await route.fulfill({
      status: result.status,
      contentType: "application/json",
      body: JSON.stringify(result.body),
    });
  });
  await page.route("**/checkout", (route) =>
    route.fulfill({ status: 200, contentType: "text/html", body: "<h1>Shopify checkout</h1>" }),
  );
  try {
    await run(page, server.origin, fake);
    assert.deepEqual(errors, []);
  } finally {
    await page.context().close();
  }
}

const addProduct = (page) =>
  page.locator("#pd").getByRole("button", { name: "Add to cart", exact: true });
const slicing = (page) => page.getByRole("combobox", { name: /^slicing$/i });
const total = (page) => page.locator("#tot");

for (const viewport of viewports) {
  test(`${viewport.name} sells all three Rēwena variants through the Shopify cart to checkout`, () =>
    shop(viewport, async (page, origin, fake) => {
      await page.goto(origin + "/#p-3");
      await page.locator("#v-product.on").waitFor();
      for (const slot of ["0", "1", "2"]) {
        await slicing(page).selectOption(slot);
        await addProduct(page).click();
        await page
          .locator("#pd .add-feedback")
          .getByText(/added to cart/)
          .waitFor();
      }
      assert.deepEqual(
        [...fake.state.items],
        [
          [rewenaVariants[0].id, 1],
          [rewenaVariants[1].id, 1],
          [rewenaVariants[2].id, 1],
        ],
      );

      await page.goto(origin + "/#cart");
      for (const key of ["3_0", "3_1", "3_2"])
        await page.locator(`[data-cart-line="${key}"]`).waitFor();
      assert.equal(await total(page).innerText(), "$39.00");
      assert.equal(
        await page.getByRole("button", { name: "Review order", exact: true }).count(),
        1,
      );
      assert.equal(await page.getByText("Review order · demo").count(), 0);

      // Quantity, stock limit, variant change, removal.
      const whole = page.locator('[data-cart-line="3_0"]');
      await whole.getByRole("button", { name: "Increase quantity" }).click();
      await page.waitForFunction(() => document.querySelector("#tot").textContent === "$52.00");
      const toast = page.locator('[data-cart-line="3_2"]');
      await toast.getByRole("button", { name: "Increase quantity" }).click();
      await toast.getByRole("button", { name: "Increase quantity" }).click();
      await page.getByText(/Only 2 of this option are available/).waitFor();
      assert.equal(fake.state.items.get(rewenaVariants[2].id), 2);
      await toast.getByRole("button", { name: "Edit" }).click();
      await toast.getByRole("combobox").selectOption("0");
      await toast.getByRole("button", { name: "Save" }).click();
      await page.locator('[data-cart-line="3_2"]').waitFor({ state: "detached" });
      assert.equal(await whole.locator(".sheet-qty span").innerText(), "4");
      await page
        .locator('[data-cart-line="3_1"]')
        .getByRole("button", { name: /^Remove/ })
        .click();
      await page.locator('[data-cart-line="3_1"]').waitFor({ state: "detached" });
      assert.equal(await total(page).innerText(), "$52.00");

      // Persistence: a reload shows the same Shopify cart.
      await page.reload();
      await page.locator('[data-cart-line="3_0"]').waitFor();
      assert.equal(await page.locator('[data-cart-line="3_0"] .sheet-qty span').innerText(), "4");
      assert.equal(await total(page).innerText(), "$52.00");

      // Checkout handoff carries the pickup choice and notes.
      await page.locator("#bakery").selectOption("New Lynn");
      const dates = await page
        .locator("#pickup-day option")
        .evaluateAll((options) => options.map((option) => option.value).filter(Boolean));
      assert.ok(dates.length);
      await page.locator("#pickup-day").selectOption(dates[0]);
      await page.locator(".cart-notes summary").click();
      await page.locator(".sheet-foot textarea").fill("Sliced thin please");
      await page.getByRole("button", { name: "Review order", exact: true }).click();
      await page.getByRole("button", { name: "Continue to checkout" }).click();
      await page.waitForURL("**/checkout");
      assert.deepEqual(fake.state.attributes, {
        Fulfilment: "Pickup",
        "Pickup location": "New Lynn",
        "Requested date": dates[0],
      });
      assert.equal(fake.state.note, "Sliced thin please");
    }));
}

test("shows loading and error states without losing the cart", () =>
  shop(viewports[1], async (page, origin, fake) => {
    await page.goto(origin + "/#p-3");
    await page.locator("#v-product.on").waitFor();
    fake.state.fail = null;
    const button = addProduct(page);
    await button.click();
    await page
      .locator("#pd .add-feedback")
      .getByText(/added to cart/)
      .waitFor();
    // Shopify is unreachable: the customer is told, and the cart is untouched.
    await page.route(/\/cart\/add\.js$/, (route) => route.abort("failed"));
    await page.waitForTimeout(600); // the page treats presses under 500 ms apart as one
    await button.click();
    await page
      .locator("#pd .add-feedback")
      .getByText(/couldn’t reach the shop/)
      .waitFor();
    assert.equal(await button.isEnabled(), true);
    assert.equal(fake.state.items.get(rewenaVariants[0].id), 1);
  }));

test("disables the add button while Shopify is answering", () =>
  shop(
    viewports[1],
    async (page, origin) => {
      await page.goto(origin + "/#p-3");
      await page.locator("#v-product.on").waitFor();
      const button = addProduct(page);
      await button.click();
      await page.locator("#pd button[aria-busy=true]").waitFor();
      assert.equal(await page.locator("#pd button[aria-busy=true]").textContent(), "Adding…");
      await page
        .locator("#pd .add-feedback")
        .getByText(/added to cart/)
        .waitFor();
      assert.equal(await button.isEnabled(), true);
    },
    { delay: 400 },
  ));

test("a sold-out variant cannot be added and nothing is substituted", () =>
  shop(
    viewports[1],
    async (page, origin, fake) => {
      await page.goto(origin + "/#p-3");
      await page.locator("#v-product.on").waitFor();
      await slicing(page).selectOption("2");
      await page.getByText(/This option is unavailable to order/).waitFor();
      assert.equal(await addProduct(page).count(), 0);
      assert.equal(
        await slicing(page).locator("option").nth(2).textContent(),
        "Toast slice · $13.00 · Sold out",
      );
      assert.equal(
        fake.state.requests.some((request) => request.path.includes("add")),
        false,
      );
    },
    { variants: rewenaVariants.map((variant, index) => ({ ...variant, available: index !== 2 })) },
  ));
