import { bakeryCalendar } from "./bakery-calendar.js";
import { schedule } from "./bakery-schedule.js";
import { productsById } from "./catalogue.js";
import { gallery } from "./data/business.js";
import { faqSections } from "./data/faq.js";
import { cafeMenus } from "./data/menus.js";
import { directionsUrl, escapeHtml, query } from "./ui.js";

let menuKey = "b";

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
        `<li><strong>${escapeHtml(name)}</strong> · ${escapeHtml(address)} · <a href="${directionsUrl(address)}" target="_blank" rel="noopener" aria-label="Directions to ${escapeHtml(name)}">Directions</a></li>`,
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
      <div class="location-actions"><a href="${directionsUrl(address)}" target="_blank" rel="noopener" aria-label="Directions to ${name}">Directions</a>
      ${menu ? `<a href="#menu" data-menu="${menu}" aria-label="View menu for ${name}">View menu</a>` : ""}<a href="/holiday-hours#${escapeHtml(anchor)}" aria-label="Holiday hours for ${name}">Holiday hours</a></div></article>`;
    })
    .join("");
}

export function initContent() {
  query("#footer-locations").innerHTML = Object.entries(schedule.locations)
    .map(
      ([name, { address }]) =>
        `<a href="${directionsUrl(address)}" target="_blank" rel="noopener"><strong>${escapeHtml(name)}</strong><span>${escapeHtml(address)}</span><span>${escapeHtml(bakeryCalendar.regularHours(name))}</span></a>`,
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
      return `<img src="${escapeHtml(images[photo])}" alt="${escapeHtml(name)}">`;
    })
    .join("");
  const holidayPickup = query("#delivery-holiday-pickup");
  const deadlines = bakeryCalendar.pickupDeadlineLabels(bakeryCalendar.aucklandNow().date);
  holidayPickup.hidden = deadlines.length === 0;
  holidayPickup.querySelector("p").textContent = deadlines.join(" ");
  renderLocations();
  showMenu();
  document.addEventListener("click", (event) => {
    const menu = event.target.closest("[data-menu]")?.dataset.menu;
    if (!menu) return;
    menuKey = menu;
    showMenu();
  });
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) renderLocations();
  });
}
