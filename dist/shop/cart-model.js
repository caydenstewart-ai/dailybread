import { products, productsById, variantBySlot } from "../catalogue.js";

// The cart model owns cart lines, their identity and their limits. Views call these functions
// and never write lines directly. Saved browser data is untrusted: only quantities are read from
// it, and prices always come from the current catalogue.
export const maxLineQuantity = 99;
const storageKey = "dailybread-demo-cart-v2";
const legacyKey = "dailybread-demo-cart";
const sampleProduct = products.find((product) => product.name === "Cheese bun");
const sampleCart = new URLSearchParams(globalThis.location?.search).get("preview") === "cart";
let lines = new Map();

// The one cart line identity. Keys are `<productId>_<slot>` in canonical decimal form, so two
// spellings of the same product and variant (such as `4_0` and `4_00`) can never be two lines.
export function lineKey(productId, slot) {
  const valid = (value) => Number.isSafeInteger(value) && value >= 0;
  return valid(productId) && valid(slot) ? productId + "_" + slot : "";
}

export function parseLineKey(key) {
  const match = typeof key === "string" && /^(0|[1-9]\d{0,5})_(0|[1-9]\d{0,2})$/.exec(key);
  return match ? { productId: Number(match[1]), slot: Number(match[2]) } : null;
}

export function variantFor(product, slot = 0) {
  const variant = product && variantBySlot(product, slot);
  return variant
    ? { variantId: variant.id, label: variant.label, price: variant.price ?? null }
    : { variantId: "", label: "", price: null };
}

// Why a product and variant cannot be in the cart, as a stable reason code, or "" if it can.
export function lineIssue(productId, slot) {
  const product = productsById[productId];
  if (!product || lineKey(productId, slot) === "") return "unknown_product";
  if (["sold-out", "price-pending"].includes(product.status)) return "unavailable";
  const variant = variantBySlot(product, slot);
  if (!variant) return "unknown_variant";
  if (variant.retired) return "retired_variant";
  if (!Number.isFinite(variant.price) || variant.price < 0) return "unpriced";
  return "";
}

export function isCartStorageEvent(event) {
  return (
    !sampleCart &&
    event.storageArea === globalThis.localStorage &&
    (event.key === storageKey || event.key === legacyKey || event.key === null)
  );
}

// Restores the saved cart. Returns what changed so the customer can be told:
// `retiredGiftCard` for the withdrawn original gift card value, `removed` for any other saved
// line that is no longer valid. A capped quantity is not reported: the cap is shown in the cart.
export function loadCart(storage) {
  const report = { retiredGiftCard: false, removed: 0 };
  if (sampleCart) {
    lines = new Map([[lineKey(sampleProduct.id, 0), 1]]);
    return report;
  }
  let saved;
  let active = null;
  try {
    active = storage.getItem(storageKey);
    saved = JSON.parse(active ?? storage.getItem(legacyKey) ?? "{}");
  } catch {
    // Storage may be unavailable or contain data from an older preview. Keep the current cart.
    return report;
  }
  const next = new Map();
  if (saved && typeof saved === "object" && !Array.isArray(saved)) {
    for (const [key, quantity] of Object.entries(saved)) {
      const parsed = parseLineKey(key);
      if (active === null && parsed?.productId === 39 && parsed.slot === 3) {
        // The original format's gift card slot 3 was withdrawn. Never reinterpret it.
        report.retiredGiftCard = true;
        continue;
      }
      if (
        !parsed ||
        lineIssue(parsed.productId, parsed.slot) ||
        !Number.isInteger(quantity) ||
        quantity < 1
      ) {
        report.removed++;
        continue;
      }
      next.set(key, Math.min(maxLineQuantity, quantity));
    }
  }
  lines = next;
  return report;
}

export function saveCart() {
  if (sampleCart) return true;
  try {
    localStorage.setItem(storageKey, JSON.stringify(Object.fromEntries(lines)));
    return true;
  } catch {
    return false;
  }
}

export function cartLines() {
  return [...lines].map(([key, quantity]) => {
    const { productId, slot } = parseLineKey(key);
    const product = productsById[productId];
    return { key, product, variant: slot, quantity, ...variantFor(product, slot) };
  });
}

export function quantityIssue(quantity) {
  if (!Number.isInteger(quantity) || quantity < 1) return "Choose a whole quantity of 1 or more.";
  if (quantity > maxLineQuantity)
    return "You can add up to " + maxLineQuantity + " of each item per option.";
  return "";
}

const unavailableMessage = "This item isn’t available to order.";

export function addQuantityIssue(id, slot, quantity) {
  if (lineIssue(id, slot)) return unavailableMessage;
  return quantityIssue(quantity) || quantityIssue((lines.get(lineKey(id, slot)) || 0) + quantity);
}

// Adds to a line. Returns "" on success, or the reason nothing changed.
export function addLine(id, slot, quantity) {
  const issue = addQuantityIssue(id, slot, quantity);
  if (!issue) lines.set(lineKey(id, slot), (lines.get(lineKey(id, slot)) || 0) + quantity);
  return issue;
}

// Moves a line to another variant of the same product, merging with an existing line.
export function changeVariant(key, id, slot) {
  const next = lineKey(id, slot);
  const current = lines.get(key);
  if (current === undefined || parseLineKey(key)?.productId !== id) return unavailableMessage;
  if (next === key) return "";
  if (lineIssue(id, slot)) return "This option is unavailable to order. Try another option.";
  const quantity = (lines.get(next) || 0) + current;
  const issue = quantityIssue(quantity);
  if (issue) return issue;
  lines.set(next, quantity);
  lines.delete(key);
  return "";
}

export function removeLine(key) {
  lines.delete(key);
}

export function adjustQuantity(key, delta) {
  if (!lines.has(key)) return unavailableMessage;
  const quantity = lines.get(key) + delta;
  const issue = quantityIssue(quantity);
  if (!issue) lines.set(key, quantity);
  return issue;
}

export function cartPickupDates(entries = cartLines()) {
  const limits = entries.map(({ product }) => product.pickupDates).filter(Boolean);
  return limits.reduce(
    (shared, dates) => (shared ? shared.filter((date) => dates.includes(date)) : dates),
    null,
  );
}

// Money is summed in whole cents so prices such as $25.99 add up exactly.
export const toCents = (dollars) => Math.round(dollars * 100);

export function totalFor(entries = cartLines()) {
  return entries.reduce((cents, { price, quantity }) => cents + toCents(price) * quantity, 0) / 100;
}
