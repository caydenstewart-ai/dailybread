import { bakeryCalendar } from "../dates/bakery-calendar.js";

export function initHeader() {
  // The holiday page is dated, so stop advertising it once its last date has passed.
  const banner = document.querySelector(".holiday-banner-link");
  if (banner) banner.hidden = bakeryCalendar.holidaySeasonOver(bakeryCalendar.aucklandNow().date);
  const header = document.querySelector("header");
  const toggle = header.querySelector(".menu-toggle");
  const nav = header.querySelector("#nav");
  const shopMenu = nav.querySelector("details");
  const shopToggle = shopMenu.querySelector("summary");

  function closeMenu() {
    shopMenu.open = false;
    nav.classList.remove("mobile-open");
    toggle.setAttribute("aria-expanded", "false");
    toggle.textContent = "Menu";
  }

  toggle.addEventListener("click", () => {
    if (nav.classList.contains("mobile-open")) {
      closeMenu();
      return;
    }
    nav.classList.add("mobile-open");
    toggle.setAttribute("aria-expanded", "true");
    toggle.textContent = "Close";
    shopToggle.focus({ preventScroll: true });
  });

  function closeOutside(event) {
    if (!nav.contains(event.target) && !toggle.contains(event.target)) closeMenu();
    else if (!shopMenu.contains(event.target)) shopMenu.open = false;
  }

  document.addEventListener("pointerdown", closeOutside);
  document.addEventListener("focusin", closeOutside);
  // Let the linked page or route replace focus when a navigation choice is made.
  nav.addEventListener("click", (event) => {
    if (
      event.target.closest("a") &&
      !event.metaKey &&
      !event.ctrlKey &&
      !event.shiftKey &&
      !event.altKey
    )
      closeMenu();
  });
  document.addEventListener("keydown", (event) => {
    if (event.key !== "Escape" || event.defaultPrevented) return;
    const mobileOpen = nav.classList.contains("mobile-open");
    if (!mobileOpen && !shopMenu.open) return;
    event.preventDefault();
    closeMenu();
    (mobileOpen ? toggle : shopToggle).focus({ preventScroll: true });
  });

  function measureHeader() {
    document.documentElement.style.setProperty("--header-height", header.offsetHeight + "px");
    if (toggle.getClientRects().length === 0 && nav.classList.contains("mobile-open")) closeMenu();
  }

  if ("ResizeObserver" in window) new window.ResizeObserver(measureHeader).observe(header);
  window.addEventListener("resize", measureHeader);
  measureHeader();
  return closeMenu;
}
