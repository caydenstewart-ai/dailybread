import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { launchBrowser, openPage, viewports } from "../scripts/browser.mjs";
import { serve } from "../scripts/serve.mjs";
import { createFakeShopify, rewenaVariants, shopifyConfig } from "./helpers/fake-shopify.mjs";
import { themeHtml } from "./helpers/theme-html.mjs";

// Drives the real storefront in a browser against a fake Shopify Ajax cart, the same way the
// theme runs it: the page is the theme's HTML (demo-only blocks swapped out) and `window.dbShopify`
// is what the Liquid snippet publishes. Live Shopify behaviour is checked on a development theme.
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

async function shop(viewport, run, { variants = rewenaVariants, delay = 0, seed } = {}) {
  const fake = createFakeShopify(variants);
  seed?.(fake);
  const page = await openPage(browser, viewport);
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.clock.setFixedTime(new Date("2026-12-12T23:00:00Z"));
  await page.addInitScript((config) => (globalThis.dbShopify = config), shopifyConfig(variants));
  await page.route(
    (url) => url.pathname === "/",
    async (route) => {
      const response = await route.fetch();
      const headers = { ...response.headers() };
      delete headers["content-length"];
      await route.fulfill({ status: 200, headers, body: themeHtml(await response.text()) });
    },
  );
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

const marker = "— Daily Bread fulfilment request (not confirmed by Shopify) —";
const addProduct = (page) =>
  page.locator("#pd").getByRole("button", { name: "Add to cart", exact: true });
const slicing = (page) => page.getByRole("combobox", { name: /^slicing$/i });
const total = (page) => page.locator("#tot");
const checkout = (page) => page.getByRole("button", { name: "Checkout", exact: true });
const lineQuantity = (page, key) => page.locator(`[data-cart-line="${key}"] .sheet-qty span`);
const firstDate = async (page) => {
  const dates = await page
    .locator("#pickup-day option")
    .evaluateAll((options) => options.map((option) => option.value).filter(Boolean));
  assert.ok(dates.length);
  return dates[0];
};
const choosePickup = async (page) => {
  await page.locator("#bakery").selectOption("New Lynn");
  const date = await firstDate(page);
  await page.locator("#pickup-day").selectOption(date);
  return date;
};

for (const viewport of viewports) {
  test(`${viewport.name} sells all three Rēwena variants through the Shopify cart to checkout`, () =>
    shop(viewport, async (page, origin, fake) => {
      await page.goto(origin + "/#p-3");
      await page.locator("#v-product.on").waitFor();
      // The theme has no demo wording and no product-page pickup picker.
      assert.equal(await page.getByText(/preview catalogue/i).count(), 0);
      assert.equal(await page.locator("#product-pickup").count(), 0);
      for (const slot of ["0", "1", "2"]) {
        await slicing(page).selectOption(slot);
        await addProduct(page).click();
        await page
          .locator("#pd .add-feedback")
          .getByText(/added to cart/)
          .waitFor();
        await page.waitForTimeout(550); // the page treats presses under 500 ms apart as one
      }
      assert.deepEqual(
        [...fake.state.items],
        rewenaVariants.slice(0, 3).map((variant) => [variant.id, 1]),
      );

      await page.goto(origin + "/#cart");
      for (const key of ["3_0", "3_1", "3_2"])
        await page.locator(`[data-cart-line="${key}"]`).waitFor();
      assert.equal(await total(page).innerText(), "$39.00");
      // No review popup, demo label or fee estimate. One Checkout button.
      assert.equal(await page.locator("#review").count(), 0);
      assert.equal(await page.locator("#v-cart").getByText(/demo/i).count(), 0);
      assert.equal(await checkout(page).count(), 1);
      assert.equal(await page.locator("#subtotal-label").innerText(), "Subtotal");
      assert.match(
        await page.locator("#tax-note").innerText(),
        /recalculates delivery eligibility and price using your final address/,
      );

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
      assert.equal(await lineQuantity(page, "3_0").innerText(), "4");
      await page
        .locator('[data-cart-line="3_1"]')
        .getByRole("button", { name: /^Remove/ })
        .click();
      await page.locator('[data-cart-line="3_1"]').waitFor({ state: "detached" });
      assert.equal(await total(page).innerText(), "$52.00");

      // Persistence: a reload shows the same Shopify cart.
      await page.reload();
      await page.locator('[data-cart-line="3_0"]').waitFor();
      assert.equal(await lineQuantity(page, "3_0").innerText(), "4");
      assert.equal(await total(page).innerText(), "$52.00");

      // One click on Checkout goes straight to Shopify with the choices saved on the cart.
      const date = await choosePickup(page);
      await page.locator(".cart-notes summary").click();
      await page.locator(".sheet-foot textarea").fill("Sliced thin please");
      await checkout(page).click();
      await page.waitForURL("**/checkout");
      assert.deepEqual(fake.state.attributes, {
        Fulfilment: "Pickup",
        "Pickup location": "New Lynn",
        "Requested date": date,
      });
      assert.equal(
        fake.state.note,
        `Sliced thin please\n\n${marker}\nPickup at New Lynn, requested date ${date}`,
      );
    }));
}

for (const viewport of viewports) {
  test(`${viewport.name} opens the page when the saved pickup date is too late to order`, () =>
    shop(
      viewport,
      async (page, origin) => {
        // Saved on an earlier visit. It is now past the cutoff for 13 December.
        await page.addInitScript(() =>
          localStorage.setItem(
            "dailybread-demo-pickup",
            JSON.stringify({ bakery: "New Lynn", date: "2026-12-13" }),
          ),
        );
        await page.goto(origin + "/#cart");
        await page.locator('[data-cart-line="3_0"]').waitFor();
        assert.equal(await page.locator("#bakery").inputValue(), "New Lynn");
        assert.equal(await page.locator("#pickup-day").inputValue(), "");
        assert.equal(await page.getByText("This page couldn’t load").isVisible(), false);
        // The customer is stopped until they choose a new date, and can then check out.
        await checkout(page).click();
        assert.equal(await page.evaluate(() => document.activeElement.id), "pickup-day");
        await page.locator("#pickup-day").selectOption(await firstDate(page));
        await checkout(page).click();
        await page.waitForURL("**/checkout");
      },
      { seed: ({ state }) => state.items.set(rewenaVariants[0].id, 1) },
    ));
}

test("keeps the existing pickup, delivery and postcode rules, without quoting fees", () =>
  shop(viewports[1], async (page, origin, fake) => {
    await page.goto(origin + "/#p-3");
    await page.locator("#v-product.on").waitFor();
    await addProduct(page).click();
    await page
      .locator("#pd .add-feedback")
      .getByText(/added to cart/)
      .waitFor();
    await page.goto(origin + "/#cart");
    await page.locator('[data-cart-line="3_0"]').waitFor();
    // Pickup needs a bakery and date: Checkout stops and nothing is sent to Shopify.
    await checkout(page).click();
    await page.getByText("Choose a bakery for pickup.").waitFor();
    assert.equal(
      fake.state.requests.some((request) => request.path.includes("update")),
      false,
    );
    // Local delivery checks the postcode zone, but shows no fee or estimated total.
    await page.getByRole("radio", { name: "Local delivery" }).check();
    await page.getByRole("textbox", { name: "Delivery postcode" }).fill("9999");
    await page.locator("#postcode-form").getByRole("button", { name: "Check" }).click();
    await page.getByText("This postcode is outside our local delivery area.").waitFor();
    await checkout(page).click();
    assert.equal(page.url().includes("/checkout"), false);
    assert.equal(await page.getByText(/Estimated total|Local delivery \$|from \$\d/i).count(), 0);
    assert.equal(
      fake.state.requests.some((request) => request.path.includes("update")),
      false,
    );
  }));

test("clears old fulfilment details, keeps other attributes, and keeps the customer's note", () =>
  shop(
    viewports[1],
    async (page, origin, fake) => {
      await page.goto(origin + "/#p-3");
      await page.locator("#v-product.on").waitFor();
      await addProduct(page).click();
      await page
        .locator("#pd .add-feedback")
        .getByText(/added to cart/)
        .waitFor();
      await page.goto(origin + "/#cart");
      await page.locator('[data-cart-line="3_0"]').waitFor();
      await page.locator(".cart-notes summary").click();
      // The note from an earlier visit is shown, not erased.
      assert.equal(await page.locator(".sheet-foot textarea").inputValue(), "Earlier note");
      const date = await choosePickup(page);
      await checkout(page).click();
      await page.waitForURL("**/checkout");
      assert.deepEqual(fake.state.attributes, {
        "Gift wrap": "yes",
        Fulfilment: "Pickup",
        "Pickup location": "New Lynn",
        "Requested date": date,
      });
      assert.equal(
        fake.state.note,
        `Earlier note\n\n${marker}\nPickup at New Lynn, requested date ${date}`,
      );
    },
    {
      seed: ({ state }) => {
        state.attributes = {
          "Gift wrap": "yes",
          Fulfilment: "Local delivery",
          "Delivery postcode": "0600",
          "Requested date": "2026-12-01",
        };
        state.note = `Earlier note\n\n${marker}\nLocal delivery to 0600, requested date 2026-12-01`;
      },
    },
  ));

test("a price or stock change since the customer last looked stops checkout once", () =>
  shop(viewports[1], async (page, origin, fake) => {
    await page.goto(origin + "/#p-3");
    await page.locator("#v-product.on").waitFor();
    await addProduct(page).click();
    await page
      .locator("#pd .add-feedback")
      .getByText(/added to cart/)
      .waitFor();
    await page.goto(origin + "/#cart");
    await page.locator('[data-cart-line="3_0"]').waitFor();
    await choosePickup(page);
    assert.equal(await total(page).innerText(), "$13.00");
    fake.store.get(rewenaVariants[0].id).price = 1500;
    await checkout(page).click();
    await page.getByText(/Your cart changed/).waitFor();
    assert.equal(await total(page).innerText(), "$15.00");
    assert.equal(page.url().includes("/checkout"), false);
    assert.equal(
      fake.state.requests.some((request) => request.path.includes("update")),
      false,
    );
    await checkout(page).click();
    await page.waitForURL("**/checkout");
  }));

test("Checkout works from the keyboard", () =>
  shop(viewports[1], async (page, origin, fake) => {
    await page.goto(origin + "/#p-3");
    await page.locator("#v-product.on").waitFor();
    await addProduct(page).click();
    await page
      .locator("#pd .add-feedback")
      .getByText(/added to cart/)
      .waitFor();
    await page.goto(origin + "/#cart");
    await page.locator('[data-cart-line="3_0"]').waitFor();
    await choosePickup(page);
    await checkout(page).focus();
    assert.equal(await page.evaluate(() => document.activeElement.id), "checkout");
    await page.keyboard.press("Enter");
    await page.waitForURL("**/checkout");
    assert.equal(fake.state.attributes.Fulfilment, "Pickup");
  }));

test("shows loading and error states without losing the cart", () =>
  shop(viewports[1], async (page, origin, fake) => {
    await page.goto(origin + "/#p-3");
    await page.locator("#v-product.on").waitFor();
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

test("shop cards say when a product cannot be ordered yet", () =>
  shop(viewports[1], async (page, origin) => {
    await page.goto(origin + "/#shop");
    await page.locator("#products .card").first().waitFor();
    const live = page.locator("#products .card", { hasText: "Rēwena sourdough" });
    assert.equal(await live.locator(".card-status").count(), 0);
    const pending = page.locator("#products .card-unavailable");
    assert.ok((await pending.count()) > 10);
    for (const status of await pending.locator(".card-status").allTextContents())
      assert.equal(status, "Not available to order yet");
    assert.equal(
      await pending
        .first()
        .locator(".row")
        .innerText()
        .then((text) => /Price TBC/.test(text)),
      true,
    );
    assert.equal(await pending.first().locator("[data-add-product]").count(), 0);
  }));

test("a cart that is still loading or cannot be read is never called empty", () =>
  shop(
    viewports[0],
    async (page, origin) => {
      const items = page.locator("#items");
      await page.goto(origin + "/#cart");
      await items.getByText("Loading your cart…").waitFor();
      assert.doesNotMatch(await items.innerText(), /empty/);
      await page.locator('[data-cart-line="3_0"]').waitFor();
      assert.equal(await lineQuantity(page, "3_0").innerText(), "2");

      await page.route(/\/cart\.js$/, (route) => route.abort("failed"));
      await page.reload();
      await items.getByText("We couldn’t load your cart.").waitFor();
      assert.doesNotMatch(await items.innerText(), /empty/);

      // Coming back to the tab reads the cart again and clears the error.
      await page.unroute(/\/cart\.js$/);
      await page.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));
      await page.locator('[data-cart-line="3_0"]').waitFor();
      assert.equal(await page.locator("#cart-recovery-message").textContent(), "");
    },
    { delay: 400, seed: (fake) => fake.state.items.set(rewenaVariants[0].id, 2) },
  ));

test("an empty Shopify cart is called empty once it has been read", () =>
  shop(viewports[0], async (page, origin) => {
    await page.goto(origin + "/#cart");
    await page.getByRole("heading", { name: "Your cart is empty." }).waitFor();
  }));
