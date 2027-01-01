import { analytics } from "../helpers/analytics.js";
import { products } from "../data/catalogue.js";
import { photoSources } from "../data/photo-sources.js";
import { seasonEnded } from "../dates/season.js";
import { normalizeSearch, productUrl } from "../helpers/ui.js";
import { matchesSearch, searchRank } from "./products.js";

export function initSearch() {
  const lookup = document.getElementById("lookup"),
    query = document.getElementById("q"),
    suggestions = document.getElementById("suggestions"),
    lookupToggle = document.getElementById("lookup-toggle"),
    feedback = document.getElementById("search-feedback");
  let resultCount = 0;
  function suggest() {
    const term = normalizeSearch(query.value);
    suggestions.replaceChildren();
    suggestions.hidden = !term;
    feedback.textContent = "";
    if (!term) return;
    const matches = products
      .filter((product) => !seasonEnded(product) && matchesSearch(product, term))
      .sort((left, right) => searchRank(left, term) - searchRank(right, term));
    resultCount = matches.length;
    const count = Math.min(resultCount, 6);
    feedback.textContent = count
      ? `${count} ${count === 1 ? "suggestion" : "suggestions"}. Press Down Arrow to browse.`
      : "No matching products. Try a shorter search.";
    for (const match of matches.slice(0, 6)) {
      const link = document.createElement("a");
      link.href = productUrl(match.id);
      const source = match.images?.[0];
      if (source) {
        const photo = document.createElement("img");
        if (photoSources[source]) {
          photo.sizes = "48px";
          photo.srcset = photoSources[source][2];
        }
        photo.src = source;
        photo.decoding = "async";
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
      suggestions.append(message);
    }
    suggestions.append(all);
  }
  function closeLookup() {
    suggestions.hidden = true;
    feedback.textContent = "";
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
    if (e.key === "Escape" && (!suggestions.hidden || lookup.classList.contains("open"))) {
      e.preventDefault();
      const mobile = lookup.classList.contains("open");
      (mobile ? lookupToggle : query).focus();
      closeLookup();
      return;
    }
    if (suggestions.hidden || !links.length) return;
    if (e.key === "Enter" && e.target === query) {
      e.preventDefault();
      links[links.length - 1].click();
    }
    if ((e.key === "ArrowDown" || e.key === "ArrowUp") && !e.altKey && !e.ctrlKey && !e.metaKey) {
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
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    query.value = "";
    closeLookup();
  });
  document.addEventListener("pointerdown", (e) => {
    if (!lookup.contains(e.target)) closeLookup();
  });
  lookup.addEventListener("focusout", (e) => {
    if (!lookup.contains(e.relatedTarget)) closeLookup();
  });
  window.addEventListener("hashchange", () => {
    query.value = "";
    closeLookup();
  });
}
