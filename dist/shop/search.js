import { analytics } from "../analytics.js";
import { products } from "../catalogue.js";
import { normalizeSearch, productUrl } from "../ui.js";
import { matchesSearch, searchRank } from "./products.js";

export function initSearch() {
  const lookup = document.getElementById("lookup"),
    query = document.getElementById("q"),
    suggestions = document.getElementById("suggestions"),
    lookupToggle = document.getElementById("lookup-toggle");
  let resultCount = 0;
  function suggest() {
    const term = normalizeSearch(query.value);
    suggestions.replaceChildren();
    suggestions.hidden = !term;
    if (!term) return;
    const matches = products
      .filter((product) => matchesSearch(product, term))
      .sort((left, right) => searchRank(left, term) - searchRank(right, term));
    resultCount = matches.length;
    for (const match of matches.slice(0, 6)) {
      const link = document.createElement("a");
      link.href = productUrl(match.id);
      const source = match.images?.[0];
      if (source) {
        const photo = document.createElement("img");
        photo.src = source;
        photo.alt = "";
        photo.width = 48;
        photo.height = 48;
        link.append(photo);
      }
      link.append(document.createTextNode(match.name));
      suggestions.append(link);
    }
    const all = document.createElement("a");
    all.href = "#search?" + new URLSearchParams({ q: query.value.trim() });
    all.dataset.searchResults = "";
    all.textContent = "See all results for “" + query.value.trim() + "”";
    if (!matches.length) {
      const message = document.createElement("p");
      message.textContent = "No matching products. Try a shorter search.";
      message.setAttribute("role", "status");
      suggestions.append(message);
    }
    suggestions.append(all);
  }
  function closeLookup() {
    suggestions.hidden = true;
    lookup.classList.remove("open");
    lookupToggle.setAttribute("aria-expanded", "false");
  }
  function openLookup() {
    lookup.classList.add("open");
    lookupToggle.setAttribute("aria-expanded", "true");
    query.focus();
    suggest();
  }
  lookupToggle.onclick = () => (lookup.classList.contains("open") ? closeLookup() : openLookup());
  document.getElementById("products").addEventListener("click", (event) => {
    if (!event.target.closest("[data-search-again]")) return;
    query.value = new URLSearchParams(location.hash.slice(8)).get("q") || "";
    openLookup();
    query.select();
  });
  query.oninput = suggest;
  query.onfocus = suggest;
  lookup.addEventListener("keydown", (e) => {
    const links = [...suggestions.querySelectorAll("a")],
      index = links.indexOf(document.activeElement);
    if (e.key === "Escape") {
      const mobile = lookupToggle.getClientRects().length > 0;
      (mobile ? lookupToggle : query).focus();
      closeLookup();
      return;
    }
    if (suggestions.hidden || !links.length) return;
    if (e.key === "Enter" && e.target === query) {
      e.preventDefault();
      links[links.length - 1].click();
    }
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      const next =
        e.key === "ArrowDown"
          ? (index + 1) % links.length
          : index <= 0
            ? links.length - 1
            : index - 1;
      links[next].focus();
    }
  });
  suggestions.addEventListener("click", (event) => {
    const link = event.target.closest("a");
    if (!link || event.defaultPrevented) return;
    if (query.value.trim()) {
      const surface = link.hasAttribute("data-search-results") ? "results" : "suggestion";
      analytics.productSearch(query.value, resultCount, surface);
    }
    query.value = "";
    closeLookup();
  });
  document.addEventListener("pointerdown", (e) => {
    if (!lookup.contains(e.target)) closeLookup();
  });
  lookup.addEventListener("focusout", (e) => {
    if (!lookup.contains(e.relatedTarget)) closeLookup();
  });
  window.addEventListener("hashchange", closeLookup);
}
