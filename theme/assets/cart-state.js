// The lines of Shopify's cart, as the cart section printed them into the page.
export function cartLines() {
  return JSON.parse(document.getElementById("cart-data").textContent).map((line) => ({
    key: line.key,
    variantId: line.variantId,
    quantity: line.quantity,
    price: line.price / 100,
    ended: line.ended,
    product: {
      name: line.name,
      digital: line.giftCard,
      pickupDates: line.pickupDates ?? undefined,
    },
  }));
}

// The collection dates every preorder in the cart shares, or null if there is no preorder.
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
