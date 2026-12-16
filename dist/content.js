import { analytics } from "./analytics.js";
import { bakeryCalendar } from "./bakery-calendar.js";
import { schedule } from "./bakery-schedule.js";
import { productsById } from "./catalogue.js";
import { delivery, gallery, holidayDelivery } from "./data/business.js";
import { faqSections } from "./data/faq.js";
import { cafeMenus } from "./data/menus.js";
import { findZone } from "./shop/delivery.js";
import { directionsUrl, escapeHtml, money, query } from "./ui.js";

let menuKey = "b";
export const activeMenu = () => menuKey;

function showMenu() {
  const { kitchenHours, sections } = cafeMenus[menuKey];
  query("#mtabs").innerHTML = Object.entries(cafeMenus)
    .map(
      ([key, menu]) =>
        `<button class="chip ${key === menuKey ? "on" : ""}" data-menu="${key}">${escapeHtml(menu.name)}</button>`,
    )
    .join("");
  query("#mkt").textContent = kitchenHours;
  query("#menu-addresses").innerHTML = Object.entries(schedule.locations)
    .filter(([, location]) => location.menu === menuKey)
    .map(
      ([name, { address }]) =>
        `<li><strong>${escapeHtml(name)}</strong> · ${escapeHtml(address)} · <a href="${directionsUrl(address)}" target="_blank" rel="noopener" data-directions-location="${escapeHtml(name)}" data-directions-source="menu" aria-label="Directions to ${escapeHtml(name)}">Directions</a></li>`,
    )
    .join("");
  query("#mbody").innerHTML =
    '<div class="cols">' +
    sections
      .map(
        ([heading, items]) =>
          `<div class="ms"><div class="eyebrow">${escapeHtml(heading)}</div>` +
          items
            .map(
              ([name, description, price, extras]) =>
                `<div class="mi"><div><strong>${escapeHtml(name)}</strong>${description ? `<br><span>${escapeHtml(description)}</span>` : ""}${extras ? `<br><span>Add ${escapeHtml(extras)}</span>` : ""}</div><span>${price.startsWith("+") ? price : "$" + price}</span></div>`,
            )
            .join("") +
          "</div>",
      )
      .join("") +
    "</div>";
}

export function renderLocations(now = new Date()) {
  const localDay = bakeryCalendar.aucklandNow(now).date;
  query("#locs").innerHTML = Object.entries(schedule.locations)
    .map(([location, { address, note, menu }]) => {
      const status = bakeryCalendar.bookingStatus(location, localDay);
      const today = bakeryCalendar.walkInLabel(status);
      const pickup = bakeryCalendar.pickupLabel(status);
      const anchor = location.toLowerCase().replaceAll(" ", "-");
      const name = escapeHtml(location);
      return `<article class="bakery-location"><h3>${name}</h3><strong>Walk-in today · ${escapeHtml(today)}</strong>
      <span>Online pickup hours · ${escapeHtml(pickup)}</span>
      <address>${escapeHtml(address)}</address>${note ? `<p>${note}</p>` : ""}
      <div class="location-actions"><a href="${directionsUrl(address)}" target="_blank" rel="noopener" data-directions-location="${name}" data-directions-source="locations" aria-label="Directions to ${name}">Directions</a>
      ${menu ? `<a href="#menu" data-menu="${menu}" aria-label="View menu for ${name}">View menu</a>` : ""}<a href="/holiday-hours#${escapeHtml(anchor)}" aria-label="Holiday hours for ${name}">Holiday hours</a></div></article>`;
    })
    .join("");
}

function initDeliveryInformation() {
  const { aucklandNow, formatDate, formatTime, pickupDeadlineLabels } = bakeryCalendar;
  const today = aucklandNow().date;
  const { christmasEve, nationwideLastDispatch, ruralLastDispatch, localClosures } =
    holidayDelivery;
  const deadlines = pickupDeadlineLabels(today);
  const christmasEveCutoff = schedule.retailPickup.deadlines[christmasEve];
  if (today <= christmasEve && christmasEveCutoff) {
    const [day, time] = christmasEveCutoff.split("T");
    deadlines.push(
      `For local delivery on ${formatDate(christmasEve)}, order before ${formatTime(time)} on ${formatDate(day)} (Auckland time).`,
      `For nationwide Christmas orders, choose dispatch by ${formatDate(nationwideLastDispatch)}, or ${formatDate(ruralLastDispatch)} for rural addresses.`,
    );
  }
  const upcomingClosures = localClosures.filter((date) => date >= today).map(formatDate);
  if (upcomingClosures.length) {
    deadlines.push(
      "Local delivery is unavailable on " +
        new Intl.ListFormat("en-NZ").format(upcomingClosures) +
        ".",
    );
  }
  const holiday = query("#delivery-holiday-pickup");
  holiday.hidden = !deadlines.length;
  holiday.querySelector("ul").replaceChildren(
    ...deadlines.map((deadline) => {
      const item = document.createElement("li");
      item.textContent = deadline;
      return item;
    }),
  );

  const form = query("#delivery-postcode-form");
  const postcode = query("#delivery-postcode");
  const result = query("#delivery-postcode-result");
  const alternative = query("#delivery-pickup-alternative");
  postcode.addEventListener("input", () => {
    postcode.removeAttribute("aria-invalid");
    result.textContent = "";
    alternative.hidden = true;
  });
  postcode.addEventListener("invalid", () => {
    postcode.setAttribute("aria-invalid", "true");
    result.textContent = "Enter a four-digit NZ postcode.";
    alternative.hidden = true;
    analytics.deliveryFailure("invalid_postcode", "delivery_page");
  });
  form.addEventListener("submit", (event) => {
    event.preventDefault();
    const zone = findZone(postcode.value);
    result.textContent = zone
      ? `${zone.name} local delivery costs ${money(zone.fee)}. Minimum order ${money(delivery.minimum)}. Free on orders over ${money(delivery.freeAbove)}.`
      : "This postcode is outside our local delivery area.";
    alternative.hidden = Boolean(zone);
    if (!zone) analytics.deliveryFailure("out_of_area", "delivery_page");
  });
}

export function initContent() {
  query("#footer-locations").innerHTML = Object.entries(schedule.locations)
    .map(
      ([name, { address }]) =>
        `<a href="${directionsUrl(address)}" target="_blank" rel="noopener" data-directions-location="${escapeHtml(name)}" data-directions-source="footer"><strong>${escapeHtml(name)}</strong><span>${escapeHtml(address)}</span><span>${escapeHtml(bakeryCalendar.regularHours(name))}</span></a>`,
    )
    .join("");
  query("#faqb").innerHTML = faqSections
    .map(
      ([section, entries]) =>
        `<div class="ms"><div class="eyebrow">${escapeHtml(section)}</div>` +
        entries
          .map(
            ([question, answer]) =>
              `<details><summary>${escapeHtml(question)}</summary><p class="lead faq-answer">${answer}</p></details>`,
          )
          .join("") +
        "</div>",
    )
    .join("");
  query("#strip2").innerHTML = gallery.bread
    .map(([id, photo]) => {
      const { name, images } = productsById[id];
      return `<img loading="lazy" src="${escapeHtml(images[photo])}" alt="${escapeHtml(name)}">`;
    })
    .join("");
  initDeliveryInformation();
  renderLocations();
  showMenu();
  document.addEventListener("click", (event) => {
    const menu = event.target.closest("[data-menu]")?.dataset.menu;
    if (!Object.hasOwn(cafeMenus, menu) || menu === menuKey) return;
    menuKey = menu;
    showMenu();
    if (query("#v-menu").classList.contains("on")) analytics.menuView(menu);
  });
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) renderLocations();
  });
}
