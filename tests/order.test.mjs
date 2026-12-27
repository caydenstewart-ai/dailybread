import assert from "node:assert/strict";
import { test } from "node:test";
import { productsById } from "../dist/data/catalogue.js";
import { delivery } from "../dist/data/business.js";
import { variantFor } from "../dist/cart/cart-model.js";
import { deliveryThresholdTotal, orderSummary } from "../dist/cart/order.js";

// Lines in the shape cartLines() returns, priced from the current catalogue.
const line = (id, slot, quantity) => ({
  product: productsById[id],
  variant: slot,
  quantity,
  ...variantFor(productsById[id], slot),
});
const rewena = (quantity) => line(3, 0, quantity);
const giftCard = (slot) => line(39, slot, 1);
const neighbouring = "1011";

test("local delivery applies the inclusive minimum and strict free threshold from settings", () => {
  const below = orderSummary([line(3, 0, 1)], { method: "local", postcode: neighbouring });
  assert.equal(below.deliveryProblem, "below_minimum");
  assert.equal(below.deliveryFee, 0);
  assert.equal(below.total, 13);

  const potatoBuns = line(30, 0, 6);
  const atMinimum = orderSummary([rewena(1), potatoBuns], {
    method: "local",
    postcode: neighbouring,
  });
  assert.deepEqual([atMinimum.itemsTotal, atMinimum.deliveryProblem], [delivery.minimum, ""]);

  const paid = orderSummary([rewena(2)], { method: "local", postcode: neighbouring });
  assert.deepEqual([paid.deliveryProblem, paid.deliveryFee, paid.total], ["", 7, 33]);

  const free = orderSummary([rewena(10)], { method: "local", postcode: neighbouring });
  assert.deepEqual([free.deliveryFee, free.total], [0, 130]);

  const outside = orderSummary([rewena(10)], { method: "local", postcode: "9016" });
  assert.equal(outside.deliveryProblem, "out_of_area");
  assert.equal(outside.deliveryPriced, false);
});

test("pickup, shipping and digital orders never carry a local delivery fee or problem", () => {
  for (const method of ["pickup", "shipping", "digital"]) {
    const order = orderSummary([rewena(1)], { method, postcode: neighbouring });
    assert.deepEqual([order.deliveryProblem, order.deliveryFee, order.total], ["", 0, 13], method);
  }
});

test("gift cards count towards delivery thresholds only while the unconfirmed policy says so", () => {
  const mixed = [rewena(1), giftCard(1)];
  assert.equal(delivery.giftCardsCountTowardsThresholds, true, "current behaviour is preserved");
  const current = orderSummary(mixed, { method: "local", postcode: neighbouring });
  assert.deepEqual([current.thresholdTotal, current.deliveryProblem], [28, ""]);
  assert.deepEqual([current.hasDigital, current.hasPhysical], [true, true]);

  delivery.giftCardsCountTowardsThresholds = false;
  try {
    assert.equal(deliveryThresholdTotal(mixed), 13);
    const physicalOnly = orderSummary(mixed, { method: "local", postcode: neighbouring });
    assert.equal(physicalOnly.deliveryProblem, "below_minimum");
    assert.equal(physicalOnly.itemsTotal, 28, "gift cards are still charged");
  } finally {
    delivery.giftCardsCountTowardsThresholds = true;
  }
});

test("pickup-only products are flagged from structured lines", () => {
  assert.equal(orderSummary([line(46, 0, 1)], { method: "pickup" }).pickupOnly, true);
  assert.equal(orderSummary([rewena(1)], { method: "pickup" }).pickupOnly, false);
});
