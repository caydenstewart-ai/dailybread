import { analytics } from "../analytics.js";
import { bakeryCalendar } from "../bakery-calendar.js";
import { collections, products, productsById } from "../catalogue.js";
import { contact, gallery } from "../data/business.js";
import { photoSources } from "../photo-sources.js";
import { photoAttributes } from "../photos.js";
import { escapeHtml, money, normalizeSearch, productUrl, query } from "../ui.js";
import { addLine, variantFor } from "./cart-model.js";
import { renderCart } from "./cart-view.js";
import { showCartNotice, showToast } from "./notices.js";

const cardSizes = "(max-width: 760px) calc((100vw - 52px) / 2), (max-width: 980px) 29vw, 23vw";

const searchContent = new WeakMap();
const shelfOrder = ["Bread", "Pastry", "Christmas", "Deli", "Drinks", "Retail"];

let collection = "All";
let search = "";
let selection;
let afterProductRender = () => {};
let checkPickupForAdd = () => "";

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
  if (product.status === "sold-out") return money(price) + " · Sold out";
  if (price == null || product.status === "price-pending") return "Price TBC";
  return (card && product.status === "from" ? "From " : "") + money(price);
}

function unavailable(product) {
  return ["sold-out", "price-pending"].includes(product.status);
}

function renderCard(product, { heading = "h3", eager = false } = {}) {
  const { id, images, pickupDates, name, category } = product;
  const href = productUrl(id);
  const label = optionLabel(product);
  const image = images?.[0]
    ? `<img ${eager ? "" : 'loading="lazy" decoding="async"'} ${photoAttributes(images[0], eager ? cardSizes : "auto, " + cardSizes)} alt="">`
    : escapeHtml(name[0]);
  const imageClass = [
    "img",
    images?.length && "has",
    name === "Mixed pastry box" && "pastry-box-frame",
  ]
    .filter(Boolean)
    .join(" ");
  const details = pickupDates ? "View preorder" : label ? "Choose " + label : "View product";
  const action = unavailable(product)
    ? '<button class="add is-unavailable" disabled>Unavailable</button>'
    : product.status === "from" || product.openDetails || product.options || pickupDates
      ? `<a class="add" href="${href}" aria-label="${details} for ${escapeHtml(name)}">${details}</a>`
      : `<button class="add" data-add-product="${id}" aria-label="Add to cart: ${escapeHtml(name)}">Add to cart</button>`;
  return `<div class="card"><a href="${href}" class="card-link"><div class="${imageClass}">${image}</div><${heading}>${escapeHtml(name)}</${heading}></a><div class="row"><span>${escapeHtml(category)}${pickupDates ? " · Pickup only" : ""}</span><span>${priceLabel(product, product.price, true)}</span></div>${action}</div>`;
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
          `<a class="chip ${name === collection ? "on" : ""}" ${name === collection && !search ? 'aria-current="page"' : ""} href="#${route}">${escapeHtml(name)}</a>`,
      )
      .join("");
  const results = visibleProducts();
  const cards = results
    .map((product, index) => renderCard(product, { heading: "h2", eager: index < 2 }))
    .join("");
  const noResults = search
    ? "No products match your search."
    : `Items coming soon. For catering, email <a href="mailto:${contact.orders}">${contact.orders}</a>.`;
  const heading = query("#v-shop h1");
  heading.textContent = search ? "Search the bakery" : "Shop the bakery";
  const searchDescription = query("#search-results-description");
  searchDescription.textContent = search
    ? `${results.length} ${results.length === 1 ? "result" : "results"} for “${search}”`
    : "";
  query("#products").innerHTML = cards || `<p class="lead full-grid">${noResults}</p>`;
}

function preorderOpen(dates) {
  return bakeryCalendar.pickupDates().some((date) => dates.includes(date));
}

function add(product, variant = 0, quantity = 1, addButton) {
  if (product.pickupDates && !preorderOpen(product.pickupDates)) {
    showToast("The preorder has no available pickup dates.");
    return;
  }
  const conflict = checkPickupForAdd(product, Boolean(addButton));
  if (conflict) {
    if (!addButton) {
      showToast(conflict);
      return;
    }
    let message = query("#product-pickup-conflict");
    if (!message) {
      message = document.createElement("p");
      message.id = "product-pickup-conflict";
      message.className = "pickup-message";
      message.setAttribute("role", "status");
      addButton.after(message);
    }
    const cartLink = document.createElement("a");
    cartLink.href = "#cart";
    cartLink.textContent = "View cart";
    message.replaceChildren(conflict + " ", cartLink);
    return;
  }
  query("#product-pickup-conflict")?.remove();
  addLine(product.id, variant, quantity);
  renderCart();
  analytics.addItems([{ product, variant, quantity }]);
  const { label } = variantFor(product, variant);
  showCartNotice(quantity + " × " + product.name + (label ? " · " + label : ""));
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
  if (!image) return `<div class="phb product-placeholder">${escapeHtml(name)}</div>`;
  const label =
    variantImages && product.options?.[variant] ? name + " · " + product.options[variant][0] : name;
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
  const mobile = `min(calc(100vw - 36px), ${(27 * ratio).toFixed(2)}svh, ${Math.ceil(216 * ratio)}px)`;
  const sizes = `(max-width: 760px) ${mobile}, min(48vw, ${(70 * ratio).toFixed(2)}vh, 680px)`;
  return `<img class="pim" ${photoAttributes(image, sizes)} fetchpriority="high" alt="${escapeHtml(label)}">${thumbnails}`;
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
  const disabled = unavailable(product) || price == null || noSlots;
  const purchaseLabel = noSlots
    ? "No preorder dates available"
    : preorder
      ? "Add preorder to cart"
      : "Add to cart";
  const award =
    product.name === "Rēwena sourdough"
      ? '<p class="product-award"><a href="https://indd.adobe.com/view/141ba661-c06d-4777-af51-eb867fbedfea" target="_blank" rel="noopener">Best Artisan Bread 2025</a><span>Head baker Rhys Harvey took first place with his rēwena at Baking New Zealand’s Artisan Bread Competition.</span></p>'
      : "";
  const pickup = product.digital || preorder ? "" : '<div id="product-pickup"></div>';
  const slicingNote = product.options?.some(([name]) => name === "Toast slice")
    ? "<small>Sandwich slices are thinner. Toast slices are thicker.</small>"
    : "";
  query("#pd").innerHTML =
    `<div class="product-navigation">${browseLinks(product)}</div><div class="cols pdg"><div>${productPhotos(product, variant, photo)}</div><div><h1>${escapeHtml(product.name)}</h1><p class="pp">${priceLabel(product, price)}</p><p class="tx">Tax included · preview catalogue</p>${preorder ? preorderDetails(preorder) : ""}<div class="eyebrow">Quantity:</div><div class="qty"><button type="button" aria-label="Decrease product quantity" ${quantity === 1 ? "disabled" : ""} data-quantity="-1">−</button><output aria-label="Product quantity">${quantity}</output><button type="button" aria-label="Increase product quantity" data-quantity="1">+</button></div>${productOptions(product, variant)}${slicingNote}<button class="pill${disabled ? " is-unavailable" : ""}" ${disabled ? "disabled" : "data-add-selection"}>${purchaseLabel}</button>${award}${pickup}${productCopy(product)}</div></div>`;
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
    if (card) add(productsById[card.dataset.addProduct]);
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
      add(selection.product, selection.variant, selection.quantity, action);
      return;
    }
    if (action.hasAttribute("data-photo")) selection.photo = Number(action.dataset.photo);
    else {
      selection.quantity = Math.max(1, selection.quantity + Number(action.dataset.quantity));
      panel.querySelector(".qty output").value = selection.quantity;
      const decrease = panel.querySelector('[data-quantity="-1"]');
      decrease.disabled = selection.quantity === 1;
      if (action === decrease && decrease.disabled)
        panel.querySelector('[data-quantity="1"]').focus();
      return;
    }
    renderSelection();
  });
}
