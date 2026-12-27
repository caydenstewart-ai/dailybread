import assert from "node:assert/strict";
import { beforeEach, test } from "node:test";
import { products, productsById } from "../dist/data/catalogue.js";
import { delivery } from "../dist/data/business.js";
import { composeNote, customerNote, fulfilmentSummary } from "../dist/checkout/shopify.js";
import { deliveryEligibility } from "../dist/cart/delivery.js";
import {
  addLine,
  adjustQuantity,
  cartLines,
  cartToken,
  changeVariant,
  lineIssue,
  loadShopifyCart,
  removeLine,
  saveCheckoutDetails,
  takeNotice,
  totalFor,
  useShopify,
} from "../dist/cart/cart-model.js";
import {
  applyShopifyData,
  buildMapping,
  checkoutAttributes,
  createCartClient,
  deliveryPreference,
  deliveryPreferenceRequest,
  deliveryWarning,
  errorMessage,
  setCheckoutDelivery,
} from "../dist/checkout/shopify.js";
import {
  createFakeShopify,
  pickupLocations,
  rewenaVariants,
  shopifyConfig,
} from "./helpers/fake-shopify.mjs";

const [whole, sandwich, toast] = rewenaVariants.map((variant) => variant.id);
const pristine = structuredClone(products);

let fake;
let mapping;
function connect(variants = rewenaVariants) {
  // Restore the catalogue before each overlay so tests do not leak into each other.
  products.forEach((product, index) => Object.assign(product, structuredClone(pristine[index])));
  for (const product of products) {
    for (const key of Object.keys(product))
      if (!(key in pristine[products.indexOf(product)])) delete product[key];
  }
  fake = createFakeShopify(variants);
  mapping = buildMapping(shopifyConfig(variants), products);
  applyShopifyData(products, mapping);
  useShopify(createCartClient({ fetch: fake.fetch }), mapping);
  return loadShopifyCart();
}
beforeEach(() => connect());

const quantities = () =>
  Object.fromEntries(cartLines().map(({ key, quantity }) => [key, quantity]));

test("every Rēwena slicing variant maps to its own Shopify variant by SKU", () => {
  assert.deepEqual(mapping.problems, []);
  for (const [slot, id] of [whole, sandwich, toast].entries()) {
    assert.equal(mapping.bySlot.get("3_" + slot).variantId, id);
    assert.equal(mapping.byVariantId.get(id).slot, slot);
  }
});

test("mapping fails closed instead of guessing", () => {
  const cases = {
    "a changed title": (v) => (v[1].title = "Thin slice"),
    "a missing SKU": (v) => (v[1].sku = ""),
    "an unknown slot": (v) => (v[1].sku = "DB-3-9"),
    "a bad price": (v) => (v[1].price = 12.5),
    "a duplicated SKU": (v) => Object.assign(v[2], { sku: "DB-3-1", title: "Sandwich slice" }),
  };
  for (const [name, change] of Object.entries(cases)) {
    const variants = structuredClone(rewenaVariants);
    change(variants);
    connect(variants);
    assert.ok(mapping.problems.length, name);
    // The sandwich slice (slot 1) is never available when its mapping is in doubt.
    assert.equal(lineIssue(3, 1), "unavailable", name);
    // No variant may be sold under another variant's Shopify id.
    assert.ok(
      ![...mapping.byVariantId.values()].some((e) => e.slot === 1 && e.variantId !== sandwich),
      name,
    );
  }
});

test("Shopify prices and availability override the catalogue", () => {
  const variants = structuredClone(rewenaVariants);
  variants[0].price = 1450;
  variants[2].available = false;
  connect(variants);
  assert.equal(productsById[3].options[0].price, 14.5);
  assert.equal(lineIssue(3, 0), "");
  assert.equal(lineIssue(3, 2), "unavailable");
  assert.equal(productsById[3].price, 13);
  for (const variant of variants) variant.available = false;
  connect(variants);
  assert.equal(productsById[3].status, "sold-out");
});

test("products that are not live yet cannot be ordered", () => {
  assert.equal(lineIssue(1, 0), "unavailable");
  assert.equal(productsById[1].status, "price-pending");
});

test("adds each variant, changes quantity and totals from Shopify prices", async () => {
  assert.equal(await addLine(3, 0, 1), "");
  assert.equal(await addLine(3, 1, 2), "");
  assert.equal(await addLine(3, 2, 1), "");
  assert.deepEqual(quantities(), { "3_0": 1, "3_1": 2, "3_2": 1 });
  assert.equal(totalFor(), 52);
  assert.equal(await adjustQuantity("3_1", -1), "");
  assert.equal(await adjustQuantity("3_0", 1), "");
  assert.deepEqual(quantities(), { "3_0": 2, "3_1": 1, "3_2": 1 });
  assert.equal(totalFor(), 52);
  assert.equal(fake.state.items.get(whole), 2);
});

test("a price changed in Shopify is what the cart shows", async () => {
  await addLine(3, 0, 1);
  fake.store.get(whole).price = 1500;
  await adjustQuantity("3_0", 1);
  assert.equal(totalFor(), 30);
  assert.equal(cartLines()[0].price, 15);
});

test("changing the variant moves the quantity and merges with an existing line", async () => {
  await addLine(3, 0, 2);
  assert.equal(await changeVariant("3_0", 3, 1), "");
  assert.deepEqual(quantities(), { "3_1": 2 });
  await addLine(3, 0, 1);
  assert.equal(await changeVariant("3_0", 3, 1), "");
  assert.deepEqual(quantities(), { "3_1": 3 });
  assert.equal(fake.state.items.has(whole), false);
});

test("a variant change that Shopify refuses leaves the cart as Shopify holds it", async () => {
  fake.store.get(toast).available = false;
  await addLine(3, 0, 1);
  // The page had stale data and still offered the sold-out option.
  productsById[3].options[2].unavailable = false;
  const issue = await changeVariant("3_0", 3, 2);
  assert.match(issue, /sold out/);
  assert.deepEqual(quantities(), { "3_0": 1 });
});

test("a variant change that would split the order for lack of stock is refused", async () => {
  // Toast slice has only 2 in stock.
  await addLine(3, 0, 3);
  assert.match(await changeVariant("3_0", 3, 2), /Only 2 of that option are available/);
  assert.deepEqual(quantities(), { "3_0": 3 });
  assert.equal(fake.state.items.has(toast), false);
});

test("a failed variant change never leaves the cart without the item", async () => {
  await addLine(3, 0, 1);
  // The old line cannot be removed: both lines stay and the customer is told.
  const change = fake.handle;
  let removals = 0;
  fake.handle = (method, path, body) =>
    path === "/cart/change.js" && ++removals
      ? { status: 500, body: {} }
      : change(method, path, body);
  const client = createCartClient({
    fetch: async (url, init) => {
      const r = fake.handle(
        init?.method ?? "GET",
        new URL(url, "https://x").pathname,
        init?.body && JSON.parse(init.body),
      );
      return { ok: r.status < 400, status: r.status, json: async () => r.body };
    },
  });
  useShopify(client, mapping);
  assert.match(await changeVariant("3_0", 3, 1), /Something went wrong/);
  assert.deepEqual(quantities(), { "3_0": 1, "3_1": 1 });
});

test("removing lines updates Shopify", async () => {
  await addLine(3, 0, 1);
  await addLine(3, 1, 1);
  assert.equal(await removeLine("3_0"), "");
  assert.deepEqual(quantities(), { "3_1": 1 });
  assert.equal(fake.state.items.size, 1);
});

test("a stock limit is reported, never hidden", async () => {
  // Toast slice has 2 in stock. Shopify adds the maximum instead of failing.
  assert.equal(await addLine(3, 2, 5), "");
  assert.equal(quantities()["3_2"], 2);
  assert.match(takeNotice(), /Only 2 of this option are available/);
  assert.equal(takeNotice(), "");
  assert.match(await addLine(3, 2, 1), /No more of this option|Only 2/);
  assert.equal(quantities()["3_2"], 2);
  fake.state.changeOverstock = "cap";
  assert.match(await adjustQuantity("3_2", 1), /Only 2 of this option are available/);
  fake.state.changeOverstock = "error";
  assert.match(await adjustQuantity("3_2", 1), /only add 2/);
  assert.equal(quantities()["3_2"], 2);
});

test("the cart persists in Shopify and is restored on load", async () => {
  await addLine(3, 0, 1);
  // Another tab changes the cart. A fresh page load reads it back.
  fake.state.items.set(sandwich, 3);
  const report = await loadShopifyCart();
  assert.deepEqual(report, { retiredGiftCard: false, removed: 0, error: "" });
  assert.deepEqual(quantities(), { "3_0": 1, "3_1": 3 });
});

test("lines this storefront cannot sell are removed with a count", async () => {
  fake.store.set(99, {
    id: 99,
    sku: "OTHER",
    title: "Mystery",
    price: 100,
    available: true,
    stock: 5,
  });
  fake.state.items.set(99, 1);
  fake.state.items.set(whole, 1);
  const report = await loadShopifyCart();
  assert.equal(report.removed, 1);
  assert.equal(fake.state.items.has(99), false);
  assert.deepEqual(quantities(), { "3_0": 1 });
});

test("failures resync the cart and give a plain message", async () => {
  await addLine(3, 0, 1);
  fake.state.fail = "network";
  assert.match(await addLine(3, 1, 1), /couldn’t reach the shop/);
  fake.state.fail = 429;
  assert.match(await adjustQuantity("3_0", 1), /Too many requests/);
  fake.state.fail = 500;
  assert.match(await removeLine("3_0"), /Something went wrong/);
  // Nothing above changed Shopify, and the page agrees with it.
  assert.deepEqual(quantities(), { "3_0": 1 });
});

test("quick clicks are all counted", async () => {
  await addLine(3, 0, 1);
  const results = await Promise.all([
    adjustQuantity("3_0", 1),
    adjustQuantity("3_0", 1),
    adjustQuantity("3_0", 1),
  ]);
  assert.deepEqual(results, ["", "", ""]);
  assert.equal(quantities()["3_0"], 4);
});

test("a request that never answers times out", async () => {
  const client = createCartClient({
    fetch: (_url, { signal }) =>
      new Promise((_, reject) =>
        signal.addEventListener("abort", () =>
          reject(Object.assign(new Error("aborted"), { name: "AbortError" })),
        ),
      ),
    timeoutMs: 10,
  });
  await assert.rejects(
    client.get(),
    (error) => error.kind === "timeout" && /too long/.test(errorMessage(error)),
  );
});

test("order details are written to the cart and stale ones are cleared", async () => {
  const pickup = checkoutAttributes({ method: "pickup", bakery: "New Lynn", date: "2026-12-19" });
  assert.deepEqual(pickup, {
    Fulfilment: "Pickup",
    "Pickup location": "New Lynn",
    "Requested date": "2026-12-19",
    "Delivery postcode": "",
  });
  assert.equal(await saveCheckoutDetails({ attributes: pickup, note: "Please slice thin" }), "");
  assert.equal(fake.state.attributes["Pickup location"], "New Lynn");
  assert.equal(fake.state.note, "Please slice thin");
  const local = checkoutAttributes({ method: "local", date: "2026-12-20", postcode: "0600" });
  await saveCheckoutDetails({ attributes: local, note: "" });
  assert.equal("Pickup location" in fake.state.attributes, false);
  assert.equal(fake.state.attributes["Delivery postcode"], "0600");
  assert.throws(() => checkoutAttributes({ method: "teleport" }));
});

test("restricted products stay unavailable even when listed as live", () => {
  // 46 is a seasonal pickup-only preorder and 39 is the gift card.
  const config = { ...shopifyConfig(), live: [3, 46, 39, 9999] };
  const mapping = buildMapping(config, products);
  assert.deepEqual([...mapping.live], [3]);
  assert.equal(
    mapping.problems.filter((problem) => /restricted or unknown/.test(problem)).length,
    3,
  );
  const catalogue = structuredClone(products);
  applyShopifyData(catalogue, mapping);
  for (const id of [46, 39]) {
    assert.equal(catalogue.find((product) => product.id === id).status, "price-pending");
  }
});

test("local delivery eligibility never quotes a fee", () => {
  const zone = delivery.zones[0];
  assert.match(deliveryEligibility(undefined, 50), /outside our local delivery area/);
  assert.match(deliveryEligibility(zone, delivery.minimum - 1), /minimum/);
  const ok = deliveryEligibility(zone, delivery.minimum);
  assert.match(ok, /is in our local delivery area/);
  assert.doesNotMatch(ok, /\$/);
});

test("the fulfilment request is repeated in the order note without touching the customer's text", () => {
  const summary = fulfilmentSummary({ method: "pickup", bakery: "New Lynn", date: "2026-12-30" });
  assert.equal(summary, "Pickup at New Lynn, requested date 2026-12-30");
  const note = composeNote("No seeds, thanks", summary);
  assert.match(
    note,
    /^No seeds, thanks\n\n— Daily Bread fulfilment request \(not confirmed by Shopify\) —\nPickup at New Lynn/,
  );
  assert.equal(customerNote(note), "No seeds, thanks");
  // Rebuilding never stacks blocks, and an empty note or a gift card gets no block text.
  assert.equal(composeNote(customerNote(note), summary), note);
  assert.equal(composeNote("", ""), "");
  assert.equal(fulfilmentSummary({ method: "digital" }), "");
  assert.match(
    fulfilmentSummary({ method: "local", postcode: "0600", date: "2026-12-30" }),
    /Local delivery to 0600, requested date 2026-12-30/,
  );
});

const pickUp = (...pickupHandle) => ({ deliveryMethod: ["PICK_UP"], pickupHandle });
const ship = { deliveryMethod: ["SHIPPING"], pickupHandle: [] };
const newLynn = "97202241645";
const ponsonby = "97576484973";

test("the delivery preference matches the method and the exact bakery name", () => {
  assert.deepEqual(deliveryPreference("pickup", "Ponsonby", pickupLocations), pickUp(ponsonby));
  assert.deepEqual(deliveryPreference("pickup", "New Lynn", pickupLocations), pickUp(newLynn));
  assert.deepEqual(deliveryPreference("local", undefined, pickupLocations), ship);
  assert.deepEqual(deliveryPreference("shipping", undefined, pickupLocations), ship);
  assert.equal(deliveryPreference("digital", undefined, pickupLocations), null);
  // No match, or only a near match, sends no bakery rather than the wrong one.
  for (const bakery of ["Belmont", "Lynn", "new lynn", ""])
    assert.deepEqual(deliveryPreference("pickup", bakery, pickupLocations), pickUp(), bakery);
});

test("the delivery preference request names the cart by its token", () => {
  const request = deliveryPreferenceRequest("abc?key=def", pickUp(newLynn));
  assert.match(request.query, /cartBuyerIdentityUpdate\(cartId: \$cartId/);
  assert.deepEqual(request.variables, {
    cartId: "gid://shopify/Cart/abc?key=def",
    buyerIdentity: { preferences: { delivery: pickUp(newLynn) } },
  });
});

test("a kept choice that differs from the request is described to the customer", () => {
  const warning = (wanted, kept, bakery = "Ponsonby") =>
    deliveryWarning({ wanted, kept, bakery, locations: pickupLocations });
  const again = " Press Checkout again to continue.";
  assert.equal(warning(pickUp(ponsonby), pickUp(ponsonby)), "");
  assert.equal(warning(ship, ship), "");
  assert.equal(
    warning(pickUp(ponsonby), pickUp(newLynn)),
    "Checkout may still show New Lynn. Please choose Ponsonby there before you pay." + again,
  );
  for (const kept of [pickUp("123"), pickUp()]) {
    assert.equal(
      warning(pickUp(ponsonby), kept),
      "Checkout may still show another bakery. Please choose Ponsonby there before you pay." +
        again,
    );
  }
  assert.equal(
    warning(pickUp(ponsonby), ship),
    "Checkout may still show Ship. Please choose Pickup and Ponsonby there before you pay." + again,
  );
  assert.equal(
    warning(ship, pickUp(newLynn)),
    "Checkout may still show pickup. Please choose Ship there before you pay." + again,
  );
  // A bakery that is not set up in Shopify cannot be selected, so the customer is always told.
  assert.equal(
    warning(pickUp(), pickUp(newLynn), "Belmont"),
    "Checkout may still show New Lynn. Please choose Belmont there before you pay." + again,
  );
  assert.equal(
    warning(pickUp(), ship, "Belmont"),
    "Checkout may still show Ship. Please choose Pickup and Belmont there before you pay." + again,
  );
  for (const kept of [undefined, null, {}, pickUp()])
    assert.equal(
      warning(pickUp(), kept, "Belmont"),
      "Checkout may still show another bakery. Please choose Belmont there before you pay." + again,
    );
  // A missing reply about a bakery that is set up is not a mismatch.
  for (const kept of [undefined, null, {}, { deliveryMethod: [], pickupHandle: [] }])
    assert.equal(warning(pickUp(ponsonby), kept), "");
});

test("sets the delivery preference for the Shopify cart", async () => {
  await addLine(3, 0, 1);
  assert.equal(cartToken(), "fake-cart-token?key=fake-key");
  const choice = { token: cartToken(), method: "pickup", bakery: "Ponsonby" };
  assert.equal(await setCheckoutDelivery(choice, { fetch: fake.fetch }), "");
  assert.deepEqual(fake.state.delivery, pickUp(ponsonby));
  fake.state.deliveryLocked = true;
  assert.match(
    await setCheckoutDelivery({ ...choice, bakery: "New Lynn" }, { fetch: fake.fetch }),
    /still show Ponsonby\. Please choose New Lynn/,
  );
});

test("a delivery preference that cannot be set is silent and never throws", async () => {
  const choice = { token: "abc?key=def", method: "pickup", bakery: "Ponsonby" };
  const locations = { data: { locations: { nodes: pickupLocations } } };
  const reply = (body, ok = true) => ({ ok, json: async () => body });
  const failures = {
    "a network error": async () => Promise.reject(new TypeError("Failed to fetch")),
    "bad JSON": async () => ({ ok: true, json: async () => JSON.parse("<html>") }),
    "an HTTP error": async () => reply(locations, false),
    "GraphQL errors": async () => reply({ ...locations, errors: [{ message: "No" }] }),
    "missing data": async () => reply({}),
    "no reply body": async () => reply(null),
  };
  for (const [name, fetch] of Object.entries(failures))
    assert.equal(await setCheckoutDelivery(choice, { fetch }), "", name);
  // The locations answer, then the change is refused or comes back incomplete.
  const userErrors = {
    cartBuyerIdentityUpdate: {
      cart: { buyerIdentity: { preferences: { delivery: ship } } },
      userErrors: [{ code: "INVALID" }],
    },
  };
  for (const data of [userErrors, { cartBuyerIdentityUpdate: { cart: null, userErrors: [] } }]) {
    const fetch = async (_url, { body }) =>
      reply(JSON.parse(body).variables ? { data } : locations);
    assert.equal(await setCheckoutDelivery(choice, { fetch }), "");
    // A bakery Shopify does not have is still reported when the change is refused or incomplete.
    if (data === userErrors)
      assert.match(
        await setCheckoutDelivery({ ...choice, bakery: "Belmont" }, { fetch }),
        /Please choose Belmont there/,
      );
  }
  // The list loaded and the bakery is not on it, so a failed change still says so.
  for (const [name, fetch] of Object.entries(failures)) {
    const second = async (url, options) =>
      JSON.parse(options.body).variables ? fetch(url, options) : reply(locations);
    assert.match(
      await setCheckoutDelivery({ ...choice, bakery: "Belmont" }, { fetch: second }),
      /Please choose Belmont there/,
      name,
    );
  }
  // One time limit covers the whole step, not each request.
  let calls = 0;
  const slow = (_url, { signal }) =>
    new Promise((resolve, reject) => {
      calls++;
      const timer = setTimeout(() => resolve(reply(locations)), 30);
      signal.addEventListener("abort", () => {
        clearTimeout(timer);
        reject(new Error("aborted"));
      });
    });
  assert.equal(await setCheckoutDelivery(choice, { fetch: slow, timeoutMs: 45 }), "");
  assert.equal(calls, 2);
});
