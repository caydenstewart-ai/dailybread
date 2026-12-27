import { bakeryCalendar } from "../dates/bakery-calendar.js";
import { delivery } from "../data/business.js";
import { money } from "../helpers/ui.js";

export function deliveryDates(now = bakeryCalendar.aucklandNow()) {
  const first = delivery.leadDays + Number(now.time >= delivery.cutoff);
  return Array.from({ length: delivery.bookingDays }, (_, day) =>
    bakeryCalendar.addDays(now.date, first + day),
  ).filter((date) => !delivery.closedMonthDays.includes(date.slice(5)));
}

// Postcodes are four digits. Remove spaces a customer typed or pasted (including non-breaking
// spaces) before validating, so " 0602" and "06 02" check the same as "0602".
export const cleanPostcode = (value) => value.replace(/\s+/g, "");

export function findZone(postcode) {
  return delivery.zones.find((zone) => zone.postcodes.split(" ").includes(postcode));
}

export function feeFor(zone, total) {
  return total > delivery.freeAbove ? 0 : zone.fee;
}

// The single rule for whether a local delivery order can proceed. The reasons double as
// analytics failure names, so the cart, quote and order review always agree.
export function localDeliveryProblem(zone, total) {
  if (!zone) return "out_of_area";
  return total < delivery.minimum ? "below_minimum" : "";
}

// Eligibility only, with no fee. In the Shopify theme checkout sets delivery charges.
export function deliveryEligibility(zone, total) {
  const problem = localDeliveryProblem(zone, total);
  if (problem === "out_of_area") return "This postcode is outside our local delivery area.";
  if (problem) {
    return (
      "Local delivery has a $" +
      delivery.minimum +
      " minimum. Add more to your cart or choose pickup."
    );
  }
  return (
    zone.name +
    " is in our local delivery area. Checkout checks this again with your final address."
  );
}

export function deliveryQuote(zone, total) {
  if (localDeliveryProblem(zone, total) === "out_of_area")
    return "This postcode is outside our local delivery area.";
  const fee = feeFor(zone, total);
  return (
    zone.name +
    " delivery · " +
    (fee ? money(fee) : "Free") +
    (localDeliveryProblem(zone, total)
      ? ". Local delivery has a $" +
        delivery.minimum +
        " minimum. Add more to your cart or choose pickup."
      : "")
  );
}
