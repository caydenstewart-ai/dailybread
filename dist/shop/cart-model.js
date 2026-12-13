import { products, productsById } from "../catalogue.js";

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
      nextLines[key] = Math.min(99, quantity);
    }
    lines = nextLines;
  } catch {
    // Storage may be unavailable or contain data from an older preview.
  }
  return retiredGiftCard;
}

export function saveCart() {
  if (sampleCart) return;
  try {
    localStorage.setItem(storageKey, JSON.stringify(lines));
  } catch {
    // The current tab can still use the cart.
  }
}

export function cartLines() {
  return Object.entries(lines).map(([key, quantity]) => {
    const [id, variant] = key.split("_").map(Number);
    const product = productsById[id];
    return { key, product, variant, quantity, ...variantFor(product, variant) };
  });
}

export function addLine(id, variant, quantity) {
  const key = id + "_" + variant;
  lines[key] = (lines[key] || 0) + quantity;
}

export function changeVariant(key, id, variant) {
  const next = id + "_" + variant;
  if (next === key) return;
  lines[next] = (lines[next] || 0) + lines[key];
  delete lines[key];
}

export function removeLine(key) {
  delete lines[key];
}

export function adjustQuantity(key, delta) {
  if (lines[key]) lines[key] = Math.max(1, lines[key] + delta);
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
