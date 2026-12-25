import { bakeryCalendar } from "./bakery-calendar.js";

// A seasonal product's `availableUntil` is its last day on sale, as an Auckland date. From the
// next day it leaves the shop, search and home page, and can no longer be ordered.
export function seasonEnded(product, today = bakeryCalendar.aucklandNow().date) {
  return Boolean(product.availableUntil) && today > product.availableUntil;
}
