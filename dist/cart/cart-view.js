import { analytics } from "../helpers/analytics.js";
import { delivery } from "../data/business.js";
import { missingPhoto } from "../helpers/photo-fallbacks.js";
import { listedVariants } from "../data/catalogue.js";
import { photoAttributes } from "../helpers/photos.js";
import { cleanField, escapeHtml, money, query } from "../helpers/ui.js";
import {
  adjustQuantity,
  cartLines,
  cartPickupDates,
  changeVariant,
  lineKey,
  loadCart,
  isCartStorageEvent,
  cartNote,
  isShopify,
  loadShopifyCart,
  refreshShopifyCart,
  removeLine,
  saveCart,
  saveCheckoutDetails,
  takeNotice,
  totalFor,
} from "./cart-model.js";
import {
  cleanPostcode,
  deliveryEligibility,
  deliveryQuote,
  findZone,
  localDeliveryProblem,
} from "./delivery.js";
import { deliveryThresholdTotal, orderSummary } from "./order.js";
import { customerNote } from "../checkout/shopify.js";

const productList = new Intl.ListFormat("en-NZ");
let checkedPostcode = "";
// Why the Shopify cart is not known yet: "loading", "failed" or "" once it has been read.
let cartUnread = "";
const methods = () => document.querySelectorAll("[name=method]");
let pickupName = () => "";
let onCartChange = () => {};

export const getPostcode = () => checkedPostcode;

// Runs a cart change with the cart shown as busy. Shopify mode changes are network requests, so
// the lines are dimmed and their buttons disabled until Shopify answers. Returns the issue text.
async function busy(change) {
  // The demo cart changes instantly, so there is nothing to wait for.
  if (!isShopify()) return change();
  const items = query("#items");
  items.setAttribute("aria-busy", "true");
  for (const button of items.querySelectorAll("button")) button.disabled = true;
  try {
    return await change();
  } finally {
    items.removeAttribute("aria-busy");
  }
}

// Shows the cart after a Shopify change, whether or not it worked: after a failure or a stock
// limit the cart may still have changed, and the page must show what Shopify holds.
const showIssue = (issue) => {
  query("#cart-quantity-message").textContent = issue || takeNotice();
};

export function cartMethod(entries = cartLines(), pickupOnly = cartPickupDates(entries) !== null) {
  if (entries.length && entries.every(({ product }) => product.digital)) return "digital";
  return pickupOnly ? "pickup" : query("[name=method]:checked").value;
}

export function updateEstimate(entries = cartLines()) {
  const pickupOnly = cartPickupDates(entries) !== null;
  const method = cartMethod(entries, pickupOnly);
  query("#cart-pickup-restriction").hidden = !pickupOnly;
  const methodChoices = query(".methods");
  if (pickupOnly) {
    const names = new Set(
      entries.filter(({ product }) => product.pickupDates).map(({ product }) => product.name),
    );
    const subject = productList.format([...names]);
    const text =
      subject +
      (names.size === 1 ? " is" : " are") +
      " pickup only. Remove the pickup-only items to choose local delivery or nationwide shipping.";
    const explanation = query("#cart-pickup-explanation");
    if (explanation.textContent !== text) explanation.textContent = text;
    methodChoices.setAttribute("aria-describedby", explanation.id);
  } else {
    methodChoices.removeAttribute("aria-describedby");
  }
  for (const input of methods()) {
    input.disabled = pickupOnly && input.value !== "pickup";
    if (pickupOnly && input.value === "pickup") input.checked = true;
  }
  methodChoices.hidden = method === "digital";
  for (const panel of document.querySelectorAll("#cart-options [data-method]")) {
    panel.hidden = panel.dataset.method !== method;
  }

  const zone = findZone(checkedPostcode);
  const name = pickupName();
  const labels = {
    digital: "Gift card total",
    pickup: name ? "Total for " + name + " pickup" : "Total for store pickup",
    shipping: "Nationwide shipping subtotal",
    local: "Local delivery subtotal",
  };
  // Shopify sets pickup, delivery and shipping charges at checkout, so the cart shows a subtotal.
  query("#subtotal-label").textContent = isShopify() ? "Subtotal" : labels[method];
  const order = orderSummary(entries, { method, postcode: checkedPostcode });
  const priced = order.deliveryPriced && !isShopify();
  query("#delivery-cost").innerHTML = priced
    ? `<div class="sheet-sub"><span>Local delivery</span><span>${money(order.deliveryFee)}</span></div><div class="sheet-sub"><strong>Estimated total</strong><strong>${money(order.total)}</strong></div>`
    : "";
  let deliveryNote = "Check your postcode for delivery.";
  if (checkedPostcode) {
    if (!zone) deliveryNote = `Local delivery unavailable for ${checkedPostcode}.`;
    else if (!priced)
      deliveryNote = `Local delivery to ${checkedPostcode} has a $${delivery.minimum} minimum.`;
    else deliveryNote = `Includes delivery to ${checkedPostcode}.`;
  }
  const taxNotes = {
    digital: "Gift card by email.",
    pickup: "Tax included. Free store pickup.",
    shipping: "Tax included. Shipping calculated at checkout.",
    local: "Tax included. " + deliveryNote,
  };
  query("#tax-note").textContent = isShopify()
    ? "Tax included. Checkout recalculates delivery eligibility and price using your final address, and confirms the fulfilment options and charges."
    : taxNotes[method];
  query("#notes-label").textContent = method === "pickup" ? "Pickup notes" : "Order notes";
  query(".sheet-foot textarea").placeholder =
    method === "pickup" ? "Add pickup instructions" : "Add delivery instructions";
}

function renderLine({ key, product, label, price, quantity }) {
  const name = escapeHtml(product.name);
  const photo = product.images?.[0];
  const nameId = "cart-name-" + key;
  const variantId = "cart-variant-" + key;
  const description = label ? nameId + " " + variantId : nameId;
  const edit =
    product.options?.length > 1
      ? `<button class="variant-edit" type="button" data-action="variant" aria-describedby="${description}">Edit</button>`
      : "";
  const variant = label
    ? `<small><span id="${variantId}">${escapeHtml(label)}</span> ${edit}</small>`
    : "";
  return `<div class="ci" data-cart-line="${key}"><div class="cart-photo">${photo ? `<img loading="lazy" decoding="async" ${photoAttributes(photo, "(max-width: 760px) 62px, 100px")} alt="">` : missingPhoto(true)}</div><div class="cart-product"><strong id="${nameId}">${name}</strong>${variant}<button data-action="remove" class="remove-item" aria-label="Remove ${name} from cart" title="Remove from cart"><svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M4 7h16M9 7V4h6v3M6 7l1 14h10l1-14M10 10v7m4-7v7"/></svg></button></div><div class="sheet-qty"><button ${quantity === 1 ? "disabled" : ""} aria-label="Decrease quantity" aria-describedby="${description}" data-action="decrease">−</button><span>${quantity}</span><button aria-label="Increase quantity" aria-describedby="${description}" data-action="increase">+</button></div><strong class="line-price">${money(price * quantity)}</strong></div>`;
}

// An unread cart must never be described as empty: the customer may have items in it.
function emptyCart() {
  if (cartUnread === "loading")
    return '<div class="cart-empty recovery-state"><p role="status">Loading your cart…</p></div>';
  if (cartUnread === "failed")
    return '<div class="cart-empty recovery-state"><h2>We couldn’t load your cart.</h2><p>Reload the page to try again.</p><a class="btn" href="#shop">Browse the shop</a></div>';
  return '<div class="cart-empty recovery-state"><h2>Your cart is empty.</h2><p>Find sourdough, pastries and more in the shop.</p><a class="btn" href="#shop">Browse the shop</a></div>';
}

export function renderCart({ fromStorage = false } = {}) {
  const entries = cartLines();
  const total = totalFor(entries);
  const count = entries.reduce((quantity, line) => quantity + line.quantity, 0);
  if (count) cartUnread = "";
  query("#items").innerHTML = entries.map(renderLine).join("") || emptyCart();
  const heading = query(".sheet-head");
  for (const column of heading.querySelectorAll("span")) column.hidden = !count;
  query("#cart-options").hidden = !count;
  updateEstimate(entries);
  query("#n").textContent = count;
  query("#tot").textContent = money(total);
  updatePostcodeResult(entries);
  query("#fd").textContent = isShopify()
    ? ""
    : `Local delivery from $${delivery.zones[0].fee}. Minimum order $${delivery.minimum}. Free over $${delivery.freeAbove}.`;
  onCartChange({ fromStorage });
  if (fromStorage) return true;
  const saved = saveCart();
  const message = saved ? "" : "Your cart is only saved in this tab. Keep this page open.";
  const status = query("#cart-storage-message");
  if (status.textContent !== message) status.textContent = message;
  return saved;
}

function updatePostcodeResult(entries = cartLines()) {
  const total = deliveryThresholdTotal(entries);
  const zone = findZone(checkedPostcode);
  const message = checkedPostcode
    ? (isShopify() ? deliveryEligibility : deliveryQuote)(zone, total)
    : query("#postcode-form input").hasAttribute("aria-invalid")
      ? "Enter a four-digit NZ postcode."
      : "";
  const status = query("#postcode-result");
  if (status.textContent !== message) status.textContent = message;
  query("#postcode-pickup").hidden = !checkedPostcode || !localDeliveryProblem(zone, total);
}

function clearQuantityFeedback() {
  query("#cart-quantity-message").textContent = "";
}

function editVariant(button, line) {
  const { key, product, variant } = line;
  const form = document.createElement("form");
  const select = document.createElement("select");
  select.setAttribute("aria-label", "Option for " + product.name);
  for (const { slot, label, price, unavailable } of listedVariants(product)) {
    const option = new Option(
      label +
        " · " +
        (price == null ? "Price TBC" : money(price)) +
        (unavailable ? " · Sold out" : ""),
      slot,
      false,
      slot === variant,
    );
    option.disabled = price == null || Boolean(unavailable);
    select.add(option);
  }
  const save = document.createElement("button");
  save.textContent = "Save";
  const cancel = document.createElement("button");
  cancel.type = "button";
  cancel.textContent = "Cancel";
  form.className = "cart-variant-form";
  const feedback = document.createElement("small");
  feedback.setAttribute("role", "status");
  form.append(select, save, cancel, feedback);
  button.after(form);
  button.hidden = true;
  select.focus();
  cancel.onclick = () => {
    form.remove();
    button.hidden = false;
    button.focus();
  };
  form.onsubmit = async (event) => {
    event.preventDefault();
    const nextVariant = Number(select.value);
    const nextKey = lineKey(product.id, nextVariant);
    save.disabled = true;
    const issue = await busy(() => changeVariant(key, product.id, nextVariant));
    if (issue) {
      if (isShopify()) {
        renderCart();
        showIssue(issue);
      } else {
        feedback.textContent = issue + " Reduce the quantity before changing the option.";
      }
      save.disabled = false;
      return;
    }
    renderCart();
    showIssue("");
    if (nextVariant !== variant) {
      analytics.removeItems([line], "variant_change");
      analytics.addItems([{ ...line, variant: nextVariant }], "variant_change");
    }
    query(`[data-cart-line="${nextKey}"] [data-action="variant"]`)?.focus();
  };
}

function showRecovery({ retiredGiftCard, removed, error }) {
  if (error) query("#cart-recovery-message").textContent = error;
  if (retiredGiftCard) query("#cart-catalogue-update").hidden = false;
  if (removed)
    query("#cart-recovery-message").textContent =
      "Some saved items are no longer available and were removed from your cart.";
}

export function initCart() {
  if (isShopify()) {
    const items = query("#items");
    items.setAttribute("aria-busy", "true");
    cartUnread = "loading";
    const refresh = async (load) => {
      const report = await load();
      const failed = Boolean(report.error || report.unread);
      // A later read worked, so the message from the failed one no longer applies.
      if (!failed && cartUnread === "failed") query("#cart-recovery-message").textContent = "";
      if (!failed) cartUnread = "";
      else if (cartUnread) cartUnread = "failed";
      showRecovery(report);
      items.removeAttribute("aria-busy");
      renderCart();
      const notes = query(".sheet-foot textarea");
      if (document.activeElement !== notes) notes.value = customerNote(cartNote());
    };
    refresh(loadShopifyCart);
    // Shopify keeps one cart per browser. Re-read it when a tab is shown again, so a cart
    // changed in another tab or restored from the back button is never out of date.
    const stale = () =>
      !document.hidden &&
      !items.hasAttribute("aria-busy") &&
      refresh(() =>
        refreshShopifyCart()
          .then((removed) => ({ removed }))
          .catch(() => ({ unread: true })),
      );
    // Keep the note on the Shopify cart as it is typed, so it survives a reload.
    query(".sheet-foot textarea").addEventListener("change", (event) =>
      saveCheckoutDetails({ note: event.target.value.trim() }),
    );
    document.addEventListener("visibilitychange", stale);
    window.addEventListener("pageshow", (event) => event.persisted && stale());
  } else {
    try {
      showRecovery(loadCart(localStorage));
    } catch {
      // Some browsers block access to the localStorage property itself.
    }
  }
  window.addEventListener("storage", (event) => {
    if (!isCartStorageEvent(event)) return;
    showRecovery(loadCart(event.storageArea));
    const review = query("#review");
    if (review.open) review.close();
    renderCart({ fromStorage: true });
  });
  query(".methods").addEventListener("change", (event) => {
    renderCart();
    if (event.target.matches("[name=method]:checked") && cartLines().length) {
      analytics.selectFulfilment(cartMethod());
    }
  });
  const postcode = query("#postcode-form input");
  postcode.form.onsubmit = (event) => {
    event.preventDefault();
    checkedPostcode = postcode.value;
    updateEstimate();
    updatePostcodeResult();
    const problem = localDeliveryProblem(
      findZone(checkedPostcode),
      deliveryThresholdTotal(cartLines()),
    );
    if (problem) analytics.deliveryFailure(problem, "cart_postcode");
  };
  postcode.oninput = () => {
    cleanField(postcode, cleanPostcode);
    postcode.removeAttribute("aria-invalid");
    checkedPostcode = postcode.validity.valid ? postcode.value : "";
    updateEstimate();
    updatePostcodeResult();
  };
  postcode.addEventListener("invalid", () => {
    postcode.setAttribute("aria-invalid", "true");
    query("#postcode-result").textContent = "Enter a four-digit NZ postcode.";
    analytics.deliveryFailure("invalid_postcode", "cart_postcode");
  });
  query("#postcode-pickup").addEventListener("click", () => {
    query('[name="method"][value="pickup"]').click();
    query("#bakery").focus();
  });
  query("#remove-pickup-only").addEventListener("click", async () => {
    const removed = cartLines().filter(({ product }) => product.pickupDates);
    const issue = await busy(async () => {
      for (const { key } of removed) {
        const problem = await removeLine(key);
        if (problem) return problem;
      }
      return "";
    });
    renderCart();
    if (issue) showIssue(issue);
    analytics.removeItems(removed, "remove_pickup_only");
    const remaining = cartLines();
    if (!remaining.length) query(".cart-empty a").focus();
    else if (cartMethod(remaining) === "digital") query("#demo-check, #checkout").focus();
    else query('[name="method"][value="local"]').focus();
  });
  query("#items").addEventListener("click", async (event) => {
    const button = event.target.closest("[data-action]");
    const key = button?.closest("[data-cart-line]")?.dataset.cartLine;
    if (!key) return;
    const rows = cartLines();
    const index = rows.findIndex((line) => line.key === key);
    const line = rows[index];
    if (!line) return;
    clearQuantityFeedback();
    const action = button.dataset.action;
    if (action === "variant") {
      editVariant(button, line);
      return;
    }
    if (action === "remove") {
      const next = rows[index + 1] || rows[index - 1];
      const problem = await busy(() => removeLine(key));
      renderCart();
      if (problem) {
        showIssue(problem);
        return;
      }
      query("#cart-feedback").replaceChildren(line.product.name + " removed from cart.");
      analytics.removeItems([line]);
      if (next) query(`[data-cart-line="${next.key}"] [data-action="remove"]`).focus();
      else query(".cart-empty a").focus();
      return;
    }
    const delta = action === "increase" ? 1 : -1;
    const issue = await busy(() => adjustQuantity(key, delta));
    if (isShopify()) renderCart();
    if (issue) {
      query("#cart-quantity-message").textContent = issue;
      return;
    }
    if (!isShopify()) renderCart();
    if (delta > 0) analytics.addItems([{ ...line, quantity: 1 }], "quantity_change");
    else if (line.quantity > 1)
      analytics.removeItems([{ ...line, quantity: 1 }], "quantity_change");
    const row = query(`[data-cart-line="${key}"]`);
    query("#cart-feedback").replaceChildren(
      line.product.name + ": quantity " + (line.quantity + delta) + ".",
    );
    (
      row.querySelector(`[data-action="${action}"]:not(:disabled)`) ||
      row.querySelector('[data-action="increase"]')
    ).focus();
  });
  renderCart();
}

export function connectPickup({ getBakeryName, refreshCartPickup }) {
  pickupName = getBakeryName;
  onCartChange = refreshCartPickup;
}
