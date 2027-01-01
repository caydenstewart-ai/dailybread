import { analytics } from "../helpers/analytics.js";
import { bakeryCalendar } from "../dates/bakery-calendar.js";
import { collections, listedVariants, products, productsById } from "../data/catalogue.js";
import { gallery } from "../data/business.js";
import { missingPhoto } from "../helpers/photo-fallbacks.js";
import { photoSources } from "../data/photo-sources.js";
import { photoAttributes } from "../helpers/photos.js";
import { seasonEnded } from "../dates/season.js";
import { escapeHtml, money, normalizeSearch, productUrl, query } from "../helpers/ui.js";
import {
  addLine,
  addQuantityIssue,
  lineIssue,
  quantityIssue,
  isShopify,
  takeNotice,
  variantFor,
} from "../cart/cart-model.js";
import { renderCart } from "../cart/cart-view.js";
import { addFeedback, showAddFeedback } from "../helpers/notices.js";

const cardSizes = "(max-width: 760px) calc((100vw - 52px) / 2), (max-width: 980px) 29vw, 23vw";

const searchContent = new WeakMap();
const shelfOrder = ["Bread", "Pastry", "Christmas", "Deli", "Drinks", "Retail"];

let collection = "All";
let search = "";
let selection;
let afterProductRender = () => {};
let checkPickupForAdd = () => "";
const lastAdd = new WeakMap();

function catalogueSearchTerm(term) {
  return normalizeSearch(term).replace(/\bcroisant(s?)\b/g, "croissant$1");
}

export function matchesSearch(product, term) {
  let content = searchContent.get(product);
  if (content === undefined) {
    content = normalizeSearch(
      [product.name, product.category, ...(product.description || []), product.ingredients || ""]
        .join(" ")
        .replace(/<[^>]*>/g, " "),
    );
    searchContent.set(product, content);
  }
  return catalogueSearchTerm(term)
    .split(/\s+/)
    .every((word) => content.includes(word));
}

export function searchRank(product, term) {
  const name = normalizeSearch(product.name);
  const query = catalogueSearchTerm(term);
  if (name === query) return 0;
  return query.split(/\s+/).every((word) => name.includes(word)) ? 1 : 2;
}

function optionLabel(product) {
  const first = product.options?.[0]?.label || "";
  if (/^(box of|6 pack)/i.test(first)) return "box size";
  if (first === "Whole") return "slicing";
  if (first.toLowerCase() === "whole beans") return "coffee grind";
  if (first === "One slice") return "portion";
  if (["Peach and ginger", "Strawberry & cream"].includes(first)) return "flavour";
  if (first === "Mix of eight") return "pastry selection";
  if (first === "Single") return "pack size";
  if (first.startsWith("$")) return "gift value";
  return "";
}

function visibleProducts() {
  return products
    .filter((product) => {
      if (seasonEnded(product)) return false;
      const { name, category } = product;
      const inCollection =
        collection === "Boxes & gifts"
          ? /box|gift card|mug|tote/i.test(name)
          : collection === "Sourdough"
            ? category === "Bread" && /sourdough/i.test(name)
            : collection === "All" || category === collection;
      return inCollection && (!search || matchesSearch(product, search));
    })
    .sort(
      (left, right) =>
        (search ? searchRank(left, search) - searchRank(right, search) : 0) ||
        shelfOrder.indexOf(left.category) - shelfOrder.indexOf(right.category) ||
        left.name.localeCompare(right.name, "en-NZ"),
    );
}

function priceLabel(product, price = product.price, card = false) {
  if (product.status === "sold-out")
    return price == null ? "Sold out" : money(price) + " · Sold out";
  if (price == null || product.status === "price-pending") return "Price TBC";
  return (card && product.status === "from" ? "From " : "") + money(price);
}

function unavailable(product) {
  return ["sold-out", "price-pending"].includes(product.status) || seasonEnded(product);
}

function renderCard(product, { heading = "h3", eager = false } = {}) {
  const { id, images, pickupDates, name, category } = product;
  const href = productUrl(id);
  const label = optionLabel(product);
  const image = images?.[0]
    ? `<img ${eager ? "" : 'loading="lazy" decoding="async"'} ${photoAttributes(images[0], eager ? cardSizes : "auto, " + cardSizes)} alt="">`
    : missingPhoto();
  const imageClass = [
    "img",
    images?.length && "has",
    name === "Mixed pastry box" && "pastry-box-frame",
  ]
    .filter(Boolean)
    .join(" ");
  const needsDetails =
    unavailable(product) ||
    product.status === "from" ||
    product.openDetails ||
    product.options ||
    pickupDates;
  const detailsLabel = pickupDates
    ? "View preorder"
    : label && !unavailable(product)
      ? "Choose " + label
      : "View product";
  const action = needsDetails
    ? `<a class="add" href="${href}" aria-label="${detailsLabel} for ${escapeHtml(name)}">${detailsLabel}</a>`
    : `<button type="button" class="add" data-add-product="${id}" aria-label="Add to cart: ${escapeHtml(name)}">Add to cart</button>${addFeedback()}`;
  const status = unavailable(product)
    ? `<p class="card-status">${product.status === "sold-out" ? "Sold out" : "Not available to order yet"}</p>`
    : "";
  return `<div class="card${status ? " card-unavailable" : ""}"><a href="${href}" class="card-link"><div class="${imageClass}">${image}</div><${heading}>${escapeHtml(name)}</${heading}></a><div class="row"><span>${escapeHtml(category)}${pickupDates ? " · Pickup only" : ""}</span><span>${priceLabel(product, product.price, true)}</span></div>${status}${action}</div>`;
}

// A collection whose products have all finished for the season is left out of the filters.
function hasProducts(name) {
  const listed = products.filter(({ category }) => category === name);
  return !listed.length || listed.some((product) => !seasonEnded(product));
}

export function renderShop(category = "All", term = "") {
  collection = category;
  search = term;
  const clearSearch = search
    ? `<button class="chip on" data-clear-search>Search: ${escapeHtml(search)} ✕</button>`
    : "";
  query("#filters").innerHTML =
    clearSearch +
    Object.entries(collections)
      .filter(([, name]) => hasProducts(name))
      .map(
        ([route, name]) =>
          `<a class="chip ${name === collection ? "on" : ""}" ${name === collection && !search ? 'aria-current="page"' : ""} href="#${route}">${escapeHtml(name)}</a>`,
      )
      .join("");
  const results = visibleProducts();
  const cards = results
    .map((product, index) => renderCard(product, { heading: "h2", eager: index < 2 }))
    .join("");
  const noResults = search
    ? `<div class="recovery-state full-grid" id="no-products">
        <h2>No products found for “${escapeHtml(search)}”</h2>
        <p>Check the spelling or try a shorter search.</p>
        <div class="recovery-actions">
          <button type="button" class="btn" data-search-again>Search again</button>
          <a href="#shop">Browse all products</a>
        </div>
      </div>`
    : `<div class="recovery-state full-grid"><h2>Nothing in this section yet</h2>
        <a href="#shop">Browse all products</a></div>`;
  const heading = query("#v-shop h1");
  heading.textContent = search ? "Search the bakery" : "Shop the bakery";
  const searchDescription = query("#search-results-description");
  searchDescription.textContent = search
    ? `${results.length} ${results.length === 1 ? "result" : "results"} for “${search}”`
    : "";
  query("#products").innerHTML = cards || noResults;
}

function preorderOpen(dates) {
  return bakeryCalendar.pickupDates().some((date) => dates.includes(date));
}

function availabilityIssue(product, variant = 0) {
  if (seasonEnded(product)) return "This seasonal item has finished for the year.";
  if (product.status === "sold-out") return "This item is sold out.";
  if (unavailable(product)) return "This item isn’t available to order.";
  if (lineIssue(product.id, variant))
    return product.options
      ? "This option is unavailable to order. Try another option."
      : "This item isn’t available to order.";
  if (product.pickupDates && !preorderOpen(product.pickupDates))
    return "There are no pickup dates left for this preorder.";
  return "";
}

async function add(product, variant, quantity, button, event) {
  // Treat a second press in the same gesture as one add. Quantity is set separately.
  if (event.detail > 1 || event.timeStamp - (lastAdd.get(button) ?? -Infinity) < 500) return;
  const unavailable = availabilityIssue(product, variant);
  if (unavailable) {
    showAddFeedback(button, unavailable, "#shop");
    return;
  }
  const issue = addQuantityIssue(product.id, variant, quantity);
  if (issue) {
    showAddFeedback(button, issue + " Adjust the quantity in your cart.", "#cart");
    return;
  }
  const conflict = checkPickupForAdd(product, button.hasAttribute("data-add-selection"));
  if (conflict) {
    showAddFeedback(button, conflict, "#cart");
    return;
  }
  lastAdd.set(button, event.timeStamp);
  // Shopify mode sends the change to Shopify, so show the button as busy until it answers.
  const original = button.innerHTML;
  button.disabled = true;
  button.setAttribute("aria-busy", "true");
  if (isShopify()) button.textContent = "Adding…";
  let failed;
  try {
    failed = await addLine(product.id, variant, quantity);
  } finally {
    button.disabled = false;
    button.removeAttribute("aria-busy");
    button.innerHTML = original;
  }
  if (failed) {
    // After a failure the Shopify cart may still have changed, so show what it holds.
    if (isShopify()) renderCart();
    showAddFeedback(button, failed, "#cart");
    return;
  }
  const saved = renderCart();
  analytics.addItems([{ product, variant, quantity }]);
  const { label: optionLabel } = variantFor(product, variant);
  const name = quantity + " × " + product.name + (optionLabel ? " · " + optionLabel : "");
  const storageNote = saved ? "" : "Your cart is only saved in this tab.";
  const message = [name + " added to cart.", takeNotice(), storageNote].filter(Boolean).join(" ");
  showAddFeedback(button, message, "#cart");
}

function renderRelated(product) {
  const similarity = (other) =>
    (other.category === product.category ? 2 : 0) +
    (/box/i.test(product.name) && /box/i.test(other.name) ? 1 : 0);
  query("#related").innerHTML = products
    .filter((other) => other.id !== product.id && !unavailable(other))
    .sort((left, right) => similarity(right) - similarity(left))
    .slice(0, 3)
    .map((other) => renderCard(other))
    .join("");
}

function browseLinks(product) {
  const results = visibleProducts();
  const position = results.indexOf(product);
  const back = search
    ? "search?" + new URLSearchParams({ q: search })
    : Object.keys(collections).find((route) => collections[route] === collection) || "shop";
  const links = [
    `<a class="back" href="#${escapeHtml(back)}">${search ? "Search results" : collection === "All" ? "All products" : escapeHtml(collection)}</a>`,
  ];
  const steps = [];
  if (position > 0)
    steps.push(
      `<a class="back" href="${productUrl(results[position - 1].id)}">Previous product</a>`,
    );
  if (position >= 0 && position + 1 < results.length)
    steps.push(`<a class="back" href="${productUrl(results[position + 1].id)}">Next product</a>`);
  if (steps.length) links.push(`<span class="product-steps">${steps.join("")}</span>`);
  return links.join("");
}

const preorderDate = new Intl.DateTimeFormat("en-NZ", {
  timeZone: "UTC",
  day: "numeric",
  month: "short",
});
function preorderDetails(dates) {
  const labels = dates.map((date) => preorderDate.format(new Date(date + "T00:00:00Z")));
  return (
    "<p><strong>Pickup only</strong> · " +
    new Intl.ListFormat("en-NZ").format(labels) +
    " " +
    dates[0].slice(0, 4) +
    ".</p><p>Choose a bakery and available date in the cart. Opening hours and Auckland order cutoffs apply.</p>"
  );
}

function productPhotos(product, variant, photo) {
  const { images, variantImages, name } = product;
  const image = images?.[variantImages ? variant : photo] || images?.[0];
  if (!image)
    return '<div class="product-photo"><span class="photo-fallback">Photo unavailable</span></div>';
  const label =
    variantImages && product.options ? name + " · " + variantFor(product, variant).label : name;
  const thumbnails =
    !variantImages && images.length > 1
      ? `<div class="th">${images
          .map(
            (path, index) =>
              `<button type="button" data-photo="${index}" aria-label="Show photo ${index + 1} of ${images.length} for ${escapeHtml(name)}" aria-pressed="${index === photo}"><img ${photoAttributes(path, "(max-width: 760px) 40px, 76px")} alt="" decoding="async"></button>`,
          )
          .join("")}</div>`
      : "";
  const [width, height] = photoSources[image] ?? [1, 1];
  const ratio = width / height;
  const mobile = `min(calc(100vw - 36px), ${(24 * ratio).toFixed(2)}svh, ${Math.ceil(216 * ratio)}px)`;
  const sizes = `(max-width: 760px) ${mobile}, min(48vw, ${(70 * ratio).toFixed(2)}vh, 680px)`;
  return `<div class="product-photo"><img class="pim" ${photoAttributes(image, sizes)} fetchpriority="high" alt="${escapeHtml(label)}"></div>${thumbnails}`;
}

function productOptions(product, variant) {
  if (!product.options) return "";
  const options = listedVariants(product)
    .map(
      ({ slot, label, price, unavailable }) =>
        `<option value="${slot}" ${slot === variant ? "selected" : ""}>${escapeHtml(label)} · ${price == null ? "Price TBC" : money(price)}${unavailable ? " · Sold out" : ""}</option>`,
    )
    .join("");
  return `<label class="variant-label">${optionLabel(product) || "Selection"}<select>${options}</select></label>`;
}

function productCopy(product) {
  // These limited HTML fragments are owned by the repository. Never interpolate visitor text into them.
  return (
    (product.description || []).map((paragraph) => `<p>${paragraph}</p>`).join("") +
    (product.ingredients ? `<p class="ing">${product.ingredients}</p>` : "") +
    (product.notes || []).map((note) => `<p>${note}</p>`).join("") +
    (product.showDeliveryLink && !isShopify()
      ? `<p>Check the <a href="#delivery">delivery areas and fees</a> before you check out.</p>`
      : "")
  );
}

function renderSelection() {
  const { product, variant, quantity, photo } = selection;
  const active = document.activeElement;
  const focusSelector = active.matches("#pd .variant-label select")
    ? ".variant-label select"
    : active.matches("#pd [data-quantity]")
      ? `[data-quantity="${active.dataset.quantity}"]`
      : active.matches("#pd [data-photo]")
        ? `[data-photo="${active.dataset.photo}"]`
        : "";
  const { price } = variantFor(product, variant);
  const preorder = seasonEnded(product) ? undefined : product.pickupDates;
  const noSlots = preorder && !preorderOpen(preorder);
  const issue = availabilityIssue(product, variant);
  const canChooseOption = !unavailable(product) && !noSlots;
  const purchaseLabel = preorder ? "Add preorder to cart" : "Add to cart";
  const purchase = issue
    ? `<p class="purchase-unavailable">${issue} <a href="#shop">Browse the shop</a></p>`
    : `<button type="button" class="pill" data-add-selection>${purchaseLabel}</button>${addFeedback()}`;
  const quantityControls = canChooseOption
    ? `<div class="eyebrow">Quantity:</div><div class="qty"><button type="button" aria-label="Decrease product quantity" ${quantity === 1 ? "disabled" : ""} data-quantity="-1">−</button><output aria-label="Product quantity">${quantity}</output><button type="button" aria-label="Increase product quantity" data-quantity="1">+</button></div><p class="quantity-feedback" role="status"></p>`
    : "";
  const award =
    product.name === "Rēwena sourdough"
      ? '<p class="product-award"><a href="https://indd.adobe.com/view/141ba661-c06d-4777-af51-eb867fbedfea" target="_blank" rel="noopener">Best Artisan Bread 2025</a><span>Head baker Rhys Harvey took first place with his rēwena at Baking New Zealand’s Artisan Bread Competition.</span></p>'
      : "";
  const pickup =
    product.digital || preorder || !canChooseOption || isShopify()
      ? ""
      : '<div id="product-pickup"></div>';
  const slicingNote = product.options?.some(({ label }) => label === "Toast slice")
    ? "<small>Sandwich slices are thinner. Toast slices are thicker.</small>"
    : "";
  query("#pd").innerHTML =
    `<div class="product-navigation">${browseLinks(product)}</div><div class="cols pdg"><div>${productPhotos(product, variant, photo)}</div><div><h1 tabindex="-1">${escapeHtml(product.name)}</h1><p class="pp">${priceLabel(product, price)}</p><p class="tx">Tax included${isShopify() ? "" : " · preview catalogue"}</p>${preorder ? preorderDetails(preorder) : ""}${canChooseOption ? `<div class="product-choices">${quantityControls}${productOptions(product, variant)}</div>${slicingNote}` : ""}${purchase}${award}${pickup}${productCopy(product)}</div></div>`;
  afterProductRender();
  if (focusSelector) {
    const control = query("#pd " + focusSelector);
    (control?.disabled ? query("#pd .qty button:last-child") : control)?.focus({
      preventScroll: true,
    });
  }
}

export function showProduct(product) {
  selection = { product, variant: 0, quantity: 1, photo: 0 };
  renderRelated(product);
  renderSelection();
}

export function initProducts({ mountPickup, preparePickupForAdd }) {
  afterProductRender = mountPickup;
  checkPickupForAdd = preparePickupForAdd;
  query("#feat").innerHTML = gallery.featured.map((id) => renderCard(productsById[id])).join("");
  document.addEventListener("click", (event) => {
    const card = event.target.closest("[data-add-product]");
    if (card) add(productsById[card.dataset.addProduct], 0, 1, card, event);
    if (event.target.closest("[data-clear-search]")) location.hash = "shop";
  });
  const panel = query("#pd");
  panel.addEventListener("change", (event) => {
    if (!event.target.matches(".variant-label select")) return;
    selection.variant = Number(event.target.value);
    renderSelection();
  });
  panel.addEventListener("click", (event) => {
    const action = event.target.closest("[data-photo], [data-quantity], [data-add-selection]");
    if (!action) return;
    if (action.hasAttribute("data-add-selection")) {
      add(selection.product, selection.variant, selection.quantity, action, event);
      return;
    }
    if (action.hasAttribute("data-photo")) selection.photo = Number(action.dataset.photo);
    else {
      const quantity = selection.quantity + Number(action.dataset.quantity);
      const issue = quantityIssue(quantity);
      if (issue) {
        query("#pd .quantity-feedback").textContent = issue;
        return;
      }
      selection.quantity = quantity;
      lastAdd.delete(panel.querySelector("[data-add-selection]"));
      panel.querySelector(".quantity-feedback").textContent = "";
      panel.querySelector(".qty output").value = selection.quantity;
      const decrease = panel.querySelector('[data-quantity="-1"]');
      decrease.disabled = selection.quantity === 1;
      if (action === decrease && decrease.disabled)
        panel.querySelector('[data-quantity="1"]').focus();
      return;
    }
    renderSelection();
  });
  document.addEventListener("keydown", (event) => {
    if (
      event.repeat &&
      ["Enter", " "].includes(event.key) &&
      event.target.matches("[data-add-product], [data-add-selection]")
    )
      event.preventDefault();
  });
}
