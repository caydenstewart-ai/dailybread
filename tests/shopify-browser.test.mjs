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
  // The Ajax cart, plus the Storefront API that Checkout uses to set the delivery preference.
  const api = /\/(cart(\/(add|change|update))?\.js|api\/2026-10\/graphql\.json)$/;
  await page.route(api, async (route) => {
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

for (const viewport of viewports) {
  test(`${viewport.name} carries the bakery picked on Home or Shop into the cart`, () =>
    shop(viewport, async (page, origin) => {
      const picker = (view) => page.locator(`#v-${view} .earliest select`);
      await page.goto(origin + "/#home");
      await picker("home").selectOption("Ponsonby");
      await page.goto(origin + "/#p-3");
      await addProduct(page).click();
      await page
        .locator("#pd .add-feedback")
        .getByText(/added to cart/)
        .waitFor();
      await page.goto(origin + "/#cart");
      // Only the bakery is filled in. The customer still chooses the date.
      assert.equal(await page.locator("#bakery").inputValue(), "Ponsonby");
      assert.equal(await page.locator("#pickup-day").inputValue(), "");
      await firstDate(page);

      await page.goto(origin + "/#shop");
      await picker("shop").selectOption("Takapuna");
      await page.goto(origin + "/#cart");
      await page.reload();
      await page.locator('[data-cart-line="3_0"]').waitFor();
      assert.equal(await page.locator("#bakery").inputValue(), "Takapuna");

      // A change in the cart shows on Home too, so the two never disagree.
      await page.locator("#bakery").selectOption("Belmont");
      await page.goto(origin + "/#home");
      assert.equal(await picker("home").inputValue(), "Belmont");
    }));
}

test("checking another bakery on Home never changes a saved pickup", () =>
  shop(viewports[0], async (page, origin) => {
    await page.goto(origin + "/#p-3");
    await addProduct(page).click();
    await page
      .locator("#pd .add-feedback")
      .getByText(/added to cart/)
      .waitFor();
    await page.goto(origin + "/#cart");
    const date = await choosePickup(page);
    await page.goto(origin + "/#home");
    const hint = page.locator("#v-home .earliest");
    await hint.locator("select").selectOption("Federal St");
    assert.equal(await hint.locator("select").inputValue(), "Federal St");
    await page.goto(origin + "/#cart");
    await page.reload();
    await page.getByText(/^Pickup at New Lynn/).waitFor();
    assert.equal(await page.locator("#bakery").inputValue(), "New Lynn");
    assert.equal(await page.locator("#pickup-day").inputValue(), date);
  }));

test("checking another bakery on Home keeps a saved pickup whose date has passed", () =>
  shop(viewports[0], async (page, origin) => {
    const key = "dailybread-demo-pickup";
    const saved = JSON.stringify({ bakery: "New Lynn", date: "2026-12-13" });
    await page.addInitScript(([name, value]) => localStorage.setItem(name, value), [key, saved]);
    await page.goto(origin + "/#home");
    await page.locator("#v-home .earliest select").selectOption("Ponsonby");
    assert.equal(await page.evaluate((name) => localStorage.getItem(name), key), saved);
    await page.goto(origin + "/#p-3");
    await addProduct(page).click();
    await page
      .locator("#pd .add-feedback")
      .getByText(/added to cart/)
      .waitFor();
    await page.goto(origin + "/#cart");
    // The customer is still told why a new date is needed.
    await page
      .locator("#pickup-message")
      .getByText(/Choose another pickup date/)
      .waitFor();
    assert.equal(await page.locator("#bakery").inputValue(), "New Lynn");
  }));

test("Home follows a pickup saved in another tab", () =>
  shop(viewports[1], async (page, origin) => {
    await page.goto(origin + "/#p-3");
    await addProduct(page).click();
    await page
      .locator("#pd .add-feedback")
      .getByText(/added to cart/)
      .waitFor();
    await page.goto(origin + "/#cart");
    const date = await choosePickup(page);
    await page.goto(origin + "/#home");
    const picker = page.locator("#v-home .earliest select");
    await picker.selectOption("Federal St");
    await page.evaluate((day) => {
      const key = "dailybread-demo-pickup";
      localStorage.setItem(key, JSON.stringify({ bakery: "Botany", date: day }));
      window.dispatchEvent(new window.StorageEvent("storage", { key, storageArea: localStorage }));
    }, date);
    assert.equal(await picker.inputValue(), "Botany");
  }));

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

test("Checkout tells Shopify which bakery was chosen before opening checkout", () =>
  shop(viewports[1], async (page, origin, fake) => {
    let openedWith;
    await page.route("**/checkout", (route) => {
      openedWith = structuredClone(fake.state.delivery);
      return route.fulfill({ status: 200, contentType: "text/html", body: "<h1>Checkout</h1>" });
    });
    await page.goto(origin + "/#p-3");
    await page.locator("#v-product.on").waitFor();
    await addProduct(page).click();
    await page
      .locator("#pd .add-feedback")
      .getByText(/added to cart/)
      .waitFor();
    await page.goto(origin + "/#cart");
    await page.locator('[data-cart-line="3_0"]').waitFor();
    await page.locator("#bakery").selectOption("Ponsonby");
    await page.locator("#pickup-day").selectOption(await firstDate(page));
    await checkout(page).click();
    await page.waitForURL("**/checkout");
    assert.deepEqual(openedWith, { deliveryMethod: ["PICK_UP"], pickupHandle: ["97576484973"] });
    const change = fake.state.requests.find((request) => request.body?.variables);
    assert.equal(change.body.variables.cartId, "gid://shopify/Cart/fake-cart-token?key=fake-key");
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

// Checkout and the delivery preference. The exact wording is what the customer must see.
const graphqlPath = "**/api/2026-10/graphql.json";
const again = " Press Checkout again to continue.";
const keptNewLynn =
  "Checkout may still show New Lynn. Please choose Ponsonby there before you pay." + again;
const keptOther = (bakery) =>
  `Checkout may still show another bakery. Please choose ${bakery} there before you pay.${again}`;
const keptPickup =
  "Checkout may still show pickup. Please choose Ship there before you pay." + again;
const keptShip =
  "Checkout may still show Ship. Please choose Pickup and Ponsonby there before you pay." + again;
const cartChanged =
  "Your cart changed, so prices or availability may differ. Check it, then choose Checkout again.";

const newLynnPickup = { deliveryMethod: ["PICK_UP"], pickupHandle: ["97202241645"] };
// Shopify keeps this choice whatever the page asks for.
const stuck = (delivery) => (fake) => {
  fake.state.items.set(rewenaVariants[0].id, 1);
  fake.state.delivery = delivery;
  fake.state.deliveryLocked = true;
};
// Enough lines that, on a phone, the Checkout button and the message are not on one screen.
const tallCart = (delivery) => (fake) => {
  stuck(delivery)(fake);
  for (const variant of rewenaVariants) fake.state.items.set(variant.id, 2);
};

const openCart = async (page, origin, bakery = "Ponsonby") => {
  await page.goto(origin + "/#cart");
  await page.locator('[data-cart-line="3_0"]').waitFor();
  // A choice saved by an earlier visit is shown as a summary, so there is nothing to choose.
  if (!(await page.locator("#bakery").isVisible())) return;
  await page.locator("#bakery").selectOption(bakery);
  await page.locator("#pickup-day").selectOption(await firstDate(page));
};
// A saved pickup is changed the way a customer does it: edit, choose, save.
const changeBakery = async (page, bakery) => {
  await page.getByRole("button", { name: "Edit pickup" }).click();
  await page.locator("#bakery").selectOption(bakery);
  await page.locator("#pickup-day").selectOption(await firstDate(page));
  await page.getByRole("button", { name: "Save pickup" }).click();
};
const mutations = (fake) => fake.state.requests.filter((request) => request.body?.variables);
const sentDelivery = (request) => request.body.variables.buyerIdentity.preferences.delivery;
// Checkout warnings show just above the button that has to be pressed again.
const message = (page) => page.locator("#checkout-error");

async function waitForMessage(page, text) {
  await page.waitForFunction(
    (expected) => document.querySelector("#checkout-error").textContent === expected,
    text,
  );
  assert.equal(new URL(page.url()).pathname, "/");
}

// Inside the screen, below the sticky header, and not covered by anything else.
async function assertMessageOnScreen(page, shown = message(page)) {
  const box = await shown.evaluate((element) => {
    const { top, bottom, left, right, height } = element.getBoundingClientRect();
    const covered = [top + 2, (top + bottom) / 2, bottom - 2].filter(
      (y) => !element.contains(document.elementFromPoint((left + right) / 2, y)),
    );
    const header = document.querySelector("header").getBoundingClientRect();
    return {
      top,
      bottom,
      left,
      right,
      height,
      headerBottom: header.bottom,
      covered,
      width: globalThis.innerWidth,
      screen: globalThis.innerHeight,
    };
  });
  const detail = JSON.stringify(box);
  assert.ok(box.height > 0, detail);
  assert.ok(box.top >= Math.max(0, box.headerBottom), detail);
  assert.ok(box.bottom <= box.screen, detail);
  assert.ok(box.left >= 0 && box.right <= box.width, detail);
  assert.deepEqual(box.covered, [], detail);
}

async function assertButtonReady(page) {
  const button = page.locator("#checkout");
  const box = await button.evaluate((element) => {
    const { top, bottom } = element.getBoundingClientRect();
    const headerBottom = document.querySelector("header").getBoundingClientRect().bottom;
    return { top, bottom, headerBottom, screen: globalThis.innerHeight };
  });
  // A button that holds focus, or is asked for again, must be where the customer can see it.
  assert.ok(box.top >= Math.max(0, box.headerBottom), JSON.stringify(box));
  assert.ok(box.bottom <= box.screen, JSON.stringify(box));
  assert.equal(await button.isEnabled(), true);
  assert.equal(await button.textContent(), "Checkout");
  assert.equal(await button.getAttribute("aria-busy"), null);
}

// Everything the page shows or logs, so a test can prove the secret cart token is in neither.
function watchForToken(page) {
  const logged = [];
  page.on("console", (entry) => logged.push(entry.text()));
  return async () => {
    const shown = await page.evaluate(() => document.documentElement.outerHTML);
    assert.doesNotMatch(
      [shown, page.url(), ...logged].join("\n"),
      /fake-cart-token|fake-key/,
      "the cart token is in the page or the console",
    );
  };
}

for (const viewport of viewports) {
  test(`${viewport.name} warns on screen when Shopify kept another bakery, then lets checkout open`, () =>
    shop(
      viewport,
      async (page, origin, fake) => {
        const assertNoToken = watchForToken(page);
        await openCart(page, origin);
        await checkout(page).click();
        await waitForMessage(page, keptNewLynn);
        await assertMessageOnScreen(page);
        await assertButtonReady(page);
        await assertNoToken();
        await checkout(page).click();
        await page.waitForURL("**/checkout");
        assert.equal(mutations(fake).length, 2);
        await assertNoToken();
      },
      { seed: tallCart(newLynnPickup) },
    ));

  test(`${viewport.name} shows the "cart changed" message on screen`, () =>
    shop(
      viewport,
      async (page, origin, fake) => {
        await openCart(page, origin);
        fake.store.get(rewenaVariants[0].id).price = 1500;
        await checkout(page).click();
        await waitForMessage(page, cartChanged);
        await assertMessageOnScreen(page);
        await assertButtonReady(page);
      },
      { seed: tallCart(newLynnPickup) },
    ));

  // The other tests run with reduced motion. Most customers have smooth scrolling on, and focusing
  // the button starts a scroll that must not stop the message coming into view. The delay stands in
  // for the network: with instant replies the message appears before that scroll has begun.
  test(`${viewport.name} shows the warning and keeps keyboard focus with normal motion`, () =>
    shop(
      viewport,
      async (page, origin) => {
        await page.emulateMedia({ reducedMotion: "no-preference" });
        await openCart(page, origin);
        await page.evaluate(() => globalThis.scrollTo({ top: 0, behavior: "instant" }));
        await checkout(page).focus();
        await page.keyboard.press("Enter");
        await waitForMessage(page, keptNewLynn);
        await page.waitForTimeout(800); // long enough for any smooth scroll to finish
        await assertMessageOnScreen(page);
        await assertButtonReady(page);
        assert.equal(await page.evaluate(() => document.activeElement.id), "checkout");
        await page.keyboard.press("Enter");
        await page.waitForURL("**/checkout");
      },
      { seed: tallCart(newLynnPickup), delay: 40 },
    ));
}

for (const viewport of viewports) {
  test(`${viewport.name} says why, on screen, when the cart turns out to be empty`, () =>
    shop(
      viewport,
      async (page, origin, fake) => {
        await openCart(page, origin);
        // An older message must not stand in for the reason.
        await page.evaluate(() => {
          document.querySelector("#cart-quantity-message").textContent = "An older message.";
        });
        fake.state.items.clear();
        await checkout(page).click();
        // By id: the button's name changes while it works, long before it is hidden.
        await page.locator("#checkout").waitFor({ state: "hidden" });
        const top = page.locator("#cart-quantity-message");
        assert.equal(await top.textContent(), cartChanged);
        await assertMessageOnScreen(page, top);
      },
      { seed: tallCart(newLynnPickup) },
    ));

  test(`${viewport.name} takes a warning down once the customer changes the cart`, () =>
    shop(
      viewport,
      async (page, origin) => {
        const warning = page.locator("#checkout-error");
        await openCart(page, origin);
        await checkout(page).click();
        await waitForMessage(page, keptNewLynn);
        await page.locator('[data-cart-line="3_0"] [data-action="increase"]').click();
        await warning.waitFor({ state: "hidden" });
        // A different bakery is warned about again, and changing it again takes that down too.
        await changeBakery(page, "Takapuna");
        await checkout(page).click();
        await waitForMessage(
          page,
          "Checkout may still show New Lynn. Please choose Takapuna there before you pay." + again,
        );
        await changeBakery(page, "Belmont");
        await warning.waitFor({ state: "hidden" });
        await checkout(page).click();
        await waitForMessage(
          page,
          "Checkout may still show New Lynn. Please choose Belmont there before you pay." + again,
        );
        await page.getByRole("radio", { name: "Nationwide shipping" }).check();
        await warning.waitFor({ state: "hidden" });
      },
      { seed: tallCart(newLynnPickup) },
    ));
}

for (const viewport of viewports) {
  // A real press and release: the warning going must not move the button out from under it.
  test(`${viewport.name} opens checkout on one click after the postcode is edited`, () =>
    shop(
      viewport,
      async (page, origin) => {
        await page.goto(origin + "/#cart");
        await page.locator('[data-cart-line="3_0"]').waitFor();
        await page.getByRole("radio", { name: "Local delivery" }).check();
        const postcode = page.getByRole("textbox", { name: "Delivery postcode" });
        await postcode.fill("0600");
        await page.locator("#postcode-form").getByRole("button", { name: "Check" }).click();
        const dates = page.locator('[data-method="local"] select');
        if (await dates.count()) await dates.selectOption({ index: 1 });
        await checkout(page).click();
        await waitForMessage(page, keptPickup);
        // Typed key by key and left in the box, as a customer would.
        await postcode.click();
        await postcode.press("ControlOrMeta+a");
        await page.keyboard.type("0610");
        await checkout(page).scrollIntoViewIfNeeded();
        const box = await checkout(page).boundingBox();
        await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
        await page.mouse.down();
        await page.mouse.up();
        await page.waitForURL("**/checkout", { timeout: 5000 });
      },
      { seed: tallCart(newLynnPickup) },
    ));
}

test("a warning is brought fully into view on a very short screen", () =>
  shop(
    viewports[0],
    async (page, origin) => {
      await openCart(page, origin);
      await page.setViewportSize({ width: 320, height: 256 });
      await checkout(page).click();
      await waitForMessage(page, keptNewLynn);
      await assertMessageOnScreen(page);
    },
    { seed: tallCart(newLynnPickup) },
  ));

test("a warning does not take the customer out of the notes box", () =>
  shop(
    viewports[1],
    async (page, origin) => {
      await openCart(page, origin);
      await page.locator(".cart-notes summary").click();
      await checkout(page).click();
      await page.locator(".sheet-foot textarea").focus();
      await waitForMessage(page, keptNewLynn);
      assert.equal(await page.evaluate(() => document.activeElement.tagName), "TEXTAREA");
    },
    { seed: tallCart(newLynnPickup), delay: 100 },
  ));

test("warns again after the customer changes bakery, if Shopify still keeps the old one", () =>
  shop(
    viewports[0],
    async (page, origin) => {
      await openCart(page, origin, "Ponsonby");
      await checkout(page).click();
      await waitForMessage(page, keptOther("Ponsonby"));
      // Each change of bakery, including back to an earlier one, is warned about again.
      for (const bakery of ["New Lynn", "Ponsonby"]) {
        await changeBakery(page, bakery);
        await checkout(page).click();
        await waitForMessage(page, keptOther(bakery));
        await assertMessageOnScreen(page);
      }
      await checkout(page).click();
      await page.waitForURL("**/checkout");
    },
    { seed: stuck({ deliveryMethod: ["PICK_UP"], pickupHandle: ["123"] }) },
  ));

test("after a warning, choosing the bakery Shopify kept removes it and opens checkout", () =>
  shop(
    viewports[1],
    async (page, origin) => {
      await page.addInitScript(() =>
        globalThis.addEventListener("pagehide", () =>
          globalThis.sessionStorage.setItem(
            "qa-message",
            document.querySelector("#checkout-error").textContent,
          ),
        ),
      );
      await openCart(page, origin);
      await checkout(page).click();
      await waitForMessage(page, keptNewLynn);
      await changeBakery(page, "New Lynn");
      await checkout(page).click();
      await page.waitForURL("**/checkout");
      assert.equal(await page.evaluate(() => globalThis.sessionStorage.getItem("qa-message")), "");
    },
    { seed: stuck(newLynnPickup) },
  ));

for (const [method, label] of [
  ["local", "Local delivery"],
  ["shipping", "Nationwide shipping"],
]) {
  test(`warns when ${label.toLowerCase()} is wanted but Shopify kept pickup`, () =>
    shop(
      viewports[0],
      async (page, origin, fake) => {
        await page.goto(origin + "/#cart");
        await page.locator('[data-cart-line="3_0"]').waitFor();
        await page.getByRole("radio", { name: label }).check();
        if (method === "local") {
          await page.getByRole("textbox", { name: "Delivery postcode" }).fill("0600");
          await page.locator("#postcode-form").getByRole("button", { name: "Check" }).click();
        }
        const dates = page.locator(`[data-method="${method}"] select`);
        if (await dates.count()) {
          const values = await dates
            .locator("option")
            .evaluateAll((options) => options.map((option) => option.value).filter(Boolean));
          await dates.selectOption(values[0]);
        }
        await checkout(page).click();
        await waitForMessage(page, keptPickup);
        await assertMessageOnScreen(page);
        assert.deepEqual(sentDelivery(mutations(fake)[0]), {
          deliveryMethod: ["SHIPPING"],
          pickupHandle: [],
        });
        await checkout(page).click();
        await page.waitForURL("**/checkout");
      },
      { seed: tallCart(newLynnPickup) },
    ));
}

test("warns when pickup is wanted but Shopify kept shipping", () =>
  shop(
    viewports[0],
    async (page, origin) => {
      await openCart(page, origin);
      await checkout(page).click();
      await waitForMessage(page, keptShip);
      await assertMessageOnScreen(page);
      await checkout(page).click();
      await page.waitForURL("**/checkout");
    },
    { seed: tallCart({ deliveryMethod: ["SHIPPING"], pickupHandle: [] }) },
  ));

test("checkout opens with no message however the preference request fails", () =>
  shop(
    viewports[1],
    async (page, origin) => {
      const assertNoToken = watchForToken(page);
      // What the cart page was showing at the moment it was left.
      await page.addInitScript(() =>
        globalThis.addEventListener("pagehide", () => {
          const error = document.querySelector("#checkout-error");
          if (error)
            globalThis.sessionStorage.setItem(
              "qa-leaving",
              JSON.stringify([
                error.hidden ? "" : error.textContent,
                document.querySelector("#cart-quantity-message").textContent,
              ]),
            );
        }),
      );
      // Each bad answer also carries a kept bakery that differs, so trusting it would warn.
      const mismatch = {
        cartBuyerIdentityUpdate: {
          cart: { buyerIdentity: { preferences: { delivery: newLynnPickup } } },
          userErrors: [],
        },
      };
      const locations = {
        locations: {
          nodes: [{ id: "gid://shopify/Location/97576484973", name: "Daily Bread - Ponsonby" }],
        },
      };
      const answer = (status, body) => ({
        status,
        contentType: "application/json",
        body: JSON.stringify(body),
      });
      const failures = {
        "HTTP 500": (route, data) => route.fulfill(answer(500, { data })),
        "network abort": (route) => route.abort("failed"),
        "invalid JSON": (route) =>
          route.fulfill({ status: 200, contentType: "application/json", body: "<html>" }),
        "GraphQL errors": (route, data) =>
          route.fulfill(answer(200, { data, errors: [{ message: "No" }] })),
        userErrors: (route, data) =>
          route.fulfill(
            answer(200, {
              data: {
                cartBuyerIdentityUpdate: {
                  ...data.cartBuyerIdentityUpdate,
                  userErrors: [{ code: "INVALID" }],
                },
              },
            }),
          ),
      };
      for (const [name, fail] of Object.entries(failures)) {
        // Fail the first request (the bakery list), then only the second (the change itself).
        for (const step of name === "userErrors" ? ["change"] : ["bakery list", "change"]) {
          let failed = 0;
          await page.unroute(graphqlPath);
          await page.route(graphqlPath, (route) => {
            const change = Boolean(route.request().postDataJSON().variables);
            if (change !== (step === "change"))
              return route.fulfill(answer(200, { data: change ? mismatch : locations }));
            failed++;
            return fail(route, change ? mismatch : locations);
          });
          await openCart(page, origin);
          await checkout(page).click();
          await page.waitForURL("**/checkout");
          assert.equal(failed, 1, `${name} at the ${step}`);
          const leaving = await page.evaluate(() =>
            globalThis.sessionStorage.getItem("qa-leaving"),
          );
          assert.deepEqual(JSON.parse(leaving), ["", ""], `${name} at the ${step}`);
          await assertNoToken();
        }
      }
    },
    { seed: (fake) => fake.state.items.set(rewenaVariants[0].id, 1) },
  ));

test("checkout opens after about 3 seconds when Shopify never answers", () =>
  shop(
    viewports[0],
    async (page, origin) => {
      let started;
      let opened;
      let asked = 0;
      page.on("request", (request) => {
        if (new URL(request.url()).pathname === "/checkout") opened ??= Date.now();
      });
      // The bakery list is slow and the change never answers: one limit must cover both.
      await page.route(graphqlPath, async (route) => {
        started ??= Date.now();
        if (++asked > 1) return;
        await new Promise((resolve) => setTimeout(resolve, 1500));
        await route.fallback();
      });
      await openCart(page, origin);
      await checkout(page).click();
      await page.waitForURL("**/checkout", { timeout: 8000 });
      const waited = opened - started;
      assert.equal(asked, 2);
      assert.ok(waited >= 2700 && waited < 4000, `checkout opened after ${waited} ms`);
    },
    { seed: (fake) => fake.state.items.set(rewenaVariants[0].id, 1) },
  ));

test("a bakery with no Shopify location warns once, sends no bakery, then opens checkout", () =>
  shop(
    viewports[1],
    async (page, origin, fake) => {
      await openCart(page, origin, "Belmont");
      await checkout(page).click();
      await waitForMessage(
        page,
        "Checkout may still show New Lynn. Please choose Belmont there before you pay." + again,
      );
      await assertButtonReady(page);
      await checkout(page).click();
      await page.waitForURL("**/checkout");
      assert.equal(mutations(fake).length, 2);
      assert.deepEqual(sentDelivery(mutations(fake)[0]), {
        deliveryMethod: ["PICK_UP"],
        pickupHandle: [],
      });
    },
    // Shopify still holds New Lynn, so checkout would open on the wrong bakery.
    { seed: stuck(newLynnPickup) },
  ));

test("pressing Checkout twice quickly sends one preference change", () =>
  shop(
    viewports[0],
    async (page, origin, fake) => {
      // Checkout is slow to load, so the cart page stays alive long enough for a second attempt.
      await page.route("**/checkout", async (route) => {
        await new Promise((resolve) => setTimeout(resolve, 2000));
        await route.fallback();
      });
      await openCart(page, origin);
      await checkout(page).dblclick();
      await page.waitForURL("**/checkout");
      assert.equal(mutations(fake).length, 1);
    },
    { delay: 300, seed: (fake) => fake.state.items.set(rewenaVariants[0].id, 1) },
  ));
