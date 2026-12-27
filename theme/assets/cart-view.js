import { cartLines, cartPickupDates } from "cart-state";
import { deliveryEligibility, findZone, localDeliveryProblem } from "delivery";
import { deliveryThresholdTotal } from "order";
import { query } from "ui";

// Which parts of the cart show for the chosen delivery method.
let checkedPostcode = "";
let pickupName = () => "";

export const getPostcode = () => checkedPostcode;
export const setPostcode = (value) => (checkedPostcode = value);
export const connectPickup = ({ getBakeryName }) => (pickupName = getBakeryName);

export function cartMethod(entries = cartLines(), pickupOnly = cartPickupDates(entries) !== null) {
  if (entries.length && entries.every(({ product }) => product.digital)) return "digital";
  return pickupOnly ? "pickup" : query("[name=method]:checked").value;
}

export function updateEstimate(entries = cartLines()) {
  const pickupOnly = cartPickupDates(entries) !== null;
  const method = cartMethod(entries, pickupOnly);
  const methods = query(".methods");
  query("#cart-pickup-restriction").hidden = !pickupOnly;
  if (pickupOnly) {
    const names = [
      ...new Set(
        entries.filter(({ product }) => product.pickupDates).map(({ product }) => product.name),
      ),
    ];
    const text =
      new Intl.ListFormat("en-NZ").format(names) +
      (names.length === 1 ? " is" : " are") +
      " pickup only. Remove the pickup-only items to choose local delivery or nationwide shipping.";
    const explanation = query("#cart-pickup-explanation");
    if (explanation.textContent !== text) explanation.textContent = text;
    methods.setAttribute("aria-describedby", explanation.id);
  } else methods.removeAttribute("aria-describedby");
  for (const input of document.querySelectorAll("[name=method]")) {
    input.disabled = pickupOnly && input.value !== "pickup";
    if (pickupOnly && input.value === "pickup") input.checked = true;
  }
  methods.hidden = method === "digital";
  for (const panel of document.querySelectorAll("#cart-options [data-method]"))
    panel.hidden = panel.dataset.method !== method;
  query("#notes-label").textContent = method === "pickup" ? "Pickup notes" : "Order notes";
  query(".sheet-foot textarea").placeholder =
    method === "pickup" ? "Add pickup instructions" : "Add delivery instructions";
  query("#subtotal-label").textContent =
    method === "pickup" && pickupName() ? "Subtotal for " + pickupName() + " pickup" : "Subtotal";
}

export function updatePostcodeResult(entries = cartLines()) {
  const total = deliveryThresholdTotal(entries);
  const zone = findZone(checkedPostcode);
  const message = checkedPostcode
    ? deliveryEligibility(zone, total)
    : query("#postcode-form input").hasAttribute("aria-invalid")
      ? "Enter a four-digit NZ postcode."
      : "";
  const status = query("#postcode-result");
  if (status.textContent !== message) status.textContent = message;
  query("#postcode-pickup").hidden = !checkedPostcode || !localDeliveryProblem(zone, total);
}
