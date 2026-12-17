import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { beforeEach, test } from "node:test";
import { products, productsById } from "../dist/catalogue.js";
import {
  addLine,
  addQuantityIssue,
  adjustQuantity,
  cartLines,
  changeVariant,
  loadCart,
  maxLineQuantity,
  removeLine,
  totalFor,
} from "../dist/shop/cart-model.js";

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
    const labels = product.options ? product.options.map((option) => option[0]) : [""];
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
  assert.equal(loadCart(storageWith({ [legacy]: saved })), true);
  assert.deepEqual(
    cartLines().map(({ key }) => key),
    [card + "_0"],
  );
  assert.equal(loadCart(storageWith({ [v2]: saved })), false);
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
    false,
  );
});

test("invalid quantities are dropped and large ones are capped", () => {
  const [a, b, c, d, e] = products.filter((product) => !product.options).map(({ id }) => id);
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
