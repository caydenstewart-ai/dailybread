import { readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { schedule } from "../dist/bakery-schedule.js";
import { contact, delivery, gallery, links } from "../dist/data/business.js";
import { productsById } from "../dist/catalogue.js";
import { escapeHtml } from "../dist/ui.js";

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
  products: productsById,
};
const pages = ["index.html", "holiday-hours.html", "pastry-card-preview.html"];
const check = process.argv.includes("--check");

for (const file of pages) {
  let html = await readFile(join("templates", file), "utf8");
  const includes = Array.from(html.matchAll(/<!-- include:(views\/[a-z-]+\.html) -->/g));
  for (const [placeholder, path] of includes) {
    const partial = (await readFile(join("templates", path), "utf8")).trimEnd();
    html = html.replace(placeholder, () => partial);
  }
  html = html.replaceAll(/\{\{([\w.]+)\}\}/g, (_, key) => {
    const value = key.split(".").reduce((object, part) => object?.[part], settings);
    if (typeof value !== "string" && typeof value !== "number")
      throw new Error("Unknown template setting " + key);
    return escapeHtml(value);
  });
  const destination = join("dist", file);
  if (check) {
    if ((await readFile(destination, "utf8")) !== html)
      throw new Error(destination + " is stale. Run pnpm build.");
  } else {
    await writeFile(destination, html);
  }
}
