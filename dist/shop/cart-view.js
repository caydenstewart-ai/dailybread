import { delivery } from "../data/business.js";
import { escapeHtml, money, query } from "../ui.js";
import {
  adjustQuantity,
  cartLines,
  cartPickupDates,
  changeVariant,
  loadCart,
  removeLine,
  saveCart,
  totalFor,
} from "./cart-model.js";
import { deliveryQuote, feeFor, findZone } from "./delivery.js";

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
  for (const input of methods()) {
    input.disabled = pickupOnly && input.value !== "pickup";
    if (pickupOnly && input.value === "pickup") input.checked = true;
  }
  query(".methods").hidden = method === "digital";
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
  const edit =
    product.options?.length > 1
      ? `<button class="variant-edit" type="button" data-action="variant">Edit</button>`
      : "";
  const variant = label ? `<small>${escapeHtml(label)} ${edit}</small>` : "";
  return `<div class="ci" data-cart-line="${key}"><div class="cart-photo">${photo ? `<img src="${escapeHtml(photo)}" alt="">` : ""}</div><div class="cart-product"><strong>${name}</strong>${variant}<button data-action="remove" class="remove-item" aria-label="Remove ${name} from cart" title="Remove from cart"><svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M4 7h16M9 7V4h6v3M6 7l1 14h10l1-14M10 10v7m4-7v7"/></svg></button></div><div class="sheet-qty"><button ${quantity === 1 ? "disabled" : ""} aria-label="Decrease quantity" data-action="decrease">−</button><span>${quantity}</span><button aria-label="Increase quantity" data-action="increase">+</button></div><strong class="line-price">${money(price * quantity)}</strong></div>`;
}

export function renderCart() {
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
  onCartChange();
  saveCart();
}

function editVariant(button, { key, product, variant }) {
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
    changeVariant(key, product.id, select.value);
    renderCart();
  };
}

export function initCart() {
  try {
    if (loadCart(localStorage)) query("#cart-catalogue-update").hidden = false;
  } catch {
    // Some browsers block access to the localStorage property itself.
  }
  query(".methods").addEventListener("change", renderCart);
  const postcode = query("#postcode-form input");
  postcode.form.onsubmit = (event) => {
    event.preventDefault();
    checkedPostcode = postcode.value;
    renderCart();
  };
  postcode.oninput = () => {
    checkedPostcode = postcode.validity.valid ? postcode.value : "";
    renderCart();
  };
  postcode.addEventListener("invalid", () => {
    query("#postcode-result").textContent = "Enter a four-digit NZ postcode.";
  });
  query("#postcode-pickup").addEventListener("click", () => {
    query('[name="method"][value="pickup"]').click();
    query("#bakery").focus();
  });
  query("#items").addEventListener("click", (event) => {
    const button = event.target.closest("[data-action]");
    const key = button?.closest("[data-cart-line]")?.dataset.cartLine;
    if (!key) return;
    const action = button.dataset.action;
    if (action === "variant") {
      editVariant(
        button,
        cartLines().find((line) => line.key === key),
      );
      return;
    }
    if (action === "remove") removeLine(key);
    else adjustQuantity(key, action === "increase" ? 1 : -1);
    renderCart();
  });
  renderCart();
}

export function connectPickup({ getBakeryName, refreshCartPickup }) {
  pickupName = getBakeryName;
  onCartChange = refreshCartPickup;
}
