import { test } from "node:test";
import assert from "node:assert/strict";
import { bakeryCalendar as calendar, createBakeryCalendar } from "../dist/dates/bakery-calendar.js";

test("the Auckland noon cutoff is exact during both NZDT and NZST", () => {
  for (const [beforeUtc, noonUtc, firstPickup] of [
    ["2026-12-12T22:59:59Z", "2026-12-12T23:00:00Z", "2026-12-16"],
    ["2026-07-06T23:59:59Z", "2026-07-07T00:00:00Z", "2026-07-10"],
  ]) {
    const before = calendar.aucklandNow(new Date(beforeUtc));
    const after = calendar.aucklandNow(new Date(noonUtc));
    assert.equal(calendar.pickupIssue("Ponsonby", firstPickup, before), "");
    assert.match(calendar.pickupIssue("Ponsonby", firstPickup, after), /cutoff/);
    assert.ok(calendar.pickupDates("Ponsonby", before).includes(firstPickup));
    assert.ok(!calendar.pickupDates("Ponsonby", after).includes(firstPickup));
  }
});

test("the same date has different walk-in and pickup statuses by bakery", () => {
  assert.deepEqual(
    ["Ponsonby", "Botany", "New Lynn"].map((name) => {
      const { walkIn, pickup } = calendar.bookingStatus(name, "2026-12-26");
      return [walkIn, pickup];
    }),
    [
      ["closed", "unavailable"],
      ["open", "unconfirmed"],
      ["unconfirmed", "unconfirmed"],
    ],
  );
  const now = { date: "2026-12-20", time: "11:00" };
  for (const name of ["Ponsonby", "Botany", "New Lynn"]) {
    for (const date of [
      "2026-12-24",
      "2026-12-25",
      "2026-12-26",
      "2026-12-28",
      "2026-12-31",
      "2027-01-01",
      "2027-01-02",
      "2027-01-04",
    ]) {
      assert.ok(!calendar.pickupDates(name, now).includes(date), name + " " + date);
    }
  }
});

test("Federal St closures, weekend hours and Anzac rules remain location-specific", () => {
  assert.equal(calendar.bookingStatus("Federal St", "2026-12-18").walkIn, "closed");
  assert.equal(calendar.bookingStatus("Federal St", "2027-01-10").walkIn, "closed");
  assert.equal(calendar.bookingStatus("Federal St", "2027-01-11").opens, "08:00");
  assert.equal(calendar.bookingStatus("Federal St", "2027-01-16").walkIn, "closed");
  assert.equal(calendar.bookingStatus("Federal St", "2027-02-01").walkIn, "closed");
  assert.equal(calendar.bookingStatus("Newmarket", "2027-01-16").hours[0], "08:00");
  assert.equal(calendar.bookingStatus("Stonefields", "2027-01-16").opens, "08:30");
  assert.equal(calendar.bookingStatus("Takapuna", "2027-04-25").walkIn, "closed");
  assert.equal(calendar.bookingStatus("Botany", "2027-04-25").walkIn, "open");
});

test("the schedule rejects overlapping rows and pickup without confirmed walk-in hours", () => {
  const duplicated = structuredClone(calendar.schedule);
  duplicated.exceptions.push(duplicated.exceptions[0]);
  assert.throws(() => calendar.validateSchedule(duplicated), /Overlapping/);
  const unsafe = structuredClone(calendar.schedule);
  unsafe.exceptions.find((row) => row.bakeries.includes("New Lynn")).pickup = "available";
  assert.throws(
    () => calendar.validateSchedule(unsafe),
    /Invalid holiday hours or pickup override/,
  );
});

test("one edit changes holiday labels, location status and available pickup dates", () => {
  const changed = structuredClone(calendar.schedule);
  changed.exceptions.push({
    dates: ["2026-12-17"],
    bakeries: ["Ponsonby"],
    walkIn: "closed",
    pickup: "unavailable",
  });
  const edited = createBakeryCalendar(changed);
  const now = { date: "2026-12-12", time: "11:00" };
  assert.ok(calendar.pickupDates("Ponsonby", now).includes("2026-12-17"));
  assert.ok(!edited.pickupDates("Ponsonby", now).includes("2026-12-17"));
  assert.equal(edited.walkInLabel(edited.bookingStatus("Ponsonby", "2026-12-17")), "Closed");
  assert.ok(
    edited
      .holidayRows("Ponsonby")
      .some((row) => row.dates.includes("2026-12-17") && row.status.walkIn === "closed"),
  );
});

test("an expired date stays invalid at and after the Auckland midday cutoff", () => {
  const date = "2026-12-17";
  const selected = (utc) =>
    calendar.pickupIssue("New Lynn", date, calendar.aucklandNow(new Date(utc)));
  assert.equal(selected("2026-12-13T22:59:59Z"), "");
  for (const utc of ["2026-12-13T23:00:00Z", "2026-12-13T23:00:01Z"]) {
    assert.match(selected(utc), /cutoff/);
  }
  assert.ok(selected("2026-12-17T11:00:00Z"));
});

test("Auckland midnight does not make a previously unavailable pickup date bookable", () => {
  const before = calendar.aucklandNow(new Date("2026-12-13T10:59:59Z"));
  const after = calendar.aucklandNow(new Date("2026-12-13T11:00:00Z"));
  assert.equal(before.date, "2026-12-13");
  assert.equal(after.date, "2026-12-14");
  assert.equal(calendar.pickupDates("New Lynn", before)[0], "2026-12-17");
  assert.equal(calendar.pickupDates("New Lynn", after)[0], "2026-12-17");
});
