import { analytics } from "../analytics.js";
import { delivery } from "../data/business.js";
import { photoAttributes } from "../photos.js";
import { escapeHtml, money, query } from "../ui.js";
import {
  adjustQuantity,
  cartLines,
  cartPickupDates,
  changeVariant,
  loadCart,
  isCartStorageEvent,
  removeLine,
  saveCart,
  totalFor,
} from "./cart-model.js";
import { deliveryQuote, feeFor, findZone } from "./delivery.js";

const productList = new Intl.ListFormat("en-NZ");
let checkedPostcode = "";
const methods = () => document.querySelectorAll("[name=method]");
let pickupName = () => "";
let onCartChange = () => {};

export const getPostcode = () => checkedPostcode;

export function cartMethod(entries = cartLines(), pickupOnly = cartPickupDates(entries) !== null) {
  if (entries.length && entries.every(({ product }) => product.digital)) return "digital";
  return pickupOnly ? "pickup" : query("[name=method]:checked").value;
}

export function updateEstimate(total = totalFor(), entries = cartLines()) {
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
  query("#subtotal-label").textContent = labels[method];
  const priced = method === "local" && zone && total >= delivery.minimum;
  const fee = priced ? feeFor(zone, total) : 0;
  query("#delivery-cost").innerHTML = priced
    ? `<div class="sheet-sub"><span>Local delivery</span><span>${money(fee)}</span></div><div class="sheet-sub"><strong>Estimated total</strong><strong>${money(total + fee)}</strong></div>`
    : "";
  const taxNotes = {
    digital: "Gift card by email.",
    pickup: "Tax included. Free store pickup.",
    shipping: "Tax included. Shipping calculated at checkout.",
    local: priced ? "Tax included." : "Tax included. Check your postcode for delivery.",
  };
  query("#tax-note").textContent = taxNotes[method];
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
  return `<div class="ci" data-cart-line="${key}"><div class="cart-photo">${photo ? `<img loading="lazy" decoding="async" ${photoAttributes(photo, "(max-width: 660px) 62px, 80px")} alt="">` : ""}</div><div class="cart-product"><strong id="${nameId}">${name}</strong>${variant}<button data-action="remove" class="remove-item" aria-label="Remove ${name} from cart" title="Remove from cart"><svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M4 7h16M9 7V4h6v3M6 7l1 14h10l1-14M10 10v7m4-7v7"/></svg></button></div><div class="sheet-qty"><button ${quantity === 1 ? "disabled" : ""} aria-label="Decrease quantity" aria-describedby="${description}" data-action="decrease">−</button><span>${quantity}</span><button aria-label="Increase quantity" aria-describedby="${description}" data-action="increase">+</button></div><strong class="line-price">${money(price * quantity)}</strong></div>`;
}

export function renderCart({ fromStorage = false } = {}) {
  const entries = cartLines();
  const total = totalFor(entries);
  const count = entries.reduce((quantity, line) => quantity + line.quantity, 0);
  query("#items").innerHTML =
    entries.map(renderLine).join("") ||
    '<div class="cart-empty"><p>Your cart is empty.</p><a href="#shop">Explore the shop →</a></div>';
  query("#cart-options").hidden = !count;
  updateEstimate(total, entries);
  query("#n").textContent = count;
  query("#tot").textContent = money(total);
  const zone = findZone(checkedPostcode);
  query("#postcode-result").textContent = checkedPostcode ? deliveryQuote(zone, total) : "";
  query("#postcode-pickup").hidden = !checkedPostcode || Boolean(zone);
  query("#fd").textContent =
    `Local delivery from $${delivery.zones[0].fee}. Minimum order $${delivery.minimum}. Free over $${delivery.freeAbove}.`;
  onCartChange({ fromStorage });
  if (!fromStorage) saveCart();
}

function editVariant(button, line) {
  const { key, product, variant } = line;
  const form = document.createElement("form");
  const select = document.createElement("select");
  select.setAttribute("aria-label", "Option for " + product.name);
  for (const [index, [name, price]] of product.options.entries()) {
    const option = new Option(
      name + " · " + (price == null ? "Price TBC" : money(price)),
      index,
      false,
      index === variant,
    );
    option.disabled = price == null;
    select.add(option);
  }
  const save = document.createElement("button");
  save.textContent = "Save";
  const cancel = document.createElement("button");
  cancel.type = "button";
  cancel.textContent = "Cancel";
  form.className = "cart-variant-form";
  form.append(select, save, cancel);
  button.after(form);
  button.hidden = true;
  select.focus();
  cancel.onclick = () => {
    form.remove();
    button.hidden = false;
    button.focus();
  };
  form.onsubmit = (event) => {
    event.preventDefault();
    const nextKey = product.id + "_" + select.value;
    const nextVariant = Number(select.value);
    changeVariant(key, product.id, nextVariant);
    renderCart();
    if (nextVariant !== variant) {
      analytics.removeItems([line], "variant_change");
      analytics.addItems([{ ...line, variant: nextVariant }], "variant_change");
    }
    query(`[data-cart-line="${nextKey}"] [data-action="variant"]`)?.focus();
  };
}

export function initCart() {
  try {
    if (loadCart(localStorage)) query("#cart-catalogue-update").hidden = false;
  } catch {
    // Some browsers block access to the localStorage property itself.
  }
  window.addEventListener("storage", (event) => {
    if (!isCartStorageEvent(event)) return;
    if (loadCart(event.storageArea)) query("#cart-catalogue-update").hidden = false;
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
    renderCart();
    if (!findZone(checkedPostcode)) analytics.deliveryFailure("out_of_area", "cart_postcode");
    else if (totalFor() < delivery.minimum) {
      analytics.deliveryFailure("below_minimum", "cart_postcode");
    }
  };
  postcode.oninput = () => {
    checkedPostcode = postcode.validity.valid ? postcode.value : "";
    renderCart();
  };
  postcode.addEventListener("invalid", () => {
    query("#postcode-result").textContent = "Enter a four-digit NZ postcode.";
    analytics.deliveryFailure("invalid_postcode", "cart_postcode");
  });
  query("#postcode-pickup").addEventListener("click", () => {
    query('[name="method"][value="pickup"]').click();
    query("#bakery").focus();
  });
  query("#remove-pickup-only").addEventListener("click", () => {
    const removed = cartLines().filter(({ product }) => product.pickupDates);
    for (const { key } of removed) removeLine(key);
    renderCart();
    analytics.removeItems(removed, "remove_pickup_only");
    const remaining = cartLines();
    if (!remaining.length) query(".cart-empty a").focus();
    else if (cartMethod(remaining) === "digital") query("#demo-check").focus();
    else query('[name="method"][value="local"]').focus();
  });
  query("#items").addEventListener("click", (event) => {
    const button = event.target.closest("[data-action]");
    const key = button?.closest("[data-cart-line]")?.dataset.cartLine;
    if (!key) return;
    const rows = cartLines();
    const index = rows.findIndex((line) => line.key === key);
    const line = rows[index];
    if (!line) return;
    const action = button.dataset.action;
    if (action === "variant") {
      editVariant(button, line);
      return;
    }
    if (action === "remove") {
      const next = rows[index + 1] || rows[index - 1];
      removeLine(key);
      renderCart();
      query("#cart-feedback").replaceChildren(line.product.name + " removed from cart.");
      analytics.removeItems([line]);
      if (next) query(`[data-cart-line="${next.key}"] [data-action="remove"]`).focus();
      else query(".cart-empty a").focus();
      return;
    }
    const delta = action === "increase" ? 1 : -1;
    adjustQuantity(key, delta);
    renderCart();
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
