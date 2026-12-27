import { contact, links } from "../data/business.js";

// Daily Bread's editable Auckland retail schedule. Update instructions are in MAINTENANCE.md.
export const schedule = {
  season: "Christmas 2026 and New Year 2027",
  source: "https://dailybread.co.nz/pages/christmas-hours",
  confirmationNote:
    "New Lynn’s holiday hours and exact opening times at the Kings Plant Barn cafés on limited-selection days are unconfirmed.",
  retailPickup: {
    leadDays: 3,
    cutoff: "12:00",
    start: "08:00",
    bookingDays: 28,
    deadlines: { "2026-12-24": "2026-12-21T12:00" },
  },
  locations: {
    "Point Chevalier": {
      address: "1210 Great North Road, Point Chev, Auckland 1022",
      hours: ["07:00", "15:00"],
    },
    Ponsonby: { address: "108 Ponsonby Road, Grey Lynn, Auckland 1011", hours: ["07:00", "15:00"] },
    Belmont: { address: "43 Eversleigh Road, Auckland 0622", hours: ["07:00", "15:00"] },
    Britomart: {
      address: "13 Galway Street, Auckland 1010",
      note: `Kitchen open 7am–2pm. <a href='${links.banquet}' target='_blank' rel='noopener'>Book the banquet table</a> · <a href='mailto:${contact.general}'>Venue hire enquiries</a>`,
      menu: "r",
      hours: ["07:00", "16:00"],
    },
    "New Lynn": {
      address: "34D Portage Road, New Lynn, Auckland 0600",
      note: `À la carte kitchen open Wed–Sun, 8am–2pm.`,
      menu: "l",
      hours: ["07:00", "15:00"],
    },
    "Federal St": {
      address: "33 Federal St, CBD, Auckland 1010",
      hours: ["07:00", "14:30"],
      weekdaysOnly: true,
      closesOnPublicHolidays: true,
    },
    Newmarket: {
      address: "8/10 Morrow St, Newmarket, Auckland 1023",
      hours: ["07:30", "15:00"],
      weekendHours: ["08:00", "15:00"],
      annualClosures: ["04-25"],
    },
    Botany: {
      address: "280 Botany Road, Golflands, Auckland 2013",
      note: `Inside Kings Plant Barn. Kitchen open Wed–Sun, 8am–2pm.`,
      menu: "b",
      hours: ["07:30", "15:00"],
    },
    Stonefields: {
      address: "86 Lunn Ave, Mount Wellington, Auckland 1072",
      note: `Inside Kings Plant Barn. Kitchen open Wed–Sun, 8.30am–2pm.`,
      menu: "b",
      hours: ["08:30", "15:00"],
    },
    Takapuna: {
      address: "11 Porana Road, Wairau Valley, Auckland 0627",
      note: `Inside Kings Plant Barn.`,
      hours: ["08:30", "15:00"],
      annualClosures: ["04-25"],
    },
  },
  // If a future season is missing, holiday dates require confirmation.
  annualDatesRequiringConfirmation: ["12-24", "12-25", "12-26", "12-31", "01-01", "01-02"],
  exceptions: [
    {
      dates: ["2026-12-24", "2026-12-28", "2026-12-31", "2027-01-04"],
      bakeries: [
        "Point Chevalier",
        "Ponsonby",
        "Belmont",
        "Britomart",
        "New Lynn",
        "Newmarket",
        "Botany",
        "Stonefields",
        "Takapuna",
      ],
      walkIn: "unconfirmed",
      pickup: "unconfirmed",
    },
    {
      dates: ["2026-12-25", "2026-12-26", "2027-01-01", "2027-01-02"],
      bakeries: ["Point Chevalier", "Ponsonby", "Belmont", "Britomart", "Newmarket"],
      walkIn: "closed",
      pickup: "unavailable",
    },
    {
      dates: ["2026-12-25", "2026-12-26", "2027-01-01", "2027-01-02"],
      bakeries: ["New Lynn"],
      walkIn: "unconfirmed",
      pickup: "unconfirmed",
    },
    {
      dates: ["2026-12-25", "2027-01-01"],
      bakeries: ["Botany", "Stonefields", "Takapuna"],
      walkIn: "closed",
      pickup: "unavailable",
    },
    {
      dates: ["2026-12-26", "2027-01-02"],
      bakeries: ["Botany", "Stonefields", "Takapuna"],
      walkIn: "open",
      pickup: "unconfirmed",
      note: "Limited selection",
    },
    {
      from: "2026-12-18",
      through: "2027-01-10",
      bakeries: ["Federal St"],
      walkIn: "closed",
      pickup: "unavailable",
    },
    {
      dates: ["2027-01-11"],
      bakeries: ["Federal St"],
      walkIn: "regular",
      pickup: "available",
      note: "Reopens",
    },
  ],
};
