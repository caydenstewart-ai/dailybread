import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { beforeEach, test } from "node:test";
import { listedVariants, products, productsById, variantsOf } from "../dist/data/catalogue.js";
import {
  addLine,
  addQuantityIssue,
  adjustQuantity,
  cartLines,
  changeVariant,
  lineIssue,
  lineKey,
  loadCart,
  parseLineKey,
  saveCart,
  maxLineQuantity,
  removeLine,
  totalFor,
} from "../dist/cart/cart-model.js";

const v2 = "dailybread-demo-cart-v2";
const legacy = "dailybread-demo-cart";
const storageWith = (values) => ({ getItem: (key) => values[key] ?? null });
const loaded = (values) => {
  loadCart(storageWith(values));
  return Object.fromEntries(cartLines().map(({ key, quantity }) => [key, quantity]));
};
const named = (name) => products.find((product) => product.name === name);
beforeEach(() => loadCart(storageWith({})));

test("every pinned variant slot still means what it meant when carts were saved", () => {
  // Saved carts store `<productId>_<slot>`. Moving, inserting before or removing an option
  // would silently change what a returning customer's cart contains. To change variants safely,
  // follow VARIANT-MIGRATION.md. Appending an option or adding a product is allowed.
  const pinned = JSON.parse(readFileSync("tests/fixtures/variant-slots.json", "utf8"));
  for (const [id, { name, slots }] of Object.entries(pinned)) {
    const product = productsById[id];
    assert.equal(product?.name, name, "product " + id + " must keep its ID");
    const labels = variantsOf(product).map((variant) => variant.label);
    assert.deepEqual(labels.slice(0, slots.length), slots, name + " changed an existing slot");
  }
});

test("a saved slot resolves to the pinned label, not whatever sits at that position now", () => {
  const rewena = named("Rēwena sourdough");
  const lines = loaded({ [v2]: JSON.stringify({ [rewena.id + "_2"]: 3 }) });
  assert.deepEqual(lines, { [rewena.id + "_2"]: 3 });
  const [line] = cartLines();
  assert.equal(line.label, "Toast slice");
  assert.equal(line.price, 13);
});

test("saved carts in the current and original formats load, and the current one wins", () => {
  const cheese = named("Cheese bun").id;
  assert.deepEqual(loaded({ [legacy]: JSON.stringify({ [cheese + "_0"]: 2 }) }), {
    [cheese + "_0"]: 2,
  });
  const both = { [legacy]: JSON.stringify({ [cheese + "_0"]: 2 }), [v2]: JSON.stringify({}) };
  assert.deepEqual(loaded(both), {});
});

test("the retired original gift card slot is dropped and reported, but only from the original format", () => {
  const card = named("Daily Bread Gift Card").id;
  const saved = JSON.stringify({ [card + "_3"]: 1, [card + "_0"]: 1 });
  assert.equal(loadCart(storageWith({ [legacy]: saved })).retiredGiftCard, true);
  assert.deepEqual(
    cartLines().map(({ key }) => key),
    [card + "_0"],
  );
  assert.equal(loadCart(storageWith({ [v2]: saved })).retiredGiftCard, false);
  assert.equal(cartLines().length, 2);
});

test("malformed or hostile stored data is ignored without throwing", () => {
  const cheese = named("Cheese bun").id;
  for (const stored of ["{", "null", "[]", "7", '"text"', "true", ""]) {
    assert.deepEqual(loaded({ [v2]: stored }), {}, stored);
  }
  const hostile = {
    __proto__: 1,
    constructor_0: 1,
    "-1_0": 1,
    "1.5_0": 1,
    [cheese + "_00x"]: 1,
    [cheese + "_0 "]: 1,
    ["999999_0"]: 1,
    [cheese + "_7"]: 1,
    [cheese + "_0"]: 4,
  };
  assert.deepEqual(loaded({ [v2]: JSON.stringify(hostile) }), { [cheese + "_0"]: 4 });
  assert.deepEqual(
    loadCart({
      getItem: () => {
        throw new Error("storage unavailable");
      },
    }),
    { retiredGiftCard: false, removed: 0 },
  );
});

test("invalid quantities are dropped and large ones are capped", () => {
  // Only products that can be ordered on any date: not seasonal, sold out or unpriced.
  const [a, b, c, d, e] = products
    .filter((product) => !product.options && !product.availableUntil && !product.status)
    .map(({ id }) => id);
  const saved = {
    [a + "_0"]: 0,
    [b + "_0"]: -2,
    [c + "_0"]: 1.5,
    [d + "_0"]: "3",
    [e + "_0"]: 500,
  };
  assert.deepEqual(loaded({ [v2]: JSON.stringify(saved) }), { [e + "_0"]: maxLineQuantity });
});

test("sold-out and unpriced products and slots on option-less products are dropped", () => {
  const unavailable = products.filter((p) => ["sold-out", "price-pending"].includes(p.status));
  assert.ok(unavailable.length > 0);
  const single = products.find((product) => !product.options && !unavailable.includes(product));
  const saved = Object.fromEntries(unavailable.map(({ id }) => [id + "_0", 1]));
  saved[single.id + "_1"] = 1;
  assert.deepEqual(loaded({ [v2]: JSON.stringify(saved) }), {});
});

test("quantity edits enforce the per-line limit and variant changes merge lines", () => {
  const rewena = named("Rēwena sourdough").id;
  addLine(rewena, 0, 90);
  addLine(rewena, 1, 10);
  assert.match(addQuantityIssue(rewena, 0, 10), /up to 99/);
  assert.equal(addQuantityIssue(rewena, 0, 9), "");
  assert.match(changeVariant(rewena + "_1", rewena, 0), /up to 99/);
  assert.match(adjustQuantity(rewena + "_0", 10), /up to 99/);
  assert.equal(adjustQuantity(rewena + "_0", -89), "");
  assert.match(adjustQuantity(rewena + "_0", -1), /whole quantity of 1 or more/);
  assert.equal(changeVariant(rewena + "_1", rewena, 0), "");
  assert.deepEqual(
    cartLines().map(({ key, quantity }) => [key, quantity]),
    [[rewena + "_0", 11]],
  );
});

test("totals use the price of the chosen variant and removal updates them", () => {
  const card = named("Daily Bread Gift Card").id;
  addLine(card, 0, 2);
  addLine(card, 1, 1);
  assert.equal(totalFor(), 2 * 10 + 15);
  removeLine(card + "_0");
  assert.equal(totalFor(), 15);
  removeLine(card + "_1");
  assert.equal(totalFor(), 0);
});

const rewena = () => named("Rēwena sourdough");
const quantities = () => cartLines().reduce((sum, line) => sum + line.quantity, 0);
const withCatalogueChange = (change, run) => {
  const restore = change();
  try {
    run();
  } finally {
    restore();
  }
};

test("leading-zero keys cannot restore 198 of one variant: one identity, one capped line", () => {
  const id = rewena().id;
  const saved = { [id + "_0"]: 99, [id + "_00"]: 99, ["0" + id + "_0"]: 99, [id + "_+0"]: 99 };
  const report = loadCart(storageWith({ [v2]: JSON.stringify(saved) }));
  assert.deepEqual(
    cartLines().map(({ key, quantity }) => [key, quantity]),
    [[id + "_0", 99]],
  );
  assert.equal(quantities(), 99);
  assert.equal(report.removed, 3);
  assert.equal(parseLineKey(id + "_00"), null);
  assert.equal(parseLineKey("0" + id + "_0"), null);
  assert.deepEqual(parseLineKey(id + "_2"), { productId: id, slot: 2 });
  assert.equal(lineKey(id, 2), id + "_2");
  for (const bad of [
    [-1, 0],
    [1.5, 0],
    ["3", 0],
    [3, NaN],
    [3, -1],
    [Infinity, 0],
  ])
    assert.equal(lineKey(...bad), "", String(bad));
});

test("adds go through the model's identity and limits, whatever the caller passes", () => {
  const id = rewena().id;
  assert.equal(addLine(id, 0, 99), "");
  assert.match(addLine(id, 0, 1), /up to 99/);
  assert.equal(quantities(), 99);
  for (const quantity of [0, -1, 1.5, 1e9, Infinity, NaN, "2"])
    assert.notEqual(addLine(id, 1, quantity), "", String(quantity));
  for (const [productId, slot] of [
    [9999, 0],
    [-1, 0],
    ["3", 0],
    [id, 7],
    [id, 1.5],
    [id, -1],
  ])
    assert.notEqual(addLine(productId, slot, 1), "", productId + "_" + slot);
  const soldOut = products.find((product) => product.status === "sold-out");
  assert.notEqual(addLine(soldOut.id, 0, 1), "");
  assert.deepEqual(
    cartLines().map(({ key }) => key),
    [id + "_0"],
  );
});

test("variant changes and quantity edits cannot exceed the cap or reach unknown lines", () => {
  const id = rewena().id;
  addLine(id, 0, 60);
  addLine(id, 1, 60);
  assert.match(changeVariant(id + "_0", id, 1), /up to 99/);
  assert.match(changeVariant(id + "_0", id, 9), /unavailable/);
  assert.notEqual(changeVariant(id + "_0", named("Cheese bun").id, 0), "");
  assert.notEqual(changeVariant(id + "_5", id, 1), "");
  assert.notEqual(adjustQuantity(id + "_00", 1), "");
  assert.deepEqual(
    cartLines().map(({ key, quantity }) => [key, quantity]),
    [
      [id + "_0", 60],
      [id + "_1", 60],
    ],
  );
  assert.equal(quantities(), 120);
});

test("deleted products and retired variants are removed and reported, never replaced", () => {
  const product = rewena();
  const saved = JSON.stringify({ "999_0": 2, [product.id + "_2"]: 3, [product.id + "_0"]: 1 });
  withCatalogueChange(
    () => {
      product.options[2].retired = true;
      return () => delete product.options[2].retired;
    },
    () => {
      const report = loadCart(storageWith({ [v2]: saved }));
      assert.equal(report.removed, 2);
      assert.deepEqual(
        cartLines().map(({ key }) => key),
        [product.id + "_0"],
      );
      assert.equal(lineIssue(product.id, 2), "retired_variant");
      assert.notEqual(addLine(product.id, 2, 1), "");
      assert.notEqual(changeVariant(product.id + "_0", product.id, 2), "");
      assert.deepEqual(
        listedVariants(product).map(({ slot }) => slot),
        [0, 1],
      );
    },
  );
});

test("prices come from the current catalogue, not saved data, and add up in exact cents", () => {
  const product = rewena();
  const saved = { [product.id + "_0"]: 2, [product.id + "_1"]: { quantity: 1, price: 0 } };
  loaded({ [v2]: JSON.stringify(saved) });
  assert.equal(cartLines().length, 1);
  withCatalogueChange(
    () => {
      const before = product.options[0].price;
      product.options[0].price = 14.5;
      return () => (product.options[0].price = before);
    },
    () => assert.equal(totalFor(), 29),
  );
  const pricey = products.find((item) => item.price === 25.99);
  assert.equal(totalFor([{ price: pricey.price, quantity: 3 }]), 77.97);
  assert.equal(
    totalFor([
      { price: 0.1, quantity: 1 },
      { price: 0.2, quantity: 1 },
    ]),
    0.3,
  );
});

test("blocked or full storage keeps the in-memory cart, and another tab's corrupt write is ignored", () => {
  const id = rewena().id;
  const original = Object.getOwnPropertyDescriptor(globalThis, "localStorage");
  Object.defineProperty(globalThis, "localStorage", {
    configurable: true,
    value: {
      setItem() {
        throw new Error("QuotaExceededError");
      },
    },
  });
  try {
    addLine(id, 0, 2);
    assert.equal(saveCart(), false);
    assert.equal(quantities(), 2);
  } finally {
    if (original) Object.defineProperty(globalThis, "localStorage", original);
    else delete globalThis.localStorage;
  }
  loadCart(storageWith({ [v2]: "{not json" }));
  assert.equal(quantities(), 2);
  loadCart(storageWith({ [v2]: JSON.stringify({ [id + "_1"]: 4 }) }));
  assert.deepEqual(
    cartLines().map(({ key, quantity }) => [key, quantity]),
    [[id + "_1", 4]],
  );
});

test("every variant has a unique permanent id and slot, pinned so identities cannot be reassigned", () => {
  const pinned = JSON.parse(readFileSync("tests/fixtures/variant-slots.json", "utf8"));
  for (const product of products) {
    const variants = variantsOf(product);
    const ids = variants.map(({ id }) => id);
    const slots = variants.map(({ slot }) => slot);
    assert.ok(
      ids.every((id) => /^v[1-9]\d*$/.test(id)),
      product.name + " has a missing or malformed variant id",
    );
    assert.ok(
      slots.every((slot) => Number.isInteger(slot) && slot >= 0),
      product.name + " slot",
    );
    assert.equal(new Set(ids).size, ids.length, product.name + " repeats a variant id");
    assert.equal(new Set(slots).size, slots.length, product.name + " repeats a slot");
    const saved = pinned[product.id];
    if (!saved) continue;
    saved.ids.forEach((id, slot) => {
      const variant = variants.find((item) => item.slot === slot);
      assert.equal(variant?.id, id, product.name + " reassigned slot " + slot);
      assert.equal(variant.label, saved.slots[slot], product.name + " relabelled " + id);
    });
  }
});

test("the Shopify mapping boundary lists every variant once and holds no invented IDs", () => {
  const { variants } = JSON.parse(readFileSync("integration/shopify-variant-map.json", "utf8"));
  const expected = products.flatMap((product) =>
    variantsOf(product).map(({ id }) => product.id + ":" + id),
  );
  assert.deepEqual(Object.keys(variants).sort(), expected.sort());
  for (const [key, gid] of Object.entries(variants))
    assert.ok(gid === null || /^gid:\/\/shopify\/ProductVariant\/\d+$/.test(gid), key);
});
