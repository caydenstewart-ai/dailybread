import { analytics, initAnalyticsLinks } from "./helpers/analytics.js";
import { bakeryCalendar } from "./dates/bakery-calendar.js";
import { initHeader } from "./browse/header.js";
import { cartLines, loadCart } from "./cart/cart-model.js";
import { createCartClient, shopifyConfig } from "./checkout/shopify.js";

initHeader();
initAnalyticsLinks();

// Shopify holds the real cart inside the theme. If it cannot be read, the link simply says "Cart".
async function cartCount() {
  const shopify = shopifyConfig();
  if (shopify) return (await createCartClient({ root: shopify.root }).get()).item_count;
  loadCart(localStorage);
  return cartLines().reduce((total, line) => total + line.quantity, 0);
}
async function showCartCount() {
  try {
    const count = await cartCount();
    if (Number.isInteger(count))
      document.querySelector("#cart-count").textContent = `\u00a0(${count})`;
  } catch {
    // The link still opens the cart page, which reports its own errors.
  }
}
showCartCount();

// The page is built once for the season, so drop order deadlines for pickup dates that have passed.
const cutoff = document.querySelector("#holiday-cutoff");
if (cutoff) {
  const { aucklandNow, pickupDeadlineLabels } = bakeryCalendar;
  cutoff.textContent = pickupDeadlineLabels(aucklandNow().date).join(" ");
  cutoff.hidden = !cutoff.textContent;
}

const jump = document.querySelector("#holiday-jump");
jump.addEventListener("change", () => {
  if (!jump.value) return;
  analytics.selectBakery(jump.selectedOptions[0].textContent, "holiday_hours");
  if (location.hash === "#" + jump.value) showSelectedBakery();
  else location.hash = jump.value;
});
function showSelectedBakery() {
  const id = location.hash.slice(1);
  const bakery = document.getElementById(id);
  if (!bakery?.classList.contains("holiday-bakery")) return;
  jump.value = id;
  bakery.focus({ preventScroll: true });
  bakery.scrollIntoView();
}
window.addEventListener("hashchange", showSelectedBakery);
showSelectedBakery();
analytics.pageView("holiday-hours");
window.addEventListener("pageshow", (event) => {
  if (event.persisted) showCartCount();
  if (event.persisted) analytics.pageView("holiday-hours");
});
