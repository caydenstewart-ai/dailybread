import { analytics } from "../analytics.js";
import { money, query } from "../ui.js";
import {
  cartLines,
  cartSignature,
  checkoutUrl,
  isShopify,
  refreshShopifyCart,
  saveCheckoutDetails,
} from "./cart-model.js";
import { cartMethod, getPostcode, renderCart } from "./cart-view.js";
import { orderSummary } from "./order.js";
import { checkoutAttributes } from "./shopify.js";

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

  const checkout = query("#checkout");
  const problem = dialog.querySelector(".review-error");
  const fail = (message) => {
    problem.textContent = message;
    problem.hidden = !message;
  };

  // Hands the cart to Shopify checkout. The cart is re-read first, so a price or stock change
  // since the review is shown to the customer instead of being charged without warning. The
  // fulfilment choice and notes are saved on the cart as information for staff. Shopify does not
  // enforce them, so the checks here only stop clearly stale choices.
  checkout.onclick = async () => {
    const method = dialog.dataset.method;
    const label = checkout.textContent;
    fail("");
    checkout.disabled = true;
    checkout.setAttribute("aria-busy", "true");
    checkout.textContent = "Going to checkout…";
    try {
      pickup.refreshDates();
      const choice = method === "digital" ? { date: "-", bakery: "-" } : pickup.selection(method);
      if (!choice.date || (method === "pickup" && !choice.bakery)) {
        dialog.close();
        if (method === "pickup") pickup.validate();
        else pickup.validateDeliveryDate(method);
        return;
      }
      const shown = cartSignature();
      const removed = await refreshShopifyCart();
      if (removed || cartSignature() !== shown) {
        dialog.close();
        renderCart();
        query("#cart-quantity-message").textContent =
          "Your cart changed while you were checking it, so prices or availability may differ. Review it, then check your order again.";
        return;
      }
      const details = await saveCheckoutDetails({
        attributes: checkoutAttributes({
          method,
          bakery: choice.bakery,
          date: choice.date,
          postcode: getPostcode(),
        }),
        note: query(".sheet-foot textarea").value.trim(),
      });
      if (details) {
        fail(details);
        return;
      }
      location.assign(checkoutUrl());
    } catch {
      fail("We couldn’t reach the shop. Check your connection and try again.");
    } finally {
      checkout.disabled = false;
      checkout.removeAttribute("aria-busy");
      checkout.textContent = label;
    }
  };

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
    const live = isShopify();
    dialog.querySelector(".review-demo").hidden = live;
    dialog.querySelector(".review-live").hidden = !live;
    checkout.hidden = !live;
    fail("");
    dialog.showModal();
    analytics.beginDemoCheckout(entries, method);
  };
}

export function closeFulfilmentReview(method) {
  const dialog = query("#review");
  if (!dialog.open || dialog.dataset.method !== method) return false;
  dialog.querySelector(".fulfilment").textContent = "";
  dialog.close();
  return true;
}
