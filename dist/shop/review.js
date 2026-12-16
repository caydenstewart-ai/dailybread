import { analytics } from "../analytics.js";
import { delivery } from "../data/business.js";
import { money, query } from "../ui.js";
import { cartLines, totalFor } from "./cart-model.js";
import { cartMethod, getPostcode } from "./cart-view.js";
import { findZone } from "./delivery.js";

export function initReview(pickup) {
  const dialog = query("#review");
  const summary = dialog.querySelector(".summary");
  const fulfilment = dialog.querySelector(".fulfilment");
  const notes = dialog.querySelector(".review-notes");
  const items = dialog.querySelector(".review-items");

  function validLocalDelivery(total) {
    const postcode = query("#postcode-form input");
    if (!postcode.validity.valid || getPostcode() !== postcode.value) {
      postcode.focus();
      postcode.reportValidity();
      return false;
    }
    if (!findZone(getPostcode())) {
      analytics.deliveryFailure("out_of_area", "order_review");
      query("#postcode-pickup").focus();
      return false;
    }
    if (total < delivery.minimum) {
      analytics.deliveryFailure("below_minimum", "order_review");
      query("#postcode-result").textContent =
        `Local delivery has a $${delivery.minimum} minimum. Add another item or choose store pick-up.`;
      postcode.focus();
      return false;
    }
    return true;
  }

  query("#demo-check").onclick = () => {
    const entries = cartLines();
    if (dialog.open || !entries.length) return;
    pickup.refreshDates();
    const method = cartMethod(entries);
    const total = totalFor(entries);
    if (method === "pickup" && !pickup.validate()) return;
    if (method === "local" && !validLocalDelivery(total)) return;

    const isTotal = method === "pickup" || method === "digital";
    summary.textContent = (isTotal ? "Total " : "Subtotal ") + money(total);
    if (method === "pickup") fulfilment.textContent = pickup.describe();
    else if (method === "digital") fulfilment.textContent = "Gift card by email";
    else {
      const label =
        method === "local"
          ? "Local delivery to " + getPostcode()
          : "Nationwide shipping · Dispatch";
      fulfilment.textContent = label + " · " + pickup.deliveryDateLabel(method);
    }

    const costs = query("#delivery-cost");
    if (method === "local" && costs.textContent)
      summary.textContent += " · " + costs.innerText.replace(/\s+/g, " ");
    const noteText = query(".sheet-foot textarea").value.trim();
    notes.hidden = !noteText;
    notes.textContent = noteText ? "Order notes: " + noteText : "";
    items.replaceChildren(
      ...entries.map(({ product, label, price, quantity }) => {
        const li = document.createElement("li");
        li.textContent =
          quantity +
          " × " +
          product.name +
          (label ? " · " + label : "") +
          " · " +
          money(quantity * price);
        return li;
      }),
    );
    dialog.dataset.method = method;
    dialog.showModal();
    analytics.beginDemoCheckout(entries, method);
  };
}

export function closePickupReview() {
  const dialog = query("#review");
  if (!dialog.open || dialog.dataset.method !== "pickup") return false;
  dialog.querySelector(".fulfilment").textContent = "";
  dialog.close();
  return true;
}
