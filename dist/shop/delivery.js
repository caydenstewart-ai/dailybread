import { bakeryCalendar } from "../bakery-calendar.js";
import { delivery } from "../data/business.js";
import { money } from "../ui.js";

export function deliveryDates(now = bakeryCalendar.aucklandNow()) {
  const first = delivery.leadDays + Number(now.time >= delivery.cutoff);
  return Array.from({ length: delivery.bookingDays }, (_, day) =>
    bakeryCalendar.addDays(now.date, first + day),
  ).filter((date) => !delivery.closedMonthDays.includes(date.slice(5)));
}

export function findZone(postcode) {
  return delivery.zones.find((zone) => zone.postcodes.split(" ").includes(postcode));
}

export function feeFor(zone, total) {
  return total > delivery.freeAbove ? 0 : zone.fee;
}

export function deliveryQuote(zone, total) {
  if (!zone) return "This postcode is outside our local delivery area.";
  const fee = feeFor(zone, total);
  return (
    zone.name +
    " delivery · " +
    (fee ? money(fee) : "Free") +
    (total < delivery.minimum
      ? ". Local delivery has a $" +
        delivery.minimum +
        " minimum. Add more to your cart or choose pickup."
      : "")
  );
}
