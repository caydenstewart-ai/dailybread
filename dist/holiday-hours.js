import { analytics, initAnalyticsLinks } from "./analytics.js";
import { initHeader } from "./header.js";

initHeader();
initAnalyticsLinks();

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
  if (event.persisted) analytics.pageView("holiday-hours");
});
