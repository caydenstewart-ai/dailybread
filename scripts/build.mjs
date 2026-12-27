import { readFile, writeFile, rm } from "node:fs/promises";
import { join } from "node:path";
import { bakeryCalendar } from "../dist/dates/bakery-calendar.js";
import { schedule } from "../dist/dates/bakery-schedule.js";
import { contact, delivery, gallery, links } from "../dist/data/business.js";
import { productsById } from "../dist/data/catalogue.js";
import { photoSources } from "../dist/data/photo-sources.js";
import { escapeHtml } from "../dist/helpers/ui.js";
import { headersFile } from "./headers.mjs";
import { holidayContent } from "./holiday-content.mjs";
import { crawlerFiles, pages, seoHead, siteOrigin } from "./seo.mjs";

const publicDelivery = {
  ...delivery,
  zones: delivery.zones.map((zone) => ({
    ...zone,
    postcodesLabel: zone.postcodes.split(" ").join(", "),
  })),
};
const settings = {
  contact,
  delivery: publicDelivery,
  gallery,
  links,
  schedule,
  pickupDeadline: bakeryCalendar.pickupDeadlineLabels().join(" "),
  photos: {
    ...Object.fromEntries(
      Object.entries(gallery)
        .filter(([, path]) => typeof path === "string" && photoSources[path])
        .map(([key, path]) => [key, photoSources[path][2]]),
    ),
    seasonal: gallery.seasonal.map((path) => photoSources[path][2]),
  },
  products: productsById,
};
const pickupOptions = Object.keys(schedule.locations)
  .map(
    (name) =>
      `<option value="${escapeHtml(name)}">${escapeHtml(name === "Federal St" ? "Federal St · Mon–Fri" : name)}</option>`,
  )
  .join("");
const check = process.argv.includes("--check");
const publish = process.argv.includes("--public");
const origin = siteOrigin(publish);

async function writeOutput(file, contents) {
  const destination = join("dist", file);
  if (check) {
    const existing = await readFile(destination, "utf8").catch((error) => {
      if (error.code === "ENOENT") return null;
      throw error;
    });
    if (existing !== contents)
      throw new Error(destination + " is stale. Run pnpm build with the same build flags.");
  } else if (contents === null) {
    await rm(destination, { force: true });
  } else {
    await writeFile(destination, contents);
  }
}

const builtPages = {};
for (const [file, page] of Object.entries(pages)) {
  let html = await readFile(join("templates", file), "utf8");
  if (!html.includes("<!-- seo:head -->"))
    throw new Error(file + " is missing its metadata marker.");
  html = html.replace("<!-- seo:head -->", () => seoHead(page, origin, publish));
  const includes = Array.from(html.matchAll(/<!-- include:(views\/[a-z-]+\.html) -->/g));
  for (const [placeholder, path] of includes) {
    const partial = (await readFile(join("templates", path), "utf8")).trimEnd();
    html = html.replace(placeholder, () => partial);
  }
  for (const [marker, contents] of Object.entries(holidayContent)) {
    html = html.replace(`<!-- ${marker} -->`, () => contents);
  }
  html = html.replaceAll("<!-- pickup:options -->", () => pickupOptions);
  html = html.replaceAll(/\{\{([\w.]+)\}\}/g, (_, key) => {
    const value = key.split(".").reduce((object, part) => object?.[part], settings);
    if (typeof value !== "string" && typeof value !== "number")
      throw new Error("Unknown template setting " + key);
    return escapeHtml(value);
  });
  if (!settings.pickupDeadline) html = html.replace('<p id="holiday-cutoff"></p>', "");
  builtPages[file] = html;
  await writeOutput(file, html);
}
await writeOutput("_headers", headersFile(builtPages));
for (const [file, contents] of Object.entries(crawlerFiles(origin, publish))) {
  await writeOutput(file, contents);
}
