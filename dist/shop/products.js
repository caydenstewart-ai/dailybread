import { bakeryCalendar } from "../bakery-calendar.js";
import { collections, products, productsById } from "../catalogue.js";
import { gallery } from "../data/business.js";
import { missingPhoto } from "../photo-fallbacks.js";
import { escapeHtml, money, productUrl, query } from "../ui.js";
import { addLine, addQuantityIssue, quantityIssue, variantFor } from "./cart-model.js";
import { renderCart } from "./cart-view.js";
import { addFeedback, showAddFeedback } from "./notices.js";

const shelfOrder = ["Bread", "Pastry", "Christmas", "Deli", "Drinks", "Retail"];

let collection = "All";
let search = "";
let selection;
let afterProductRender = () => {};
let checkPickupForAdd = () => "";
const lastAdd = new WeakMap();

export function normalizeSearch(value) {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

export function matchesSearch(product, term) {
  const content = normalizeSearch(
    [product.name, product.category, ...(product.description || []), product.ingredients || ""]
      .join(" ")
      .replace(/<[^>]*>/g, " "),
  );
  return normalizeSearch(term)
    .split(/\s+/)
    .every((word) => content.includes(word));
}

export function searchRank(product, term) {
  const name = normalizeSearch(product.name);
  const query = normalizeSearch(term);
  if (name === query) return 0;
  return query.split(/\s+/).every((word) => name.includes(word)) ? 1 : 2;
}

function optionLabel(product) {
  const first = product.options?.[0]?.[0] || "";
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
  return ["sold-out", "price-pending"].includes(product.status);
}

function renderCard(product) {
  const { id, images, pickupDates, name, category } = product;
  const href = productUrl(id);
  const label = optionLabel(product);
  const image = images?.[0]
    ? `<img loading="lazy" src="${escapeHtml(images[0])}" alt="">`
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
    ? `<a class="add" href="${href}">${detailsLabel}</a>`
    : `<button type="button" class="add" data-add-product="${id}">Add to cart</button>${addFeedback()}`;
  return `<div class="card"><a href="${href}" class="card-link"><div class="${imageClass}">${image}</div><h3>${escapeHtml(name)}</h3></a><div class="row"><span>${escapeHtml(category)}${pickupDates ? " · Pickup only" : ""}</span><span>${priceLabel(product, product.price, true)}</span></div>${action}</div>`;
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
      .map(
        ([route, name]) =>
          `<a class="chip ${name === collection ? "on" : ""}" href="#${route}">${escapeHtml(name)}</a>`,
      )
      .join("");
  const cards = visibleProducts().map(renderCard).join("");
  const noResults = search
    ? `<div class="recovery-state full-grid" id="no-products">
        <h3>No products found for “${escapeHtml(search)}”</h3>
        <p>Check the spelling or try a shorter search.</p>
        <div class="recovery-actions">
          <button type="button" class="btn" data-search-again>Search again</button>
          <a href="#shop">Browse all products</a>
        </div>
      </div>`
    : `<div class="recovery-state full-grid"><h3>Nothing in this section yet</h3>
        <a href="#shop">Browse all products</a></div>`;
  query("#products").innerHTML = cards || noResults;
}

function preorderOpen(dates) {
  return bakeryCalendar.pickupDates().some((date) => dates.includes(date));
}

function availabilityIssue(product, variant = 0) {
  if (product.status === "sold-out") return "This item is sold out.";
  if (unavailable(product)) return "This item isn’t available to order.";
  if (variantFor(product, variant).price == null)
    return product.options
      ? "This option is unavailable to order. Try another option."
      : "This item isn’t available to order.";
  if (product.pickupDates && !preorderOpen(product.pickupDates))
    return "There are no pickup dates left for this preorder.";
  return "";
}

function add(product, variant, quantity, button, event) {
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
  addLine(product.id, variant, quantity);
  const saved = renderCart();
  const { label } = variantFor(product, variant);
  const name = quantity + " × " + product.name + (label ? " · " + label : "");
  const storageNote = saved ? "" : " Your cart is only saved in this tab.";
  showAddFeedback(button, name + " added to cart." + storageNote, "#cart");
}

function renderRelated(product) {
  const similarity = (other) =>
    (other.category === product.category ? 2 : 0) +
    (/box/i.test(product.name) && /box/i.test(other.name) ? 1 : 0);
  query("#related").innerHTML = products
    .filter((other) => other.id !== product.id && !unavailable(other))
    .sort((left, right) => similarity(right) - similarity(left))
    .slice(0, 3)
    .map(renderCard)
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
  if (position > 0)
    links.push(
      `<a class="back" href="${productUrl(results[position - 1].id)}">Previous product</a>`,
    );
  if (position >= 0 && position + 1 < results.length)
    links.push(`<a class="back" href="${productUrl(results[position + 1].id)}">Next product</a>`);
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
  const thumbnails =
    !variantImages && images.length > 1
      ? `<div class="th">${images
          .map(
            (path, index) =>
              `<img src="${escapeHtml(path)}" class="${index === photo ? "on" : ""}" data-photo="${index}" role="button" tabindex="0" aria-label="Show photo ${index + 1}" aria-pressed="${index === photo}" alt="">`,
          )
          .join("")}</div>`
      : "";
  return `<div class="product-photo"><img class="pim" src="${escapeHtml(image)}" alt="${escapeHtml(name)}"></div>${thumbnails}`;
}

function productOptions(product, variant) {
  if (!product.options) return "";
  const options = product.options
    .map(
      ([label, price], index) =>
        `<option value="${index}" ${index === variant ? "selected" : ""}>${escapeHtml(label)} · ${price == null ? "Price TBC" : money(price)}</option>`,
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
    (product.showDeliveryLink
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
  const preorder = product.pickupDates;
  const noSlots = preorder && !preorderOpen(preorder);
  const issue = availabilityIssue(product, variant);
  const canChooseOption = !unavailable(product) && !noSlots;
  const purchaseLabel = preorder ? "Add preorder to cart" : "Add to cart";
  const purchase = issue
    ? `<p class="purchase-unavailable">${issue} <a href="#shop">Browse the shop</a></p>`
    : `<button type="button" class="pill" data-add-selection>${purchaseLabel}</button>${addFeedback()}`;
  const quantityControls = canChooseOption
    ? `<div class="eyebrow">Quantity:</div><div class="qty"><button type="button" aria-label="Decrease product quantity" ${quantity === 1 ? "disabled" : ""} data-quantity="-1">−</button><span aria-live="polite">${quantity}</span><button type="button" aria-label="Increase product quantity" data-quantity="1">+</button></div><p class="quantity-feedback" role="status"></p>`
    : "";
  const award =
    product.name === "Rēwena sourdough"
      ? '<p class="product-award"><a href="https://indd.adobe.com/view/141ba661-c06d-4777-af51-eb867fbedfea" target="_blank" rel="noopener">Best Artisan Bread 2025</a><span>Head baker Rhys Harvey took first place with his rēwena at Baking New Zealand’s Artisan Bread Competition.</span></p>'
      : "";
  const pickup =
    product.digital || preorder || !canChooseOption ? "" : '<div id="product-pickup"></div>';
  const slicingNote = product.options?.some(([name]) => name === "Toast slice")
    ? "<small>Sandwich slices are thinner. Toast slices are thicker.</small>"
    : "";
  query("#pd").innerHTML =
    `<div class="product-navigation">${browseLinks(product)}</div><div class="cols pdg"><div>${productPhotos(product, variant, photo)}</div><div><h2 tabindex="-1">${escapeHtml(product.name)}</h2><p class="pp">${priceLabel(product, price)}</p><p class="tx">Tax included · preview catalogue</p>${preorder ? preorderDetails(preorder) : ""}${quantityControls}${canChooseOption ? productOptions(product, variant) + slicingNote : ""}${purchase}${award}${pickup}${productCopy(product)}</div></div>`;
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
  panel.addEventListener("keydown", (event) => {
    if (event.target.matches("[data-photo]") && ["Enter", " "].includes(event.key)) {
      event.preventDefault();
      event.target.click();
    }
  });
}
