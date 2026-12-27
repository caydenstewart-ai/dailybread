// The pickup or delivery request saved on the Shopify cart for staff. Same wording as
// dist/shop/shopify.js (tests/theme-cart.test.mjs checks they agree).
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
