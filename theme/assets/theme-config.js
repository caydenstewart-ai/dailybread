// The bakery schedule and delivery rules, as edited in the theme editor. The footer and
// "Pickup and delivery rules" sections print them into the page as JSON.
const read = (id) => JSON.parse(document.getElementById(id).textContent);
const rules = read("fulfilment-rules");

const list = (text) =>
  String(text ?? "")
    .split(/[,\n]+/)
    .map((item) => item.trim())
    .filter(Boolean);

// "2026-12-25, 2026-12-26" is a list of dates; "2026-12-18 to 2027-01-10" is a range.
function dates(text) {
  const range = /^\s*(\S+)\s+to\s+(\S+)\s*$/.exec(text);
  return range ? { from: range[1], through: range[2] } : { dates: list(text) };
}

const optionalHours = (opens, closes) => (opens || closes ? [opens, closes] : undefined);

const locations = Object.fromEntries(
  read("bakery-data").map((bakery) => [
    bakery.name.trim(),
    {
      address: bakery.address,
      hours: [bakery.opens, bakery.closes],
      weekendHours: optionalHours(bakery.weekendOpens, bakery.weekendCloses),
      weekdaysOnly: bakery.weekdaysOnly,
      closesOnPublicHolidays: bakery.closesOnPublicHolidays,
      annualClosures: list(bakery.annualClosures),
    },
  ]),
);

export const schedule = {
  season: rules.season,
  source: rules.source,
  retailPickup: {
    leadDays: rules.pickupLeadDays,
    cutoff: rules.pickupCutoff,
    start: rules.pickupStart,
    bookingDays: rules.pickupBookingDays,
    deadlines: Object.fromEntries(
      rules.deadlines.map(({ date, orderBy }) => [date.trim(), orderBy.trim().replace(" ", "T")]),
    ),
  },
  locations,
  annualDatesRequiringConfirmation: list(rules.confirmDays),
  exceptions: rules.closures.map((row) => ({
    ...dates(row.dates),
    bakeries: list(row.bakeries),
    walkIn: row.walkIn,
    pickup: row.pickup,
    hours: optionalHours(row.opens, row.closes),
    note: row.note || undefined,
  })),
};

export const delivery = {
  minimum: rules.minimum,
  freeAbove: rules.freeAbove,
  giftCardsCountTowardsThresholds: rules.giftCardsCount,
  leadDays: rules.deliveryLeadDays,
  cutoff: rules.deliveryCutoff,
  bookingDays: rules.deliveryBookingDays,
  closedMonthDays: list(rules.deliveryClosedDays),
  zones: rules.zones.map(({ name, fee, postcodes }) => ({
    name,
    fee,
    postcodes: list(postcodes.replace(/\s+/g, ",")).join(" "),
  })),
};
