import { query } from "../ui.js";
import {
  cartLines,
  cartSignature,
  checkoutUrl,
  refreshShopifyCart,
  saveCheckoutDetails,
} from "./cart-model.js";
import { cartMethod, getPostcode, renderCart } from "./cart-view.js";
import { orderSummary } from "./order.js";
import { checkoutAttributes, composeNote, fulfilmentSummary } from "./shopify.js";

// The one Checkout button in the Shopify cart. It runs the same pickup, delivery and date checks
// as the demo's order review, then goes straight to Shopify checkout. There is no review popup.
//
// The pickup or delivery choice is saved on the cart as information for staff. Shopify does not use
// it to choose the fulfilment method or to enforce dates, so it is not a promise to the customer.
export function initShopifyCheckout(pickup) {
  const button = query("#checkout");
  const error = query("#checkout-error");
  const fail = (text) => {
    error.textContent = text;
    error.hidden = !text;
  };

  // The same rule as the demo's order review: a valid postcode in a local delivery zone.
  function validLocalDelivery(order) {
    const postcode = query("#postcode-form input");
    if (!postcode.validity.valid || getPostcode() !== postcode.value) {
      postcode.focus();
      postcode.reportValidity();
      return false;
    }
    if (order.deliveryProblem) {
      query("#postcode-pickup").focus();
      return false;
    }
    return true;
  }

  button.onclick = async () => {
    pickup.refreshDates();
    const entries = cartLines();
    if (!entries.length) return;
    const method = cartMethod(entries);
    const order = orderSummary(entries, { method, postcode: getPostcode() });
    if (method === "pickup" && !pickup.validate()) return;
    if (method === "local" && !validLocalDelivery(order)) return;
    if (["local", "shipping"].includes(method) && !pickup.validateDeliveryDate(method)) return;
    const choice = method === "digital" ? {} : pickup.selection(method);
    const request = { method, bakery: choice.bakery, date: choice.date, postcode: getPostcode() };

    const label = button.textContent;
    fail("");
    button.disabled = true;
    button.setAttribute("aria-busy", "true");
    button.textContent = "Going to checkout…";
    try {
      // Re-read the cart so a price or stock change since the customer last looked is shown
      // instead of being charged without warning.
      const shown = cartSignature();
      const removed = await refreshShopifyCart();
      if (removed || cartSignature() !== shown) {
        renderCart();
        query("#cart-quantity-message").textContent =
          "Your cart changed, so prices or availability may differ. Check it, then choose Checkout again.";
        return;
      }
      const failed = await saveCheckoutDetails({
        attributes: checkoutAttributes(request),
        note: composeNote(query(".sheet-foot textarea").value, fulfilmentSummary(request)),
      });
      if (failed) {
        fail(failed);
        return;
      }
      location.assign(checkoutUrl());
    } catch {
      fail("We couldn’t reach the shop. Check your connection and try again.");
    } finally {
      button.disabled = false;
      button.removeAttribute("aria-busy");
      button.textContent = label;
    }
  };
}
