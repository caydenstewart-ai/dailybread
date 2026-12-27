import { analytics } from "../helpers/analytics.js";
import { collections, productsById } from "../data/catalogue.js";
import { activeMenu, renderContent } from "./content.js";
import { routeMetadata, siteName } from "../data/seo.js";
import { initHeader } from "./header.js";
import { cartLines } from "../cart/cart-model.js";
import { clearAddFeedback } from "../helpers/notices.js";
import { renderShop, showProduct } from "./products.js";
import { productUrl, query } from "../helpers/ui.js";

export function initNavigation(pickup) {
  let lastShopVisit = null;
  let lastPageVisit;
  let displayedView;
  const nav = query("#nav");
  const description = query('meta[name="description"]');
  const closeMenu = initHeader();

  function focusPage(page, restore) {
    const restored = restore
      ? [...page.querySelectorAll(".card-link")].find((link) => link.hash === lastShopVisit.product)
      : null;
    const heading = page.querySelector("h1") || page.querySelector("h2");
    const target = restored || heading || page;
    if (!restored) target.tabIndex = -1;
    target.focus({ preventScroll: true });
    return target;
  }

  function currentView() {
    const hash = location.hash.slice(1) || "home";
    if (hash === "holiday-hours") {
      location.replace("/holiday-hours");
      return null;
    }
    if (hash.startsWith("search?")) {
      const term = new URLSearchParams(hash.slice(7)).get("q")?.trim() || "";
      renderShop("All", term);
      return { view: "shop", page: "search", visit: hash, metadata: routeMetadata.search };
    }
    if (Object.hasOwn(collections, hash)) {
      renderShop(collections[hash]);
      return { view: "shop", page: hash, metadata: routeMetadata[hash] ?? routeMetadata.shop };
    }
    const match = /^p-(\d+)$/.exec(hash);
    if (match && productsById[Number(match[1])]) {
      const product = productsById[Number(match[1])];
      const lastProduct = query("#cart-return");
      lastProduct.href = productUrl(product.id);
      lastProduct.textContent = "← Back to " + product.name;
      lastProduct.hidden = false;
      showProduct(product);
      const summary = document.createElement("template");
      summary.innerHTML = product.description?.[0] ?? "";
      return {
        view: "product",
        visit: "p-" + product.id,
        product,
        metadata: {
          title: product.name + " | " + siteName,
          description: summary.content.textContent.trim() || routeMetadata.product.description,
        },
      };
    }
    const view = hash === "main-content" ? "home" : hash;
    if (!["product", "not-found"].includes(view) && document.getElementById("v-" + view)) {
      return { view, metadata: routeMetadata[view] };
    }
    const missingProduct = hash === "product" || hash.startsWith("p-");
    query("#missing-title").textContent = missingProduct ? "Product not found" : "Page not found";
    query("#missing-copy").textContent = missingProduct
      ? "This item may have moved or left the range. See what’s in the shop today."
      : "This link may have changed. Head back to the shop or the home page.";
    return {
      view: "not-found",
      metadata: {
        ...routeMetadata["not-found"],
        title: missingProduct
          ? "Product not found | " + siteName
          : routeMetadata["not-found"].title,
      },
    };
  }

  function trackVisit() {
    const current = displayedView;
    if (!current) return;
    const { view } = current;
    const page = current.page ?? view;
    const visit = current.visit ?? page;
    if (lastPageVisit === visit) return;
    lastPageVisit = visit;
    analytics.pageView(page, current.product?.id);
    if (current.product) analytics.productView(current.product);
    if (view === "cart") analytics.cartView(cartLines());
    if (view === "menu") analytics.menuView(activeMenu());
  }

  function route({ focus = false } = {}) {
    const current = currentView();
    if (!current) return;
    const { view, metadata } = current;
    if (view === "home") {
      const hero = query("#home-hero");
      hero.before(hero.content);
    }
    renderContent(view);
    document.title = metadata.title;
    if (description) description.content = metadata.description;
    for (const page of document.querySelectorAll(".view"))
      page.classList.toggle("on", page.id === "v-" + view);
    document.documentElement.classList.remove("home-entry", "catering-entry", "shop-entry");
    for (const link of nav.querySelectorAll('a[href^="#"]')) {
      const current = link.hash === location.hash;
      link.classList.toggle("on", current);
      if (current) link.setAttribute("aria-current", "page");
      else link.removeAttribute("aria-current");
    }
    const restore = view === "shop" && lastShopVisit?.hash === location.hash;
    scrollTo({ top: restore ? lastShopVisit.top : 0, behavior: "instant" });
    if (focus) focusPage(document.getElementById("v-" + view), restore);
    if (view !== "product") lastShopVisit = null;
    displayedView = current;
    trackVisit();
  }

  query("#v-shop").addEventListener(
    "click",
    (event) => {
      const productLink = event.target.closest('a[href^="#p-"]');
      if (productLink)
        lastShopVisit = { hash: location.hash, top: window.scrollY, product: productLink.hash };
    },
    true,
  );
  query(".cartbtn").addEventListener("click", () => {
    if (location.hash === "#cart") focusPage(query("#v-cart"), false);
    else location.hash = "cart";
  });
  query(".skip-link").addEventListener("click", (event) => {
    const page = query(".view.on");
    if (!page) return;
    event.preventDefault();
    focusPage(page, false).scrollIntoView({ block: "start", behavior: "instant" });
    closeMenu();
  });
  document.addEventListener("click", (event) => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.defaultPrevented)
      return;
    const link = event.target.closest('a[href^="#"]');
    if (!link || link.hash !== location.hash) return;
    event.preventDefault();
    if (/^#p-\d+$/.test(link.hash)) {
      scrollTo({ top: 0, behavior: "instant" });
      focusPage(query("#v-product"), false);
    } else route({ focus: true });
  });
  window.addEventListener("hashchange", () => {
    closeMenu();
    route({ focus: true });
    clearAddFeedback();
    pickup.onRouteChange();
  });
  window.addEventListener("pageshow", (event) => {
    if (!event.persisted) return;
    lastPageVisit = undefined;
    trackVisit();
  });
  route();
  pickup.mountPickup();
}
