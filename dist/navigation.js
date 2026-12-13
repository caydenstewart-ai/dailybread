import { collections, productsById } from "./catalogue.js";
import { renderLocations } from "./content.js";
import { dismissNotice } from "./shop/notices.js";
import { renderShop, showProduct } from "./shop/products.js";
import { productUrl, query } from "./ui.js";

export function initNavigation(pickup) {
  let lastShopVisit = null;
  const nav = query("#nav");
  const toggle = query("#site-menu");
  const shopMenu = nav.querySelector("details");

  function closeMenu() {
    shopMenu.open = false;
    nav.classList.remove("mobile-open");
    toggle.setAttribute("aria-expanded", "false");
    toggle.textContent = "Menu";
  }

  function currentView() {
    const hash = location.hash.slice(1) || "home";
    if (hash === "holiday-hours") {
      location.replace("/holiday-hours");
      return null;
    }
    if (hash.startsWith("search?")) {
      renderShop("All", new URLSearchParams(hash.slice(7)).get("q") || "");
      return "shop";
    }
    if (Object.hasOwn(collections, hash)) {
      renderShop(collections[hash]);
      return "shop";
    }
    const match = /^p-(\d+)$/.exec(hash);
    if (match && productsById[Number(match[1])]) {
      const product = productsById[Number(match[1])];
      const lastProduct = query("#cart-return");
      lastProduct.href = productUrl(product.id);
      lastProduct.textContent = "← Back to " + product.name;
      lastProduct.hidden = false;
      showProduct(product);
      return "product";
    }
    return document.getElementById("v-" + hash) ? hash : "home";
  }

  function route() {
    const view = currentView();
    if (!view) return;
    for (const page of document.querySelectorAll(".view"))
      page.classList.toggle("on", page.id === "v-" + view);
    for (const link of nav.querySelectorAll("a"))
      link.classList.toggle("on", link.hash === "#" + view);
    const restore = view === "shop" && lastShopVisit?.hash === location.hash;
    scrollTo({ top: restore ? lastShopVisit.top : 0, behavior: "instant" });
    if (view !== "product") lastShopVisit = null;
    if (view === "locations") renderLocations();
  }

  query("#v-shop").addEventListener(
    "click",
    (event) => {
      if (event.target.closest('a[href^="#p-"]'))
        lastShopVisit = { hash: location.hash, top: window.scrollY };
    },
    true,
  );
  query(".cartbtn").addEventListener("click", () => {
    location.hash = "cart";
  });
  toggle.addEventListener("click", () => {
    const opened = nav.classList.toggle("mobile-open");
    toggle.setAttribute("aria-expanded", String(opened));
    toggle.textContent = opened ? "Close" : "Menu";
  });
  document.addEventListener("click", (event) => {
    if (!event.target.closest(".shop-nav")) shopMenu.open = false;
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.defaultPrevented)
      return;
    const link = event.target.closest('a[href^="#"]');
    if (!link || link.hash.length < 2) return;
    if (nav.contains(link)) closeMenu();
    if (link.hash === location.hash) {
      event.preventDefault();
      if (!/^#p-\d+$/.test(link.hash)) route();
      closeMenu();
    }
  });
  window.addEventListener("hashchange", () => {
    route();
    closeMenu();
    dismissNotice();
    pickup.onRouteChange();
  });
  window.addEventListener("resize", () => {
    if (innerWidth > 760) closeMenu();
  });
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") closeMenu();
  });
  route();
  pickup.mountPickup();
}
