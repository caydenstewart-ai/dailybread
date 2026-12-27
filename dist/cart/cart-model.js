import { products, productsById, variantBySlot } from "../data/catalogue.js";
import { seasonEnded } from "../dates/season.js";
import { errorMessage } from "../checkout/shopify.js";

// The cart model owns cart lines, their identity and their limits. Views call these functions
// and never write lines directly. Saved browser data is untrusted: only quantities are read from
// it, and prices always come from the current catalogue.
export const maxLineQuantity = 99;
const storageKey = "dailybread-demo-cart-v2";
const legacyKey = "dailybread-demo-cart";
const sampleProduct = products.find((product) => product.name === "Cheese bun");
const sampleCart = new URLSearchParams(globalThis.location?.search).get("preview") === "cart";
let lines = new Map();

// Shopify mode. `useShopify` switches the model from the browser-stored demo cart to the Shopify
// cart behind the Ajax Cart API. `lines` then mirrors that cart after every request, prices come
// from the cart's own line prices, and each change is sent one at a time so quick clicks cannot
// race. Without `useShopify` every function below behaves as the original synchronous demo.
let backend = null;
let livePrices = new Map();
let liveNote = "";
let liveToken = "";
let queue = Promise.resolve();
let notice = "";

export function useShopify(client, mapping) {
  backend = { client, mapping };
}

export const isShopify = () => backend !== null;

// The customer's note as Shopify holds it, so a note from an earlier visit is kept, not erased.
export const cartNote = () => liveNote;

// Identifies the Shopify cart to the Storefront API. It is a secret: never log or show it.
export const cartToken = () => liveToken;

// A message about the last change that succeeded only in part, such as a stock limit. Read once.
export function takeNotice() {
  const text = notice;
  notice = "";
  return text;
}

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
  if (["sold-out", "price-pending"].includes(product.status) || seasonEnded(product))
    return "unavailable";
  const variant = variantBySlot(product, slot);
  if (!variant) return "unknown_variant";
  if (variant.retired) return "retired_variant";
  if (variant.unavailable) return "unavailable";
  if (!Number.isFinite(variant.price) || variant.price < 0) return "unpriced";
  return "";
}

export function isCartStorageEvent(event) {
  return (
    !sampleCart &&
    !backend &&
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
  // The Shopify cart is stored by Shopify and survives reloads and other tabs.
  if (sampleCart || backend) return true;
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
    const base = variantFor(product, slot);
    return {
      key,
      product,
      variant: slot,
      quantity,
      ...base,
      price: livePrices.get(key) ?? base.price,
    };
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
  if (backend) return shopifyAdd(id, slot, quantity);
  const issue = addQuantityIssue(id, slot, quantity);
  if (!issue) lines.set(lineKey(id, slot), (lines.get(lineKey(id, slot)) || 0) + quantity);
  return issue;
}

// Moves a line to another variant of the same product, merging with an existing line.
export function changeVariant(key, id, slot) {
  if (backend) return shopifyChangeVariant(key, id, slot);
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
  if (backend) return shopifySetQuantity(key, 0);
  lines.delete(key);
}

export function adjustQuantity(key, delta) {
  if (backend) return shopifySetQuantity(key, null, delta);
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

// ---- Shopify mode ----------------------------------------------------------------------------

function run(operation) {
  const result = queue.then(operation);
  queue = result.catch(() => {});
  return result;
}

// Mirrors a Shopify cart. Lines for variants this storefront cannot map or sell are returned so
// they can be removed with a notice, never kept or guessed.
function applyCart(cart) {
  const next = new Map();
  const prices = new Map();
  const unknown = [];
  for (const item of cart.items ?? []) {
    const entry = backend.mapping.byVariantId.get(item.variant_id);
    if (!entry || lineIssue(entry.productId, entry.slot)) {
      unknown.push(item);
      continue;
    }
    const key = lineKey(entry.productId, entry.slot);
    next.set(key, (next.get(key) ?? 0) + item.quantity);
    prices.set(key, item.final_price / 100);
  }
  lines = next;
  livePrices = prices;
  liveNote = cart.note ?? "";
  liveToken = cart.token ?? "";
  return unknown;
}

// Reads the Shopify cart and returns how many lines were removed because they cannot be sold.
async function pull() {
  let unknown = applyCart(await backend.client.get());
  const removed = unknown.length;
  if (removed) {
    const updates = Object.fromEntries(unknown.map((item) => [item.variant_id, 0]));
    unknown = applyCart(await backend.client.update({ updates }));
  }
  return removed;
}

// After a failed request the cart may or may not have changed. Re-read it so the page shows what
// Shopify holds, then report why.
async function failure(error) {
  try {
    await pull();
  } catch {
    // The mirror stays as it was. The message below still tells the customer something failed.
  }
  return errorMessage(error);
}

export async function loadShopifyCart() {
  const report = { retiredGiftCard: false, removed: 0, error: "" };
  try {
    report.removed = await run(pull);
  } catch (error) {
    report.error = errorMessage(error);
  }
  return report;
}

export const cartSignature = () =>
  JSON.stringify([...lines].map(([key, quantity]) => [key, quantity, livePrices.get(key)]));

function stockIssue(key, wanted) {
  const got = lines.get(key) ?? 0;
  return got < wanted
    ? `Only ${got} of this option ${got === 1 ? "is" : "are"} available, so your cart has ${got}.`
    : "";
}

function shopifyAdd(id, slot, quantity) {
  return run(async () => {
    const issue = addQuantityIssue(id, slot, quantity);
    if (issue) return issue;
    const key = lineKey(id, slot);
    const before = lines.get(key) ?? 0;
    try {
      await backend.client.add(backend.mapping.bySlot.get(key).variantId, quantity);
      await pull();
    } catch (error) {
      return failure(error);
    }
    // Shopify adds what is in stock instead of failing. Never let that pass unnoticed.
    const short = stockIssue(key, before + quantity);
    if ((lines.get(key) ?? 0) <= before) return short || "No more of this option can be added.";
    notice = short;
    return "";
  });
}

// `wanted` is the new quantity, or null to change the current one by `delta`. The current
// quantity is read when the request runs, not when it was queued, so quick clicks all count.
function shopifySetQuantity(key, wanted, delta = 0) {
  return run(async () => {
    const parsed = parseLineKey(key);
    if (!parsed || !lines.has(key)) return unavailableMessage;
    wanted ??= lines.get(key) + delta;
    const issue = wanted === 0 ? "" : quantityIssue(wanted);
    if (issue) return issue;
    try {
      await backend.client.change(backend.mapping.bySlot.get(key).variantId, wanted);
      await pull();
    } catch (error) {
      return failure(error);
    }
    return wanted ? stockIssue(key, wanted) : "";
  });
}

// Shopify has no variant swap, so this adds the new variant, checks that all of the quantity
// arrived, then removes the old one. A refusal or a stock shortfall at the first step leaves the
// cart as it was, and a failure at the last step leaves both lines, never neither.
function shopifyChangeVariant(key, id, slot) {
  return run(async () => {
    const next = lineKey(id, slot);
    const current = lines.get(key);
    if (current === undefined || parseLineKey(key)?.productId !== id) return unavailableMessage;
    if (next === key) return "";
    if (lineIssue(id, slot)) return "This option is unavailable to order. Try another option.";
    const before = lines.get(next) ?? 0;
    const issue = quantityIssue(before + current);
    if (issue) return issue;
    const { mapping, client } = backend;
    const added = mapping.bySlot.get(next).variantId;
    try {
      await client.add(added, current);
      await pull();
      const got = (lines.get(next) ?? 0) - before;
      if (got < current) {
        // Shopify added only what is in stock. Put it back rather than split the order.
        await client.change(added, before);
        await pull();
        return `Only ${got + before} of that option ${got + before === 1 ? "is" : "are"} available. Reduce the quantity before changing the option.`;
      }
      await client.change(mapping.bySlot.get(key).variantId, 0);
      await pull();
    } catch (error) {
      return failure(error);
    }
    return "";
  });
}

// Writes the fulfilment choice and order notes to the cart so they reach the order. Shopify
// stores them but does not enforce them.
export function saveCheckoutDetails({ attributes, note }) {
  // Either part may be left out: update.js changes only what it is sent.
  return run(async () => {
    try {
      await backend.client.update({ attributes, note });
      return "";
    } catch (error) {
      return errorMessage(error);
    }
  });
}

export const checkoutUrl = () => backend.client.root + "checkout";
export const refreshShopifyCart = () => run(pull);
