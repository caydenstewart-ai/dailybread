import { initAnalyticsLinks } from "./helpers/analytics.js";
import { products } from "./data/catalogue.js";
import { initContent } from "./browse/content.js";
import { initSeasonalCarousel } from "./browse/home-and-catering.js";
import { initNavigation } from "./browse/navigation.js";
import { initPickup } from "./cart/pickup.js";
import { connectPickup, initCart, updateEstimate } from "./cart/cart-view.js";
import { initPhotoFallbacks } from "./helpers/photo-fallbacks.js";
import { isShopify, useShopify } from "./cart/cart-model.js";
import { initProducts } from "./browse/products.js";
import { initReview } from "./checkout/review.js";
import { initShopifyCheckout } from "./checkout/shopify-checkout.js";
import { initSearch } from "./browse/search.js";
import {
  applyShopifyData,
  buildMapping,
  createCartClient,
  shopifyConfig,
} from "./checkout/shopify.js";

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
