import { bakeryCalendar } from "../dist/dates/bakery-calendar.js";
import { escapeHtml } from "../dist/helpers/ui.js";

const { schedule, holidayRows, formatDate, walkInLabel, pickupLabel } = bakeryCalendar;
const bakeries = Object.keys(schedule.locations).map((name) => [
  name,
  name.toLowerCase().replaceAll(" ", "-"),
]);

function renderRow({ status, dates, range }) {
  const dateList = (range ? [dates[0], dates.at(-1)] : dates)
    .map((date) => `<time datetime="${date}">${escapeHtml(formatDate(date))}</time>`)
    .join(range ? " to " : ", ");
  return `<div${range ? " data-range" : ""}><dt>${dateList}</dt><dd>
    <p><strong>Walk-in</strong><span>${escapeHtml(walkInLabel(status))}</span></p>
    <p><strong>Online pickup</strong><span>${escapeHtml(pickupLabel(status))}</span></p>
  </dd></div>`;
}

export const holidayContent = {
  "holiday:options": bakeries
    .map(([name, id]) => `<option value="${id}">${escapeHtml(name)}</option>`)
    .join("\n"),
  "holiday:schedules": bakeries
    .map(([name, id]) => {
      const rows = holidayRows(name);
      const hours = rows.length
        ? `<dl>${rows.map(renderRow).join("\n")}</dl>`
        : "<p>Holiday hours and pickup are unconfirmed.</p>";
      return `<section class="holiday-bakery" id="${id}" tabindex="-1"><h2>${escapeHtml(name)}</h2>${hours}</section>`;
    })
    .join("\n"),
};
