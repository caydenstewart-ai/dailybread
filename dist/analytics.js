import { schedule } from "./bakery-schedule.js";
import { collections, products, productsById } from "./catalogue.js";
import { cafeMenus } from "./data/menus.js";
import { variantFor } from "./shop/cart-model.js";
import { normalizeSearch } from "./ui.js";

const pages = new Set([
  "home",
  "product",
  "search",
  "cart",
  "menu",
  "locations",
  "catering",
  "delivery",
  "about",
  "account",
  "careers",
  "contact",
  "faq",
  "wholesale",
  "holiday-hours",
  ...Object.keys(collections),
]);
const searchTerms = new Map(
  [
    ...products.map(({ name }) => name),
    ...Object.values(collections).filter((name) => name !== "All"),
  ].map((name) => [normalizeSearch(name), name]),
);
const fulfilmentMethods = {
  pickup: "pickup",
  local: "local_delivery",
  shipping: "nationwide_shipping",
  digital: "digital",
};

function commerce(lines) {
  const items = lines.flatMap(({ product, variant, quantity }) => {
    const catalogueItem = Number.isSafeInteger(product?.id) && productsById[product.id];
    if (!catalogueItem || !Number.isSafeInteger(quantity) || quantity < 1) return [];
    if (
      !Number.isSafeInteger(variant) ||
      variant < 0 ||
      (catalogueItem.options ? !catalogueItem.options[variant] : variant !== 0)
    )
      return [];
    const { price, label } = variantFor(catalogueItem, variant);
    return [
      {
        item_id: String(catalogueItem.id),
        item_name: catalogueItem.name,
        item_category: catalogueItem.category,
        ...(label && { item_variant: label }),
        ...(Number.isFinite(price) && { price }),
        quantity,
      },
    ];
  });
  const cents = items.reduce(
    (sum, { price, quantity }) => sum + Math.round((price ?? 0) * 100) * quantity,
    0,
  );
  return items.length && items.every(({ price }) => price !== undefined)
    ? { currency: "NZD", value: cents / 100, items }
    : { items };
}

export function createAnalytics({ debug = false, send, hasConsent = () => false } = {}) {
  let lastCheckout = "";

  function emit(name, params) {
    if (debug) {
      console.info("[Daily Bread analytics]", name, params);
      return true;
    }
    if (!send) return false;
    try {
      if (hasConsent() !== true) return false;
      Promise.resolve(send({ name, params })).catch(() => {});
      return true;
    } catch {
      // A consent provider or analytics adapter failure cannot interrupt the storefront.
      return false;
    }
  }

  function cartChange(name, lines, action) {
    if (!debug && !send) return;
    const params = commerce(lines);
    if (!params.items.length) return;
    lastCheckout = "";
    emit(name, { ...params, cart_action: action });
  }

  return {
    pageView(page, productId) {
      if (!pages.has(page)) return;
      if (page === "product" && (!Number.isSafeInteger(productId) || !productsById[productId]))
        return;
      const path =
        page === "home"
          ? "/"
          : page === "holiday-hours"
            ? "/holiday-hours"
            : page === "product"
              ? "/#p-" + productId
              : "/#" + page;
      emit("page_view", { page_path: path, page_name: page });
    },

    productView(product) {
      if (!debug && !send) return;
      const params = commerce([{ product, variant: 0, quantity: 1 }]);
      if (params.items.length) emit("view_item", params);
    },

    productSearch(term, resultCount, surface) {
      if (
        (!debug && !send) ||
        !["results", "suggestion"].includes(surface) ||
        !Number.isInteger(resultCount) ||
        resultCount < 0 ||
        resultCount > products.length
      )
        return;
      // Only values owned by the catalogue can leave this boundary.
      const params = {
        search_term: searchTerms.get(normalizeSearch(term)) ?? "(unclassified)",
        result_count: resultCount,
        search_surface: surface,
      };
      emit("search", params);
      if (resultCount === 0) emit("search_no_results", params);
    },

    addItems(lines, action = "add") {
      if (["add", "quantity_change", "variant_change"].includes(action)) {
        cartChange("add_to_cart", lines, action);
      }
    },

    removeItems(lines, action = "remove") {
      if (["remove", "quantity_change", "variant_change", "remove_pickup_only"].includes(action)) {
        cartChange("remove_from_cart", lines, action);
      }
    },

    cartView(lines) {
      if (!debug && !send) return;
      const params = commerce(lines);
      emit("view_cart", { ...params, cart_state: params.items.length ? "populated" : "empty" });
    },

    beginDemoCheckout(lines, method) {
      if ((!debug && !send) || !Object.hasOwn(fulfilmentMethods, method)) return;
      const params = commerce(lines);
      if (!params.items.length) return;
      const key = JSON.stringify([
        method,
        params.items
          .map(({ item_id, item_variant, quantity }) => [item_id, item_variant, quantity])
          .sort(),
      ]);
      if (key === lastCheckout) return;
      if (
        emit("begin_checkout", {
          ...params,
          fulfilment_method: fulfilmentMethods[method],
          checkout_stage: "demo_review",
        })
      )
        lastCheckout = key;
    },

    selectFulfilment(method) {
      if (Object.hasOwn(fulfilmentMethods, method)) {
        emit("select_fulfilment_method", { fulfilment_method: fulfilmentMethods[method] });
      }
    },

    selectBakery(name, source) {
      if (
        Object.hasOwn(schedule.locations, name) &&
        ["cart", "product", "availability_hint", "holiday_hours"].includes(source)
      ) {
        emit("select_bakery", { bakery_location: name, event_source: source });
      }
    },

    deliveryFailure(reason, source) {
      if (
        ["invalid_postcode", "out_of_area", "below_minimum"].includes(reason) &&
        ["delivery_page", "cart_postcode", "order_review"].includes(source)
      ) {
        emit("delivery_eligibility_failure", { failure_reason: reason, event_source: source });
      }
    },

    cateringClick(destination) {
      if (["catering_page", "ordering_provider", "enquiry"].includes(destination)) {
        emit("catering_link_click", { link_destination: destination });
      }
    },

    menuView(menu) {
      if (Object.hasOwn(cafeMenus, menu)) emit("menu_view", { menu_name: cafeMenus[menu].name });
    },

    directionClick(name, source) {
      if (
        Object.hasOwn(schedule.locations, name) &&
        ["menu", "locations", "footer", "cart"].includes(source)
      ) {
        emit("store_directions_click", { bakery_location: name, event_source: source });
      }
    },
  };
}

const local = globalThis.location;
const debug =
  local &&
  ["http:", "https:"].includes(local.protocol) &&
  ["127.0.0.1", "localhost", "[::1]"].includes(local.hostname) &&
  new URLSearchParams(local.search).get("analytics") === "debug";

// Supply an approved adapter and a live consent reader here only after production approval.
export const analytics = createAnalytics({ debug });

export function initAnalyticsLinks() {
  function track(event) {
    if (event.defaultPrevented || (event.type === "auxclick" && event.button !== 1)) return;
    const link = event.target.closest?.("a[data-catering-link], a[data-directions-location]");
    if (link?.dataset.cateringLink) analytics.cateringClick(link.dataset.cateringLink);
    if (link?.dataset.directionsLocation) {
      analytics.directionClick(link.dataset.directionsLocation, link.dataset.directionsSource);
    }
  }
  document.addEventListener("click", track);
  document.addEventListener("auxclick", track);
}
