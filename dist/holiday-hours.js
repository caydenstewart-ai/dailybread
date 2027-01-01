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

// The page is built once for the season, so drop holiday dates that have passed.
const today = bakeryCalendar.aucklandNow().date;
for (const row of document.querySelectorAll(".holiday-bakery dl > div")) {
  const times = [...row.querySelectorAll("time")];
  // A range stays whole until its last day. A list of dates loses each one as it passes.
  const upcoming = row.hasAttribute("data-range")
    ? times.filter(() => times.at(-1).dateTime >= today)
    : times.filter((time) => time.dateTime >= today);
  if (!upcoming.length) row.remove();
  else if (upcoming.length < times.length)
    row
      .querySelector("dt")
      .replaceChildren(...upcoming.flatMap((time, index) => (index ? [", ", time] : [time])));
}
const firstDate = (row) => row.querySelector("time").dateTime;
for (const list of document.querySelectorAll(".holiday-bakery dl")) {
  if (list.children.length) {
    // A row that lost its earlier dates may now belong further down.
    list.append(...[...list.children].sort((a, b) => firstDate(a).localeCompare(firstDate(b))));
    continue;
  }
  const none = document.createElement("p");
  none.textContent = "No more holiday dates listed.";
  list.replaceWith(none);
}
// The note about unconfirmed hours only makes sense while some are still listed.
const unconfirmed = [...document.querySelectorAll(".holiday-bakery dd")].some((status) =>
  /unconfirmed/i.test(status.textContent),
);
document.querySelector("#holiday-confirmation").hidden = !unconfirmed;
if (bakeryCalendar.holidaySeasonOver(today)) {
  document.querySelector("#holiday-season").textContent =
    "No holiday dates are listed at the moment.";
  for (const part of document.querySelectorAll("[data-holiday-only]")) part.hidden = true;
}

// Order deadlines for pickup dates that have passed are dropped too.
const cutoff = document.querySelector("#holiday-cutoff");
if (cutoff) {
  cutoff.textContent = bakeryCalendar.pickupDeadlineLabels(today).join(" ");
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
