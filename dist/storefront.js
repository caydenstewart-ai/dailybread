import { initAnalyticsLinks } from "./analytics.js";
import { products } from "./catalogue.js";
import { initContent } from "./content.js";
import { initSeasonalCarousel } from "./home-and-catering.js";
import { initNavigation } from "./navigation.js";
import { initPickup } from "./pickup.js";
import { connectPickup, initCart, updateEstimate } from "./shop/cart-view.js";
import { initPhotoFallbacks } from "./photo-fallbacks.js";
import { isShopify, useShopify } from "./shop/cart-model.js";
import { initProducts } from "./shop/products.js";
import { initReview } from "./shop/review.js";
import { initShopifyCheckout } from "./shop/shopify-checkout.js";
import { initSearch } from "./shop/search.js";
import { applyShopifyData, buildMapping, createCartClient, shopifyConfig } from "./shop/shopify.js";

// Inside a Shopify theme, Shopify supplies prices, availability and the cart. Elsewhere the
// storefront stays the static demo.
const shopify = shopifyConfig();
if (shopify) {
  const mapping = buildMapping(shopify, products);
  applyShopifyData(products, mapping);
  useShopify(createCartClient({ root: shopify.root }), mapping);
  for (const problem of mapping.problems) console.warn("Shopify mapping: " + problem);
}

initAnalyticsLinks();
initPhotoFallbacks();
initContent();
initCart();
const pickup = initPickup();
connectPickup(pickup);
updateEstimate();
if (isShopify()) initShopifyCheckout(pickup);
else initReview(pickup);
initProducts(pickup);
initSearch();
initNavigation(pickup);
initSeasonalCarousel();
