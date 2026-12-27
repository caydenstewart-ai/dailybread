import { query } from "../helpers/ui.js";
import {
  cartLines,
  cartSignature,
  cartToken,
  checkoutUrl,
  refreshShopifyCart,
  saveCheckoutDetails,
} from "../cart/cart-model.js";
import { cartMethod, getPostcode, renderCart } from "../cart/cart-view.js";
import { orderSummary } from "../cart/order.js";
import {
  checkoutAttributes,
  composeNote,
  fulfilmentSummary,
  setCheckoutDelivery,
} from "./shopify.js";

// The one Checkout button in the Shopify cart. It runs the same pickup, delivery and date checks
// as the demo's order review, then goes straight to Shopify checkout. There is no review popup.
//
// The pickup or delivery choice is saved on the cart as information for staff. The method and bakery
// are also sent to Shopify so checkout opens on them. The customer can still change them there, and
// Shopify enforces no dates, so none of this is a promise to the customer.
export function initShopifyCheckout(pickup) {
  const button = query("#checkout");
  const error = query("#checkout-error");
  const fail = (text) => {
    error.textContent = text;
    error.hidden = !text;
  };
  // The message sits above the cart lines, which is often off screen when Checkout is pressed. The
  // button is focused again because disabling it dropped the focus, and the message asks for
  // another press. Focus is left alone if the customer has moved on, such as to the notes.
  const askToPressAgain = (text) => {
    const message = query("#cart-quantity-message");
    message.textContent = text;
    message.scrollIntoView({ block: "center" });
    button.disabled = false;
    if (document.activeElement === document.body) button.focus({ preventScroll: true });
  };
  // The choice the customer has been warned about, so that the next press goes through.
  let warnedChoice = "";
  let warningText = "";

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
    const chosen = `${method} ${request.bakery}`;
    if (chosen !== warnedChoice) warnedChoice = "";
    // Take down our last warning: it may no longer apply.
    const message = query("#cart-quantity-message");
    if (warningText && message.textContent === warningText) message.textContent = "";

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
        askToPressAgain(
          "Your cart changed, so prices or availability may differ. Check it, then choose Checkout again.",
        );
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
      // Ask checkout to open on this choice. A failure here never stops checkout.
      const warning = await setCheckoutDelivery({
        token: cartToken(),
        method,
        bakery: request.bakery,
      });
      if (warning && !warnedChoice) {
        warnedChoice = chosen;
        warningText = warning;
        askToPressAgain(warning);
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
