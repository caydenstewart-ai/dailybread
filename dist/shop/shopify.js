import { variantsOf } from "../catalogue.js";

// Shopify adapter. It has no DOM access. Inside a Shopify theme the Liquid snippet
// `db-shopify-data` publishes `window.dbShopify`; without it the storefront stays the static
// demo. Shopify is authoritative for prices, availability and the cart. The catalogue keeps
// the product identity, copy and photography. Anything that cannot be matched exactly fails
// closed: it is unavailable to order, never guessed from a label or a price.

export const shopifyConfig = (scope = globalThis) => scope.dbShopify ?? null;

const skuPattern = /^DB-(\d+)-(\d+)$/;
const defaultTitle = "Default Title";
const sameText = (left, right) =>
  String(left ?? "")
    .normalize("NFC")
    .trim()
    .toLowerCase() ===
  String(right ?? "")
    .normalize("NFC")
    .trim()
    .toLowerCase();

// Matches Shopify variants to catalogue variants by SKU `DB-<productId>-<slot>`, which is the
// permanent catalogue identity. The Shopify variant title must also equal the catalogue label.
// Returns lookups in both directions plus a list of problems for every variant left unmapped.
export function buildMapping(config, catalogue) {
  const byVariantId = new Map();
  const bySlot = new Map();
  const problems = [];
  const byId = new Map(catalogue.map((product) => [product.id, product]));
  // Seasonal preorders (limited pickup dates) and gift cards have rules the Shopify cart cannot
  // enforce yet, so listing them in the theme setting never makes them purchasable.
  const live = new Set(
    (config.live ?? []).map(Number).filter((id) => {
      const product = byId.get(id);
      const allowed = product && !product.pickupDates && !product.digital;
      if (!allowed) problems.push(`Product ${id} is restricted or unknown and stays unavailable.`);
      return allowed;
    }),
  );
  if (config.truncated) {
    // Shopify listed only part of the catalogue, so nothing can be trusted to be complete.
    problems.push("Shopify product list was truncated.");
    return { byVariantId, bySlot, problems, live };
  }
  for (const shopifyProduct of config.products ?? []) {
    for (const variant of shopifyProduct.variants ?? []) {
      const match = skuPattern.exec(variant.sku ?? "");
      if (!match) {
        problems.push(`Variant ${variant.id} has no Daily Bread SKU.`);
        continue;
      }
      const productId = Number(match[1]);
      const slot = Number(match[2]);
      if (!live.has(productId)) continue;
      const product = byId.get(productId);
      const expected = product && variantsOf(product).find((option) => option.slot === slot);
      const key = productId + "_" + slot;
      if (!expected || expected.retired) {
        problems.push(`SKU ${variant.sku} matches no current catalogue variant.`);
      } else if (!sameText(variant.title, expected.label || defaultTitle)) {
        problems.push(
          `SKU ${variant.sku} is titled "${variant.title}", expected "${expected.label}".`,
        );
      } else if (!Number.isSafeInteger(variant.price) || variant.price < 0) {
        problems.push(`SKU ${variant.sku} has no valid price.`);
      } else if (bySlot.has(key) || byVariantId.has(variant.id)) {
        // Never choose between two candidates. Both stay unavailable.
        problems.push(`SKU ${variant.sku} is duplicated.`);
        const first = bySlot.get(key);
        if (first) byVariantId.delete(first.variantId);
        bySlot.set(key, { duplicate: true });
      } else {
        const entry = {
          variantId: variant.id,
          productId,
          slot,
          price: variant.price / 100,
          available: variant.available === true,
        };
        bySlot.set(key, entry);
        byVariantId.set(variant.id, entry);
      }
    }
  }
  return { byVariantId, bySlot, problems, live };
}

// Overlays Shopify's price and availability on the catalogue in place. Products that are not
// live yet become unavailable ("Price TBC"). Returns the number of price differences found.
export function applyShopifyData(catalogue, mapping) {
  let priceDifferences = 0;
  for (const product of catalogue) {
    if (!mapping.live.has(product.id)) {
      product.status = "price-pending";
      continue;
    }
    for (const variant of variantsOf(product)) {
      const entry = mapping.bySlot.get(product.id + "_" + variant.slot);
      if (variant.retired) continue;
      if (!entry || entry.duplicate) {
        variant.unavailable = true;
        continue;
      }
      if (variant.price !== entry.price) priceDifferences++;
      variant.price = entry.price;
      variant.unavailable = !entry.available;
      if (!product.options) product.price = entry.price;
    }
    const listed = variantsOf(product).filter((variant) => !variant.retired);
    const open = listed.filter((variant) => !variant.unavailable);
    if (!open.length) product.status = "sold-out";
    else if (product.status === "sold-out" || product.status === "price-pending")
      delete product.status;
    if (product.options && open.length) product.price = Math.min(...open.map((v) => v.price));
  }
  return priceDifferences;
}

export class ShopifyError extends Error {
  constructor(message, { kind = "request", status = 0, description = "" } = {}) {
    super(message);
    this.kind = kind;
    this.status = status;
    this.description = description;
  }
}

// The customer-facing text for a failed request. Shopify's own 422 description (for example
// stock limits) is plain customer language, so it is shown as is.
export function errorMessage(error) {
  if (error?.kind === "network")
    return "We couldn’t reach the shop. Check your connection and try again.";
  if (error?.kind === "timeout") return "The shop took too long to respond. Try again.";
  if (error?.status === 429) return "Too many requests. Wait a moment and try again.";
  if (error?.status === 422 && error.description) return error.description;
  return "Something went wrong updating your cart. Try again.";
}

// Ajax Cart API client: https://shopify.dev/docs/api/ajax/reference/cart
export function createCartClient({ fetch = globalThis.fetch, root = "/", timeoutMs = 15000 } = {}) {
  async function call(path, body) {
    const controller = new globalThis.AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    let response;
    try {
      response = await fetch(root + path, {
        method: body ? "POST" : "GET",
        headers: {
          Accept: "application/json",
          ...(body ? { "Content-Type": "application/json" } : {}),
        },
        body: body ? JSON.stringify(body) : undefined,
        cache: "no-store",
        credentials: "same-origin",
        signal: controller.signal,
      });
    } catch (error) {
      throw new ShopifyError("Request failed", {
        kind: error?.name === "AbortError" ? "timeout" : "network",
      });
    } finally {
      clearTimeout(timer);
    }
    const data = await response.json().catch(() => null);
    if (!response.ok) {
      throw new ShopifyError(data?.message ?? "Request failed", {
        status: response.status,
        description: typeof data?.description === "string" ? data.description : "",
      });
    }
    if (!data || typeof data !== "object")
      throw new ShopifyError("Unreadable response", { status: response.status });
    return data;
  }
  return {
    root,
    get: () => call("cart.js"),
    add: (id, quantity) => call("cart/add.js", { items: [{ id, quantity }] }),
    change: (id, quantity) => call("cart/change.js", { id: String(id), quantity }),
    update: (body) => call("cart/update.js", body),
  };
}

// Cart attributes and the note travel with the order for staff to read. They are information
// only: Shopify does not validate them, so fulfilment rules need checkout validation or
// shipping and pickup configuration of their own. Unused keys are sent empty so stale values
// from an earlier choice are cleared.
export const attributeKeys = [
  "Fulfilment",
  "Pickup location",
  "Requested date",
  "Delivery postcode",
];

// The note is the most visible place on a Shopify order (admin Notes, packing slips), so the
// fulfilment request is repeated there under a marked block. The customer's own text stays above
// it and is what the cart's notes box shows; the block is rebuilt at every checkout.
const noteMarker = "— Daily Bread fulfilment request (not confirmed by Shopify) —";

export function fulfilmentSummary({ method, bakery = "", date = "", postcode = "" }) {
  return (
    {
      pickup: `Pickup at ${bakery}, requested date ${date}`,
      local: `Local delivery to ${postcode}, requested date ${date}`,
      shipping: `Nationwide shipping, requested dispatch date ${date}`,
    }[method] ?? ""
  );
}

export function customerNote(note = "") {
  return note.split(noteMarker)[0].trim();
}

export function composeNote(customer, summary) {
  return [customer.trim(), summary && `${noteMarker}\n${summary}`].filter(Boolean).join("\n\n");
}

export function checkoutAttributes({ method, bakery = "", date = "", postcode = "" }) {
  const values = {
    pickup: { Fulfilment: "Pickup", "Pickup location": bakery, "Requested date": date },
    local: { Fulfilment: "Local delivery", "Requested date": date, "Delivery postcode": postcode },
    shipping: { Fulfilment: "Nationwide shipping", "Requested date": date },
    digital: { Fulfilment: "Gift card by email" },
  }[method];
  if (!values) throw new Error("Unknown fulfilment method " + method);
  return Object.fromEntries(attributeKeys.map((key) => [key, values[key] ?? ""]));
}
