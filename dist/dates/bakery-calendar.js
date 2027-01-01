import { schedule as bakerySchedule } from "./bakery-schedule.js";
import { aucklandHolidays } from "../data/public-holidays.js";

export function createBakeryCalendar(schedule) {
  const localClock = new Intl.DateTimeFormat("en-NZ", {
    timeZone: "Pacific/Auckland",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  });
  const dateLabel = new Intl.DateTimeFormat("en-NZ", {
    timeZone: "UTC",
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
  });
  const dateOnly = (key) => new Date(key + "T00:00:00Z");
  const dateKey = (date) => date.toISOString().slice(0, 10);
  const validDate = (key) =>
    typeof key === "string" &&
    /^\d{4}-\d{2}-\d{2}$/.test(key) &&
    Number.isFinite(dateOnly(key).getTime()) &&
    dateKey(dateOnly(key)) === key;
  const validTime = (time) => typeof time === "string" && /^([01]\d|2[0-3]):[0-5]\d$/.test(time);
  const validHours = (hours) =>
    Array.isArray(hours) && hours.length === 2 && hours.every(validTime) && hours[0] < hours[1];
  const validMonthDay = (key) => typeof key === "string" && validDate("2000-" + key);
  function addDays(key, count) {
    const date = dateOnly(key);
    date.setUTCDate(date.getUTCDate() + count);
    return dateKey(date);
  }

  function expandDates(row) {
    if (row.dates !== undefined) {
      if (
        row.from !== undefined ||
        row.through !== undefined ||
        !Array.isArray(row.dates) ||
        !row.dates.length ||
        !row.dates.every(validDate)
      )
        throw new Error("Invalid holiday dates");
      return row.dates;
    }
    if (
      !validDate(row.from) ||
      !validDate(row.through) ||
      row.through < row.from ||
      row.through > addDays(row.from, 365)
    )
      throw new Error("Invalid holiday date range");
    const dates = [];
    for (let key = row.from; key <= row.through; key = addDays(key, 1)) dates.push(key);
    return dates;
  }

  function validateRetailPickup(rules) {
    if (
      !rules ||
      !Number.isInteger(rules.leadDays) ||
      rules.leadDays < 1 ||
      !Number.isInteger(rules.bookingDays) ||
      rules.bookingDays < 1 ||
      !validTime(rules.cutoff) ||
      !validTime(rules.start) ||
      !rules.deadlines ||
      typeof rules.deadlines !== "object"
    )
      throw new Error("Invalid retail pickup rules");
    for (const [date, deadline] of Object.entries(rules.deadlines)) {
      const [day, time, extra] = typeof deadline === "string" ? deadline.split("T") : [];
      if (
        extra !== undefined ||
        !validDate(date) ||
        !validDate(day) ||
        !validTime(time) ||
        day >= date
      ) {
        throw new Error("Invalid pickup deadline for " + date);
      }
    }
  }

  function validateLocation(name, location) {
    if (
      !validHours(location.hours) ||
      (location.weekendHours !== undefined && !validHours(location.weekendHours)) ||
      (location.annualClosures !== undefined &&
        (!Array.isArray(location.annualClosures) || !location.annualClosures.every(validMonthDay)))
    )
      throw new Error("Invalid opening hours for " + name);
  }

  function validateException(row) {
    const hasHours = row.hours !== undefined;
    const hasPickupStart = row.pickupFrom !== undefined;
    const pickupAvailable = row.pickup === "available";
    const validStatus =
      ["closed", "open", "unconfirmed", "regular"].includes(row.walkIn) &&
      ["available", "unavailable", "unconfirmed"].includes(row.pickup);
    const validAvailability =
      row.walkIn === "closed"
        ? row.pickup === "unavailable"
        : !pickupAvailable || row.walkIn === "regular" || hasHours;
    if (
      !Array.isArray(row.bakeries) ||
      !row.bakeries.length ||
      !validStatus ||
      !validAvailability ||
      (hasHours && (row.walkIn !== "open" || !validHours(row.hours))) ||
      (row.note !== undefined && typeof row.note !== "string") ||
      (hasPickupStart && (!pickupAvailable || !validTime(row.pickupFrom)))
    )
      throw new Error("Invalid holiday hours or pickup override");
  }

  function indexExceptions(exceptions, locations) {
    const lookup = new Map();
    for (const row of exceptions) {
      validateException(row);
      const dates = expandDates(row);
      for (const name of row.bakeries) {
        if (!Object.hasOwn(locations, name)) throw new Error("Unknown bakery " + name);
        for (const date of dates) {
          const key = name + "|" + date;
          if (lookup.has(key)) throw new Error("Overlapping schedule entries for " + key);
          lookup.set(key, row);
        }
      }
    }
    return lookup;
  }

  function validateSchedule(data) {
    const { locations, retailPickup, exceptions, annualDatesRequiringConfirmation } = data;
    if (
      !data.season?.trim() ||
      !/^https:\/\//.test(data.source) ||
      !locations ||
      !Object.keys(locations).length ||
      !Array.isArray(exceptions) ||
      !Array.isArray(annualDatesRequiringConfirmation) ||
      !annualDatesRequiringConfirmation.every(validMonthDay)
    )
      throw new Error("Invalid bakery schedule");
    validateRetailPickup(retailPickup);
    for (const [name, location] of Object.entries(locations)) validateLocation(name, location);
    return indexExceptions(exceptions, locations);
  }

  const exceptionsByDate = validateSchedule(schedule);
  function aucklandNow(now = new Date()) {
    const { year, month, day, hour, minute } = Object.fromEntries(
      localClock.formatToParts(now).map(({ type, value }) => [type, value]),
    );
    return { date: year + "-" + month + "-" + day, time: hour + ":" + minute };
  }
  function formatTime(time) {
    const [hour, minutes] = time.split(":").map(Number);
    return (
      (hour % 12 || 12) +
      (minutes ? ":" + String(minutes).padStart(2, "0") : "") +
      (hour < 12 ? "am" : "pm")
    );
  }
  function displayHours(hours) {
    return hours.map(formatTime).join(" – ");
  }
  function regularHours(name) {
    const location = schedule.locations[name];
    const qualifier = location.weekdaysOnly
      ? ", Mon–Fri"
      : location.weekendHours
        ? " (" + displayHours(location.weekendHours) + " weekends)"
        : "";
    return displayHours(location.hours) + qualifier;
  }
  function bookingStatus(name, key) {
    const location = Object.hasOwn(schedule.locations, name) ? schedule.locations[name] : null;
    if (!location || !validDate(key)) return { walkIn: "unconfirmed", pickup: "unconfirmed" };

    const row = exceptionsByDate.get(name + "|" + key);
    const monthDay = key.slice(5);
    const weekend = [0, 6].includes(dateOnly(key).getUTCDay());
    const baseClosed =
      (location.weekdaysOnly && weekend) ||
      (location.closesOnPublicHolidays && aucklandHolidays.has(key)) ||
      location.annualClosures?.includes(monthDay);
    const regular = (weekend && location.weekendHours) || location.hours;

    if (!row && schedule.annualDatesRequiringConfirmation.includes(monthDay) && !baseClosed) {
      return { walkIn: "unconfirmed", pickup: "unconfirmed" };
    }
    const walkIn =
      row?.walkIn === "regular" || !row ? (baseClosed ? "closed" : "open") : row.walkIn;
    const hours = walkIn === "open" ? (row?.walkIn === "open" ? row.hours : regular) : undefined;
    let pickup = walkIn === "closed" ? "unavailable" : (row?.pickup ?? "available");
    const opens =
      hours && (row?.pickupFrom || [hours[0], schedule.retailPickup.start].sort().at(-1));
    if (pickup === "available" && (!opens || opens < hours[0] || opens >= hours[1]))
      pickup = "unconfirmed";
    return { walkIn, hours, pickup, opens, note: row?.note };
  }
  function walkInLabel({ walkIn, hours, note }) {
    if (walkIn === "closed") return "Closed";
    if (walkIn === "unconfirmed") return "Hours unconfirmed";
    const label = hours ? displayHours(hours) : "Open · exact hours unconfirmed";
    return note ? label + " · " + note : label;
  }
  function pickupLabel({ pickup, opens }) {
    if (pickup === "available") return "From " + formatTime(opens);
    return pickup === "unavailable" ? "Unavailable" : "Unconfirmed · booking paused";
  }
  function pickupIssue(name, key, now = aucklandNow()) {
    const status = bookingStatus(name, key);
    if (status.walkIn === "closed") return "The bakery is closed on that date.";
    if (status.pickup === "unconfirmed")
      return "Pickup at this bakery is unconfirmed for that date.";
    if (status.pickup !== "available") return "Pickup at this bakery is unavailable on that date.";
    const { leadDays, cutoff, bookingDays, deadlines } = schedule.retailPickup;
    const current = now.date + "T" + now.time;
    const standard = addDays(key, -leadDays) + "T" + cutoff;
    const deadline = deadlines[key] && deadlines[key] < standard ? deadlines[key] : standard;
    if (current >= deadline) return "The Auckland order cutoff for that date has passed.";
    const first = now.time < cutoff ? leadDays : leadDays + 1;
    if (key >= addDays(now.date, first + bookingDays))
      return "The date is outside the pickup booking window.";
    return "";
  }
  function pickupDates(name, now = aucklandNow()) {
    const { leadDays, cutoff, bookingDays } = schedule.retailPickup;
    const first = now.time < cutoff ? leadDays : leadDays + 1;
    const names = name ? [name] : Object.keys(schedule.locations);
    const dates = [];
    for (let offset = first; offset < first + bookingDays; offset++) {
      const key = addDays(now.date, offset);
      if (names.some((bakery) => !pickupIssue(bakery, key, now))) dates.push(key);
    }
    return dates;
  }

  function holidayRows(name) {
    return schedule.exceptions
      .filter((row) => row.bakeries.includes(name))
      .map((row) => {
        const dates = expandDates(row).map((key) => ({ key, ...bookingStatus(name, key) }));
        // A shared date row collapses when its displayed hours and pickup status match.
        const groups = new Map();
        for (const status of dates) {
          const signature = JSON.stringify([walkInLabel(status), pickupLabel(status)]);
          if (!groups.has(signature)) groups.set(signature, { status, dates: [] });
          groups.get(signature).dates.push(status.key);
        }
        return [...groups.values()].map((group) => ({
          ...group,
          range: !row.dates && groups.size === 1,
        }));
      })
      .flat()
      .sort((a, b) => a.dates[0].localeCompare(b.dates[0]));
  }
  function pickupDeadlineLabels(fromDate = "") {
    return Object.entries(schedule.retailPickup.deadlines)
      .filter(([date]) => date >= fromDate)
      .map(([pickupDate, deadline]) => {
        const [day, time] = deadline.split("T");
        const pickupLabel = dateLabel.format(dateOnly(pickupDate));
        const orderDay = dateLabel.format(dateOnly(day));
        return `For pickup on ${pickupLabel}, order before ${formatTime(time)} on ${orderDay} (Auckland time), where pickup is confirmed.`;
      });
  }

  // True once every date in the holiday notice is in the past.
  function holidaySeasonOver(today) {
    return schedule.exceptions.every((row) => expandDates(row).every((date) => date < today));
  }

  return {
    schedule,
    validateSchedule,
    aucklandNow,
    addDays,
    regularHours,
    bookingStatus,
    walkInLabel,
    pickupLabel,
    pickupIssue,
    pickupDates,
    pickupDeadlineLabels,
    holidayRows,
    holidaySeasonOver,
    formatTime,
    validDate,
    formatDate: (key) => dateLabel.format(dateOnly(key)),
  };
}

export const bakeryCalendar = createBakeryCalendar(bakerySchedule);
