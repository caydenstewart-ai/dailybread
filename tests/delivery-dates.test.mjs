import assert from "node:assert/strict";
import { test } from "node:test";
import { bakeryCalendar } from "../dist/dates/bakery-calendar.js";
import { schedule } from "../dist/dates/bakery-schedule.js";
import { delivery, holidayDelivery } from "../dist/data/business.js";
import { deliveryDates } from "../dist/cart/delivery.js";

test("the 2026–27 closure notice is derived from the delivery closure days", () => {
  assert.deepEqual(holidayDelivery.localClosures, [
    "2026-12-25",
    "2026-12-26",
    "2027-01-01",
    "2027-01-02",
  ]);
});

test("delivery and dispatch dates skip exactly the closure days in the booking window", () => {
  assert.deepEqual(delivery.closedMonthDays, ["12-25", "12-26", "01-01", "01-02"]);
  const dates = deliveryDates({ date: "2026-12-17", time: "09:00" });
  const window = Array.from({ length: 28 }, (_, day) => bakeryCalendar.addDays("2026-12-20", day));
  assert.deepEqual(
    window.filter((date) => !dates.includes(date)),
    holidayDelivery.localClosures,
  );
  assert.equal(dates.length, 24);
});

test("the advertised Christmas Eve delivery deadline matches the date picker", () => {
  // The Delivery page words this deadline from the pickup schedule, so catch any drift.
  const [date, time] = schedule.retailPickup.deadlines[holidayDelivery.christmasEve].split("T");
  assert.equal(time, delivery.cutoff);
  assert.ok(deliveryDates({ date, time: "11:59" }).includes(holidayDelivery.christmasEve));
  assert.ok(!deliveryDates({ date, time }).includes(holidayDelivery.christmasEve));
});
