export const contact = {
  general: "hello@dailybread.co.nz",
  orders: "orders@dailybread.co.nz",
  wholesale: "oscar@dailybread.co.nz",
  careers: "APPLY@DAILYBREAD.CO.NZ",
};

export const links = {
  instagram: "https://www.instagram.com/dailybreadnz/",
  facebook: "https://www.facebook.com/dailybreadnz/",
  catering: "https://daily-bread-catering.deliverectdirect.com",
  banquet: "https://daily-bread.resos.com/booking",
  delivery: "https://dailybread.co.nz/pages/delivery",
};

export const delivery = {
  minimum: 25,
  freeAbove: 120,
  // Unconfirmed policy: emailed gift cards currently count towards the local delivery minimum
  // and free-delivery threshold, as they always have here. Ask Daily Bread before changing it.
  giftCardsCountTowardsThresholds: true,
  nationwideFreeAbove: 150,
  nationwideRates: { northIsland: 20, southIsland: 25 },
  leadDays: 3,
  cutoff: "12:00",
  bookingDays: 28,
  closedMonthDays: ["12-25", "12-26", "01-01", "01-02"],
  zones: [
    { name: "Neighbouring", fee: 7, postcodes: "1011 1021 1022 1024 1025 1026 0622" },
    {
      name: "Central",
      fee: 12,
      postcodes:
        "1010 1023 1042 1041 1050 1052 1071 1051 1060 1061 1072 0600 0602 0610 0612 0620 0629 0626 0627 0624",
    },
    { name: "West", fee: 17, postcodes: "0604 0616 0618 0814" },
  ],
};

// Christmas and New Year messaging for the season starting in this year. Closure days come
// from delivery.closedMonthDays, which also filters the delivery and dispatch date pickers.
const holidaySeasonStart = 2026;

export const holidayDelivery = {
  christmasEve: "2026-12-24",
  nationwideLastDispatch: "2026-12-22",
  ruralLastDispatch: "2026-12-21",
  localClosures: delivery.closedMonthDays.map(
    (monthDay) => holidaySeasonStart + Number(monthDay < "07") + "-" + monthDay,
  ),
};

export const gallery = {
  hero: "bakehouse.jpg",
  founders: "founders-group.jpg",
  cateringMain: "catering-sandwich-trays.jpg",
  cateringPicnic: "catering-pastry-picnic.jpg",
  cateringOrders: "catering-bagged-orders.jpg",
  seasonal: ["photo-d86f44a26593.jpg", "photo-150f8b6aff66.jpg", "photo-945c071a7567.jpg"],
  bread: [
    [38, 0],
    [43, 0],
    [37, 0],
    [25, 1],
  ],
  featured: [0, 1, 29, 3],
};
