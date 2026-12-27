// A stateful fake of the Shopify Ajax Cart API, written from https://shopify.dev/docs/api/ajax/reference/cart.
// It is a test double, not Shopify: it proves this storefront's logic, and live behaviour still
// has to be confirmed against a development theme.

const json = (status, body) => ({ status, body });
const cartError = (status, description) =>
  json(status, { status, message: "Cart Error", description });

export const rewenaVariants = [
  { id: 44000000000001, sku: "DB-3-0", title: "Whole", price: 1300, available: true, stock: 20 },
  {
    id: 44000000000002,
    sku: "DB-3-1",
    title: "Sandwich slice",
    price: 1300,
    available: true,
    stock: 20,
  },
  {
    id: 44000000000003,
    sku: "DB-3-2",
    title: "Toast slice",
    price: 1300,
    available: true,
    stock: 2,
  },
];

export function shopifyConfig(variants = rewenaVariants, live = [3]) {
  return {
    root: "/",
    live,
    products: [
      {
        id: 7000001,
        handle: "rewena-sourdough",
        title: "Rēwena sourdough",
        variants: variants.map(({ stock, ...variant }) => variant),
      },
    ],
  };
}

export const pickupLocations = [
  { id: "gid://shopify/Location/97202241645", name: "Daily Bread - New Lynn" },
  { id: "gid://shopify/Location/97576484973", name: "Daily Bread - Ponsonby" },
];

export function createFakeShopify(variants = rewenaVariants) {
  const store = new Map(variants.map((variant) => [variant.id, { ...variant }]));
  const state = {
    items: new Map(),
    attributes: {},
    note: "",
    requests: [],
    // overstock: "cap" adds or sets what is in stock, "error" refuses with a 422.
    changeOverstock: "cap",
    fail: null,
    // What checkout would open on. Once `deliveryLocked`, Shopify ignores changes without an error.
    delivery: { deliveryMethod: [], pickupHandle: [] },
    deliveryLocked: false,
  };

  function cart() {
    const items = [...state.items].map(([id, quantity]) => {
      const variant = store.get(id);
      return {
        key: id + ":fake",
        id,
        variant_id: id,
        quantity,
        title: "Rēwena sourdough - " + variant.title,
        sku: variant.sku,
        price: variant.price,
        final_price: variant.price,
        line_price: variant.price * quantity,
        final_line_price: variant.price * quantity,
      };
    });
    const total = items.reduce((sum, item) => sum + item.final_line_price, 0);
    return {
      token: "fake-cart-token?key=fake-key",
      note: state.note,
      attributes: state.attributes,
      item_count: items.reduce((sum, item) => sum + item.quantity, 0),
      items,
      total_price: total,
      items_subtotal_price: total,
      currency: "NZD",
    };
  }

  function setQuantity(id, quantity, mode) {
    const variant = store.get(id);
    if (!variant) return cartError(404, "Cannot find variant");
    if (quantity === 0) {
      state.items.delete(id);
      return null;
    }
    if (!variant.available || variant.stock < 1) {
      return cartError(422, "This item is sold out.");
    }
    if (quantity > variant.stock) {
      if (mode === "error")
        return cartError(422, `You can only add ${variant.stock} of this item to your cart.`);
      quantity = variant.stock;
    }
    state.items.set(id, quantity);
    return null;
  }

  function handle(method, path, body = {}) {
    state.requests.push({ method, path, body });
    if (state.fail) {
      const failure = state.fail;
      state.fail = null;
      if (failure === "network") throw new TypeError("Failed to fetch");
      return json(failure, { status: failure, message: "Failure", description: "" });
    }
    if (method === "GET" && path === "/cart.js") return json(200, cart());
    if (method !== "POST") return json(404, {});
    // The tokenless Storefront API: the pickup locations, then the cart's delivery preference.
    if (path === "/api/2026-10/graphql.json") {
      if (!body.variables) return json(200, { data: { locations: { nodes: pickupLocations } } });
      if (!state.deliveryLocked) state.delivery = body.variables.buyerIdentity.preferences.delivery;
      const buyerIdentity = { preferences: { delivery: state.delivery } };
      return json(200, {
        data: { cartBuyerIdentityUpdate: { cart: { buyerIdentity }, userErrors: [] } },
      });
    }
    if (path === "/cart/add.js") {
      for (const { id, quantity } of body.items ?? []) {
        const current = state.items.get(id) ?? 0;
        // Documented behaviour: adding more than is in stock adds the maximum available.
        const error = setQuantity(id, current + quantity, "cap");
        if (error) return error;
      }
      return json(200, { items: cart().items });
    }
    if (path === "/cart/change.js") {
      const id = Number(body.id);
      if (!state.items.has(id))
        return json(400, {
          status: "bad_request",
          message: "no valid id or line parameter",
          description: "",
        });
      const error = setQuantity(id, body.quantity, state.changeOverstock);
      return error ?? json(200, cart());
    }
    if (path === "/cart/update.js") {
      for (const [id, quantity] of Object.entries(body.updates ?? {})) {
        const error = setQuantity(Number(id), quantity, "cap");
        if (error) return error;
      }
      if (body.attributes) {
        for (const [key, value] of Object.entries(body.attributes)) {
          if (value === "") delete state.attributes[key];
          else state.attributes[key] = value;
        }
      }
      if (typeof body.note === "string") state.note = body.note;
      return json(200, cart());
    }
    return json(404, {});
  }

  // A fetch-compatible function for the client under test.
  async function fetch(url, init = {}) {
    const path = new URL(url, "https://shop.test").pathname;
    const result = handle(
      init.method ?? "GET",
      path,
      init.body ? JSON.parse(init.body) : undefined,
    );
    return { ok: result.status < 400, status: result.status, json: async () => result.body };
  }

  return { handle, fetch, state, store, cart };
}
