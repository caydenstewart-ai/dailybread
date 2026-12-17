import { delivery } from "../data/business.js";
import { cartPickupDates, toCents, totalFor } from "./cart-model.js";
import { feeFor, findZone, localDeliveryProblem } from "./delivery.js";

// The structured order calculation shared by the cart, postcode check and order review. It has
// no DOM access so a future server-side integration can run the same rules. Browser results are
// a preview only: a real paid order must be re-priced and re-validated by the commerce platform.

// The amount compared with the local delivery minimum and free-delivery threshold.
export function deliveryThresholdTotal(entries) {
  return totalFor(
    delivery.giftCardsCountTowardsThresholds
      ? entries
      : entries.filter(({ product }) => !product.digital),
  );
}

export function orderSummary(entries, { method, postcode = "" }) {
  const itemsTotal = totalFor(entries);
  const thresholdTotal = deliveryThresholdTotal(entries);
  const local = method === "local";
  const zone = local ? findZone(postcode) : undefined;
  const deliveryProblem = local ? localDeliveryProblem(zone, thresholdTotal) : "";
  const deliveryFee = local && !deliveryProblem ? feeFor(zone, thresholdTotal) : 0;
  return {
    method,
    itemsTotal,
    thresholdTotal,
    zone,
    deliveryProblem,
    deliveryFee,
    deliveryPriced: local && !deliveryProblem,
    total: (toCents(itemsTotal) + toCents(deliveryFee)) / 100,
    pickupOnly: cartPickupDates(entries) !== null,
    hasDigital: entries.some(({ product }) => product.digital),
    hasPhysical: entries.some(({ product }) => !product.digital),
  };
}
