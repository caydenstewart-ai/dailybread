import { readFileSync, writeFileSync } from "node:fs";
import { pathToFileURL } from "node:url";

// The theme reuses the static site's tested date, delivery and pickup code. Shopify keeps every
// asset in one folder, so each copy differs only in its import names, which the import map in
// theme/layout/theme.liquid resolves. Edit the file in dist/, then run this script.
const copies = {
  "bakery-calendar.js": "bakery-calendar.js",
  "data/public-holidays.js": "public-holidays.js",
  "shop/delivery.js": "delivery.js",
  "shop/order.js": "order.js",
  "pickup.js": "pickup.js",
  "ui.js": "ui.js",
};
const modules = {
  "analytics.js": "cart-stubs",
  "review.js": "cart-stubs",
  "bakery-schedule.js": "theme-config",
  "business.js": "theme-config",
  "cart-model.js": "cart-state",
  "cart-view.js": "cart-view",
  "bakery-calendar.js": "bakery-calendar",
  "public-holidays.js": "public-holidays",
  "delivery.js": "delivery",
  "ui.js": "ui",
};

export const themeCopies = () =>
  Object.entries(copies).map(([source, asset]) => [
    "theme/assets/" + asset,
    readFileSync("dist/" + source, "utf8").replace(
      / from "\.[^"]*\/([\w-]+\.js)"/g,
      (match, file) => {
        if (!modules[file]) throw new Error(`${source} imports ${file}, which the theme lacks`);
        return ` from "${modules[file]}"`;
      },
    ),
  ]);

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href)
  for (const [path, contents] of themeCopies()) writeFileSync(path, contents);
