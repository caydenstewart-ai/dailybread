import { bakeryCalendar } from "./bakery-calendar.js";

const { schedule, holidayRows, walkInLabel, pickupLabel, formatDate, formatTime } = bakeryCalendar;
const menuToggle = document.querySelector("#holiday-menu");
const holidayNav = document.querySelector("#nav");
menuToggle.onclick = () => {
  const open = holidayNav.classList.toggle("mobile-open");
  menuToggle.setAttribute("aria-expanded", String(open));
  menuToggle.textContent = open ? "Close" : "Menu";
};
document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && holidayNav.classList.contains("mobile-open")) {
    menuToggle.click();
    menuToggle.focus();
  }
});
document.querySelector("#holiday-season").textContent = schedule.season;
document.querySelector("#holiday-source").href = schedule.source;
const deadlineText = Object.entries(schedule.retailPickup.deadlines).map(
  ([pickupDate, deadline]) => {
    const [day, time] = deadline.split("T");
    return (
      "Published order cutoff for " +
      formatDate(pickupDate) +
      " pickup is " +
      formatTime(time) +
      " on " +
      formatDate(day) +
      " (Auckland time), where pickup is confirmed."
    );
  },
);
const cutoff = document.querySelector("#holiday-cutoff");
cutoff.textContent = deadlineText.join(" ");
cutoff.hidden = !deadlineText.length;

const jump = document.querySelector("#holiday-jump");
jump.addEventListener("change", () => {
  if (jump.value) location.hash = jump.value;
});
const grid = document.querySelector("#holiday-grid");
for (const name of Object.keys(schedule.locations)) {
  const id = name.toLowerCase().replaceAll(" ", "-");
  jump.add(new Option(name, id));

  const section = document.createElement("section");
  section.className = "holiday-bakery";
  section.id = id;
  section.tabIndex = -1;
  const title = document.createElement("h2");
  title.textContent = name;
  section.append(title);
  const list = document.createElement("dl");
  for (const { status, dates, range } of holidayRows(name)) {
    const row = document.createElement("div");
    const term = document.createElement("dt");
    const displayDates = range ? [dates[0], dates.at(-1)] : dates;
    for (const [index, date] of displayDates.entries()) {
      if (index) term.append(range ? " to " : ", ");
      const time = document.createElement("time");
      time.dateTime = date;
      time.textContent = formatDate(date);
      term.append(time);
    }
    const details = document.createElement("dd");
    for (const [label, value] of [
      ["Walk-in", walkInLabel(status)],
      ["Online pickup", pickupLabel(status)],
    ]) {
      const line = document.createElement("p");
      const heading = document.createElement("strong");
      heading.textContent = label;
      const content = document.createElement("span");
      content.textContent = value;
      line.append(heading, content);
      details.append(line);
    }
    row.append(term, details);
    list.append(row);
  }
  if (!list.childElementCount) {
    const unknown = document.createElement("p");
    unknown.textContent = "Holiday hours and pickup are unconfirmed.";
    section.append(unknown);
  } else {
    section.append(list);
  }
  grid.append(section);
}
// A direct link from a location may load before its schedule section exists.
function showSelectedBakery() {
  const id = location.hash.slice(1);
  const bakery = document.getElementById(id);
  if (!bakery?.classList.contains("holiday-bakery")) return;
  jump.value = id;
  bakery.focus({ preventScroll: true });
  bakery.scrollIntoView();
}
window.addEventListener("hashchange", showSelectedBakery);
showSelectedBakery();
