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
  // Asks for another press of Checkout. The message goes just above the button, so both are on
  // screen together. The button is focused again because disabling it dropped the focus. Focus and
  // scrolling are left alone if the customer has moved on, such as to the notes.
  const askToPressAgain = (text) => {
    button.disabled = false;
    // An emptied cart hides the button and everything beside it, so say why at the top instead.
    if (!cartLines().length) {
      const top = query("#cart-quantity-message");
      top.textContent = text;
      top.scrollIntoView({ block: "center" });
      return;
    }
    fail(text);
    // Some browsers may leave focus on a disabled button, which counts as not having moved on.
    if (![document.body, button].includes(document.activeElement)) return;
    button.focus({ preventScroll: true });
    // The message last: on a very short screen it matters more, and the button follows it.
    // Instant, because a second smooth scroll would cancel the first.
    button.scrollIntoView({ block: "nearest", behavior: "instant" });
    error.scrollIntoView({ block: "nearest", behavior: "instant" });
  };
  // A warning is about the cart as it was, so it goes once the customer changes something.
  query("#items").addEventListener("click", (event) => {
    if (event.target.closest("[data-action]")) fail("");
  });
  // On "input", not "change": "change" can fire on the press of Checkout itself, and taking the
  // warning away then moves the button before the release, which loses the click.
  query("#cart-options").addEventListener("input", (event) => {
    if (!event.target.matches("textarea")) fail("");
  });
  // The choice the customer has been warned about, so that the next press goes through.
  let warnedChoice = "";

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
      // Ask checkout to open on this choice. A failure here never stops checkout, though a bakery
      // already known to be missing from Shopify is still warned about once.
      const warning = await setCheckoutDelivery({
        token: cartToken(),
        method,
        bakery: request.bakery,
      });
      if (warning && !warnedChoice) {
        warnedChoice = chosen;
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
