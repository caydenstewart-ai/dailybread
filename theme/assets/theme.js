// Header behaviour: the mobile menu, the Shop dropdown and the search panel.
(() => {
  const header = document.querySelector("header");
  if (!header) return;
  const toggle = header.querySelector(".menu-toggle");
  const nav = header.querySelector("#nav");
  const lookup = header.querySelector("#lookup");
  const lookupToggle = header.querySelector("#lookup-toggle");
  const searchInput = header.querySelector("#q");
  const dropdowns = [...nav.querySelectorAll("details")];

  const closeDropdowns = () => dropdowns.forEach((menu) => (menu.open = false));

  function closeMenu() {
    closeDropdowns();
    nav.classList.remove("mobile-open");
    toggle.setAttribute("aria-expanded", "false");
    toggle.textContent = "Menu";
  }

  function closeLookup() {
    lookup.classList.remove("open");
    lookupToggle.setAttribute("aria-expanded", "false");
  }

  toggle.addEventListener("click", () => {
    if (nav.classList.contains("mobile-open")) return closeMenu();
    nav.classList.add("mobile-open");
    toggle.setAttribute("aria-expanded", "true");
    toggle.textContent = "Close";
    nav.querySelector("summary, a")?.focus({ preventScroll: true });
  });

  lookupToggle.addEventListener("click", () => {
    if (lookup.classList.contains("open")) return closeLookup();
    lookup.classList.add("open");
    lookupToggle.setAttribute("aria-expanded", "true");
    searchInput.focus();
  });

  function closeOutside(event) {
    if (!nav.contains(event.target) && !toggle.contains(event.target)) closeMenu();
    else dropdowns.forEach((menu) => menu.contains(event.target) || (menu.open = false));
    if (!lookup.contains(event.target)) closeLookup();
  }
  document.addEventListener("pointerdown", closeOutside);
  document.addEventListener("focusin", closeOutside);

  document.addEventListener("keydown", (event) => {
    if (event.key !== "Escape" || event.defaultPrevented) return;
    if (lookup.classList.contains("open")) {
      event.preventDefault();
      closeLookup();
      lookupToggle.focus({ preventScroll: true });
      return;
    }
    const mobileOpen = nav.classList.contains("mobile-open");
    const openDropdown = dropdowns.find((menu) => menu.open);
    if (!mobileOpen && !openDropdown) return;
    event.preventDefault();
    closeMenu();
    (mobileOpen ? toggle : openDropdown.querySelector("summary")).focus({ preventScroll: true });
  });

  function measureHeader() {
    document.documentElement.style.setProperty("--header-height", header.offsetHeight + "px");
    if (!toggle.getClientRects().length && nav.classList.contains("mobile-open")) closeMenu();
  }
  if ("ResizeObserver" in window) new window.ResizeObserver(measureHeader).observe(header);
  window.addEventListener("resize", measureHeader);
  measureHeader();
})();
