import { cartLines } from "cart-state";
import {
  cartMethod,
  connectPickup,
  getPostcode,
  setPostcode,
  updateEstimate,
  updatePostcodeResult,
} from "cart-view";
import { cleanPostcode, findZone } from "delivery";
import { checkoutAttributes, composeNote, fulfilmentSummary } from "fulfilment-note";
import { orderSummary } from "order";
import { initPickup } from "pickup";
import { schedule } from "theme-config";
import { cleanField, query } from "ui";

const root = () => window.Shopify?.routes?.root ?? "/";
const changedMessage =
  "Your cart changed, so prices or availability may differ. Check it, then choose Checkout again.";

async function request(path, body) {
  const response = await fetch(root() + path, {
    method: body ? "POST" : "GET",
    headers: { Accept: "application/json", "Content-Type": "application/json" },
    body: body && JSON.stringify(body),
    cache: "no-store",
  });
  const data = await response.json();
  if (!response.ok) throw new Error(data.description || "");
  return data;
}

const explain = (error) =>
  error instanceof Error && error.name === "Error" && error.message
    ? error.message
    : "We couldn’t reach the shop. Check your connection and try again.";

const signature = (lines) => JSON.stringify(lines.map((l) => [l.key, l.quantity, l.price]).sort());

export function initCartPage() {
  const section = query("#v-cart .cart-sheet");
  const textarea = query(".sheet-foot textarea");
  const button = query("#checkout");
  const postcode = query("#postcode-form input");

  query("#bakery").append(...Object.keys(schedule.locations).map((name) => new Option(name)));
  setPostcode(postcode.value && postcode.validity.valid ? postcode.value : "");
  const pickup = initPickup();
  connectPickup(pickup);

  function render() {
    const empty = !cartLines().length;
    for (const column of section.querySelectorAll(".sheet-head span")) column.hidden = empty;
    query("#cart-options").hidden = empty;
    updateEstimate();
    updatePostcodeResult();
    pickup.refreshCartPickup();
  }

  // Shopify renders the lines again, so their markup is only written once, in Liquid.
  async function refresh() {
    const response = await fetch(root() + "cart?section_id=" + section.dataset.sectionId, {
      cache: "no-store",
    });
    if (!response.ok) throw new TypeError("Cart unavailable");
    const next = new DOMParser().parseFromString(await response.text(), "text/html");
    for (const selector of ["#items", "#cart-data", "#tot"])
      query(selector).replaceWith(next.querySelector(selector));
    query("#n").textContent = cartLines().reduce((sum, line) => sum + line.quantity, 0);
    render();
  }

  // One change at a time, so quick clicks cannot race. The page then shows what Shopify holds.
  let busy = false;
  async function change(work) {
    if (busy) return;
    busy = true;
    query("#items").setAttribute("aria-busy", "true");
    button.disabled = true;
    let message = "";
    try {
      message = (await work()) || "";
    } catch (error) {
      message = explain(error);
    }
    try {
      await refresh();
    } catch {
      message = "We couldn’t reload your cart. Reload the page.";
    }
    query("#items").removeAttribute("aria-busy");
    button.disabled = false;
    busy = false;
    query("#cart-quantity-message").textContent = message;
  }

  const quantityOf = (cart, variantId) =>
    cart.items.reduce((sum, i) => sum + (i.variant_id === variantId ? i.quantity : 0), 0);

  async function setQuantity(line, quantity) {
    if (quantity > 99) return "You can add up to 99 of each item per option.";
    const cart = await request("cart/change.js", { id: line.key, quantity });
    const got = quantityOf(cart, line.variantId);
    if (quantity && got < quantity)
      return `Only ${got} of this option ${got === 1 ? "is" : "are"} available.`;
  }

  // Shopify cannot swap a variant, so add the new one first and only then remove the old one.
  async function changeVariant(line, variantId) {
    const before = quantityOf(await request("cart.js"), variantId);
    const cart = await request("cart/add.js", {
      items: [{ id: variantId, quantity: line.quantity }],
    }).then(() => request("cart.js"));
    const added = quantityOf(cart, variantId) - before;
    if (added < line.quantity) {
      await request("cart/change.js", { id: String(variantId), quantity: before });
      return `Only ${before + added} of that option are available. Reduce the quantity before changing the option.`;
    }
    await request("cart/change.js", { id: line.key, quantity: 0 });
  }

  const lineFor = (element) => {
    const key = element.closest("[data-cart-line]")?.dataset.cartLine;
    return cartLines().find((line) => line.key === key);
  };

  section.addEventListener("click", (event) => {
    const control = event.target.closest("[data-action]");
    const line = control && lineFor(control);
    if (!line) return;
    const action = control.dataset.action;
    const row = control.closest("[data-cart-line]");
    if (action === "variant" || action === "cancel") {
      const form = row.querySelector(".cart-variant-form");
      const open = action === "variant";
      form.hidden = !open;
      const edit = row.querySelector('[data-action="variant"]');
      edit.hidden = open;
      (open ? form.querySelector("select") : edit).focus();
    } else if (action === "save") {
      const next = Number(row.querySelector(".cart-variant-form select").value);
      if (next !== line.variantId) change(() => changeVariant(line, next));
    } else {
      const quantity = action === "remove" ? 0 : line.quantity + (action === "increase" ? 1 : -1);
      change(() => setQuantity(line, quantity));
    }
  });

  query("#remove-pickup-only").addEventListener("click", () =>
    change(async () => {
      for (const line of cartLines().filter(({ product }) => product.pickupDates))
        await request("cart/change.js", { id: line.key, quantity: 0 });
    }),
  );

  query(".methods").addEventListener("change", render);
  postcode.form.addEventListener("submit", (event) => {
    event.preventDefault();
    setPostcode(postcode.value);
    updatePostcodeResult();
  });
  postcode.addEventListener("input", () => {
    cleanField(postcode, cleanPostcode);
    postcode.removeAttribute("aria-invalid");
    setPostcode(postcode.validity.valid ? postcode.value : "");
    updatePostcodeResult();
  });
  postcode.addEventListener("invalid", () => {
    postcode.setAttribute("aria-invalid", "true");
    query("#postcode-result").textContent = "Enter a four-digit NZ postcode.";
  });
  query("#postcode-pickup").addEventListener("click", () => {
    query('[name="method"][value="pickup"]').click();
    query("#bakery").focus();
  });
  textarea.addEventListener("change", () =>
    // Keep the note on the cart as it is typed. Checkout saves it again.
    request("cart/update.js", { note: textarea.value.trim() }).catch(() => {}),
  );

  function fail(text) {
    query("#checkout-error").textContent = text;
    query("#checkout-error").hidden = !text;
  }

  function validLocalDelivery(order) {
    const input = query("#postcode-form input");
    if (!input.validity.valid || getPostcode() !== input.value) {
      input.focus();
      input.reportValidity();
      return false;
    }
    if (order.deliveryProblem || !findZone(input.value)) {
      query("#postcode-pickup").focus();
      return false;
    }
    return true;
  }

  button.addEventListener("click", async () => {
    pickup.refreshDates();
    const entries = cartLines();
    if (!entries.length || busy) return;
    fail("");
    if (entries.some((line) => line.ended))
      return fail("A seasonal item in your cart has finished for the year. Remove it to continue.");
    if (entries.some((line) => !line.price))
      return fail("An item in your cart has no price yet. Remove it to continue.");
    const method = cartMethod(entries);
    const order = orderSummary(entries, { method, postcode: getPostcode() });
    if (method === "pickup" && !pickup.validate()) return;
    if (method === "local" && !validLocalDelivery(order)) return;
    if (["local", "shipping"].includes(method) && !pickup.validateDeliveryDate(method)) return;
    const choice = method === "digital" ? {} : pickup.selection(method);
    const details = { method, bakery: choice.bakery, date: choice.date, postcode: getPostcode() };

    const label = button.textContent;
    button.disabled = true;
    button.setAttribute("aria-busy", "true");
    button.textContent = "Going to checkout…";
    try {
      // Re-read the cart so a change made elsewhere is shown before anything is charged.
      const cart = await request("cart.js");
      const current = cart.items.map((i) => ({
        key: i.key,
        quantity: i.quantity,
        price: i.final_price / 100,
      }));
      if (signature(current) !== signature(entries)) {
        await refresh();
        query("#cart-quantity-message").textContent = changedMessage;
      } else {
        await request("cart/update.js", {
          attributes: checkoutAttributes(details),
          note: composeNote(textarea.value, fulfilmentSummary(details)),
        });
        location.assign(root() + "checkout");
      }
    } catch (error) {
      fail(explain(error));
    }
    button.disabled = false;
    button.removeAttribute("aria-busy");
    button.textContent = label;
  });

  // The cart may have changed in another tab, or this page may come from the back button.
  window.addEventListener("pageshow", (event) => event.persisted && change(async () => {}));
  render();
  button.hidden = false;
}
