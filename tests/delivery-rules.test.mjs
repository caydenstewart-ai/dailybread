import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { bakeryCalendar as calendar } from "../dist/dates/bakery-calendar.js";
import { delivery } from "../dist/data/business.js";
import {
  deliveryDates,
  deliveryQuote,
  feeFor,
  findZone,
  localDeliveryProblem,
} from "../dist/cart/delivery.js";

const [neighbouring, central, west] = delivery.zones;
const at = (instant) => calendar.aucklandNow(new Date(instant));

test("every postcode belongs to exactly one four-digit delivery zone", () => {
  const all = delivery.zones.flatMap((zone) => zone.postcodes.split(" "));
  assert.ok(all.every((postcode) => /^\d{4}$/.test(postcode)));
  assert.equal(new Set(all).size, all.length);
  assert.ok(delivery.zones.every((zone) => zone.fee > 0));
});

test("postcodes resolve to their zone and nothing else matches", () => {
  assert.equal(findZone("1011"), neighbouring);
  assert.equal(findZone("1010"), central);
  assert.equal(findZone("0814"), west);
  for (const value of ["", " 1011", "1011 ", "101", "10110", "0000", "abcd", "1011 1021"]) {
    assert.equal(findZone(value), undefined, JSON.stringify(value));
  }
});

test("delivery is free only when the order is over the threshold", () => {
  assert.equal(feeFor(central, delivery.freeAbove), central.fee);
  assert.equal(feeFor(central, delivery.freeAbove + 0.01), 0);
  assert.equal(feeFor(neighbouring, delivery.freeAbove - 1), neighbouring.fee);
});

test("the minimum is inclusive and the same rule drives cart, quote and review", () => {
  assert.equal(localDeliveryProblem(central, delivery.minimum - 0.01), "below_minimum");
  assert.equal(localDeliveryProblem(central, delivery.minimum), "");
  assert.equal(localDeliveryProblem(undefined, 500), "out_of_area");
  assert.equal(localDeliveryProblem(undefined, 0), "out_of_area");
  assert.match(deliveryQuote(central, delivery.minimum - 0.01), /\$25 minimum/);
  assert.doesNotMatch(deliveryQuote(central, delivery.minimum), /minimum/);
  assert.match(deliveryQuote(undefined, 100), /outside our local delivery area/);
  assert.match(deliveryQuote(central, 200), /^Central delivery · Free$/);
  assert.match(deliveryQuote(west, 30), /^West delivery · \$17/);
});

test("the Delivery page wording matches the delivery rules it describes", () => {
  // The prose says "before 12pm, three days in advance". Update it with any rule change.
  assert.equal(delivery.cutoff, "12:00");
  assert.equal(delivery.leadDays, 3);
  const page = readFileSync("templates/views/delivery.html", "utf8");
  assert.match(page, /before 12pm, three days in advance/);
  assert.match(page, /\{\{delivery\.nationwideRates\.northIsland\}\}/);
});

test("the delivery cutoff moves the first date at Auckland noon during NZDT and NZST", () => {
  for (const [beforeNoon, atNoon, today] of [
    ["2026-12-12T22:59:59Z", "2026-12-12T23:00:00Z", "2026-12-13"],
    ["2026-07-06T23:59:59Z", "2026-07-07T00:00:00Z", "2026-07-07"],
  ]) {
    assert.equal(deliveryDates(at(beforeNoon))[0], calendar.addDays(today, 3));
    assert.equal(deliveryDates(at(atNoon))[0], calendar.addDays(today, 4));
  }
});

test("the cutoff stays at Auckland noon across both daylight-saving changes", () => {
  // NZ daylight time starts 27 Sep 2026 and ends 4 Apr 2027.
  for (const [beforeNoon, atNoon, today] of [
    ["2026-09-26T22:59:59Z", "2026-09-26T23:00:00Z", "2026-09-27"],
    ["2027-04-03T23:59:59Z", "2027-04-04T00:00:00Z", "2027-04-04"],
  ]) {
    assert.equal(deliveryDates(at(beforeNoon))[0], calendar.addDays(today, 3), beforeNoon);
    assert.equal(deliveryDates(at(atNoon))[0], calendar.addDays(today, 4), atNoon);
  }
});

test("Auckland midnight does not move the first delivery date", () => {
  const lateEvening = deliveryDates(at("2026-12-13T10:59:59Z")); // 23:59 on 13 Dec NZDT
  const justAfter = deliveryDates(at("2026-12-13T11:00:00Z")); // 00:00 on 14 Dec NZDT
  // After noon the lead is four days; after midnight it is three days from the next date.
  assert.equal(lateEvening[0], "2026-12-17");
  assert.equal(justAfter[0], "2026-12-17");
});

test("the booking window never exceeds its length and never offers a closure day", () => {
  const dates = deliveryDates({ date: "2026-12-10", time: "09:00" });
  assert.ok(dates.length <= delivery.bookingDays);
  assert.ok(dates.every((date) => !delivery.closedMonthDays.includes(date.slice(5))));
  assert.deepEqual(dates, [...dates].sort());
});
