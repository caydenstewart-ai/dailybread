import { analytics } from "../helpers/analytics.js";
import { money, query } from "../helpers/ui.js";
import { cartLines } from "../cart/cart-model.js";
import { cartMethod, getPostcode } from "../cart/cart-view.js";
import { orderSummary } from "../cart/order.js";

export function initReview(pickup) {
  const dialog = query("#review");
  const summary = dialog.querySelector(".summary");
  const fulfilment = dialog.querySelector(".fulfilment");
  const notes = dialog.querySelector(".review-notes");
  const items = dialog.querySelector(".review-items");

  function validLocalDelivery(order) {
    const postcode = query("#postcode-form input");
    if (!postcode.validity.valid || getPostcode() !== postcode.value) {
      postcode.focus();
      postcode.reportValidity();
      return false;
    }
    if (order.deliveryProblem) {
      analytics.deliveryFailure(order.deliveryProblem, "order_review");
      query("#postcode-pickup").focus();
      return false;
    }
    return true;
  }

  query("#demo-check").onclick = () => {
    if (dialog.open) return;
    pickup.refreshDates();
    const entries = cartLines();
    if (!entries.length) return;
    const method = cartMethod(entries);
    const order = orderSummary(entries, { method, postcode: getPostcode() });
    if (method === "pickup" && !pickup.validate()) return;
    if (method === "local" && !validLocalDelivery(order)) return;
    if (["local", "shipping"].includes(method) && !pickup.validateDeliveryDate(method)) return;

    const isTotal = method === "pickup" || method === "digital";
    summary.textContent = (isTotal ? "Total " : "Subtotal ") + money(order.itemsTotal);
    if (method === "pickup") fulfilment.textContent = pickup.describe();
    else if (method === "digital") fulfilment.textContent = "Gift card by email";
    else {
      const label =
        method === "local"
          ? "Local delivery to " + getPostcode()
          : "Nationwide shipping · Dispatch";
      fulfilment.textContent = label + " · " + pickup.deliveryDateLabel(method);
    }

    if (order.deliveryPriced)
      summary.textContent +=
        " · Local delivery " +
        money(order.deliveryFee) +
        " · Estimated total " +
        money(order.total);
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

export function closeFulfilmentReview(method) {
  // The Shopify theme removes the popup, so there may be nothing to close.
  const dialog = query("#review");
  if (!dialog?.open || dialog.dataset.method !== method) return false;
  dialog.querySelector(".fulfilment").textContent = "";
  dialog.close();
  return true;
}
