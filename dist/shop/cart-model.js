import { products, productsById } from "../catalogue.js";

export const maxLineQuantity = 99;
const storageKey = "dailybread-demo-cart-v2";
const legacyKey = "dailybread-demo-cart";
const sampleProduct = products.find((product) => product.name === "Cheese bun");
let lines = {};
const sampleCart = new URLSearchParams(globalThis.location?.search).get("preview") === "cart";

export function variantFor(product, index = 0) {
  const option = product.options?.[index];
  return option ? { label: option[0], price: option[1] } : { label: "", price: product.price };
}

export function isCartStorageEvent(event) {
  return (
    !sampleCart &&
    event.storageArea === globalThis.localStorage &&
    (event.key === storageKey || event.key === legacyKey || event.key === null)
  );
}

export function loadCart(storage) {
  if (sampleCart) {
    lines[sampleProduct.id + "_0"] = 1;
    return false;
  }
  let retiredGiftCard = false;
  try {
    const active = storage.getItem(storageKey);
    const saved = JSON.parse(active ?? storage.getItem(legacyKey) ?? "{}");
    const nextLines = {};
    for (const [key, quantity] of Object.entries(saved || {})) {
      if (!/^\d+_\d+$/.test(key) || !Number.isInteger(quantity) || quantity < 1) continue;
      const [id, index] = key.split("_").map(Number);
      const product = productsById[id];
      if (!product || ["sold-out", "price-pending"].includes(product.status)) continue;
      if (active === null && product.name === "Daily Bread Gift Card" && index === 3) {
        retiredGiftCard = true;
        continue;
      }
      if (product.options ? product.options[index]?.[1] == null : index !== 0) continue;
      nextLines[key] = Math.min(maxLineQuantity, quantity);
    }
    lines = nextLines;
  } catch {
    // Storage may be unavailable or contain data from an older preview.
  }
  return retiredGiftCard;
}

export function saveCart() {
  if (sampleCart) return true;
  try {
    localStorage.setItem(storageKey, JSON.stringify(lines));
    return true;
  } catch {
    return false;
  }
}

export function cartLines() {
  return Object.entries(lines).map(([key, quantity]) => {
    const [id, variant] = key.split("_").map(Number);
    const product = productsById[id];
    return { key, product, variant, quantity, ...variantFor(product, variant) };
  });
}

export function quantityIssue(quantity) {
  if (!Number.isInteger(quantity) || quantity < 1) return "Choose a whole quantity of 1 or more.";
  if (quantity > maxLineQuantity)
    return "You can add up to " + maxLineQuantity + " of each item per option.";
  return "";
}

export function addQuantityIssue(id, variant, quantity) {
  return quantityIssue(quantity) || quantityIssue((lines[id + "_" + variant] || 0) + quantity);
}

export function addLine(id, variant, quantity) {
  const key = id + "_" + variant;
  lines[key] = (lines[key] || 0) + quantity;
}

export function changeVariant(key, id, variant) {
  const next = id + "_" + variant;
  if (next === key) return "";
  const quantity = (lines[next] || 0) + lines[key];
  const issue = quantityIssue(quantity);
  if (issue) return issue;
  lines[next] = quantity;
  delete lines[key];
  return "";
}

export function removeLine(key) {
  delete lines[key];
}

export function adjustQuantity(key, delta) {
  const quantity = lines[key] + delta;
  const issue = quantityIssue(quantity);
  if (!issue) lines[key] = quantity;
  return issue;
}

export function cartPickupDates(entries = cartLines()) {
  const limits = entries.map(({ product }) => product.pickupDates).filter(Boolean);
  return limits.reduce(
    (shared, dates) => (shared ? shared.filter((date) => dates.includes(date)) : dates),
    null,
  );
}

export function totalFor(entries = cartLines()) {
  return entries.reduce((amount, { price, quantity }) => amount + price * quantity, 0);
}
