import assert from "node:assert/strict";
import { readFile, readdir } from "node:fs/promises";
import { collections, products } from "../dist/data/catalogue.js";
import { cafeMenus } from "../dist/data/menus.js";
import { schedule } from "../dist/dates/bakery-schedule.js";
import { gallery, links } from "../dist/data/business.js";
import { photoSources } from "../dist/data/photo-sources.js";

const files = await readdir("dist", { recursive: true });
const pages = files.filter((file) => file.endsWith(".html"));
const contents = Object.fromEntries(
  await Promise.all(
    pages.map(async (file) => ["/" + file, await readFile("dist/" + file, "utf8")]),
  ),
);
const paths = new Set(files.map((file) => "/" + file));
const productIds = new Set(products.map(({ id }) => String(id)));
const internal = new Set();
const external = new Set(Object.values(links));
const errors = new Set();

function checkSrcset(srcset) {
  for (const candidate of srcset.split(",")) {
    const path = "/" + candidate.trim().split(/\s+/)[0];
    if (!paths.has(path)) errors.add("Missing responsive photo " + path);
  }
}

for (const [, , srcset] of Object.values(photoSources)) checkSrcset(srcset);

for (const [page, html] of Object.entries(contents)) {
  for (const [, srcset] of html.matchAll(/\bsrcset=["']([^"']+)["']/g)) checkSrcset(srcset);
  for (const [, value] of html.matchAll(/\b(?:href|src)=["']([^"']+)["']/g)) {
    const url = new URL(value.replaceAll("&amp;", "&"), "http://bakehouse.local" + page);
    if (url.hostname !== "bakehouse.local") {
      if (url.protocol === "https:" || url.protocol === "http:") external.add(url.href);
      continue;
    }
    internal.add(url.pathname + url.hash);
    const path = url.pathname === "/" ? "/index.html" : url.pathname;
    if (!paths.has(path) && !paths.has(path + ".html")) errors.add("Missing resource " + path);
    const fragment = url.hash.slice(1);
    if (!fragment) continue;
    if (path === "/index.html") {
      const product = /^p-(\d+)$/.exec(fragment);
      const collectionOrSearch =
        Object.hasOwn(collections, fragment) || fragment.startsWith("search?");
      if (
        product
          ? !productIds.has(product[1])
          : !collectionOrSearch &&
            !contents[path].includes('id="v-' + fragment + '"') &&
            !contents[path].includes('id="' + fragment + '"')
      ) {
        errors.add("Unknown storefront route #" + fragment);
      }
    } else if (
      path === "/holiday-hours" &&
      !Object.keys(schedule.locations).some(
        (name) => name.toLowerCase().replaceAll(" ", "-") === fragment,
      )
    ) {
      errors.add("Unknown bakery anchor #" + fragment);
    }
  }
}
for (const product of products) {
  for (const image of product.images || [])
    if (!paths.has("/" + image)) errors.add("Missing catalogue photo " + image);
}
for (const id of gallery.featured)
  if (!productIds.has(String(id))) errors.add("Unknown featured product " + id);
for (const [id, index] of gallery.bread) {
  if (!products.find((product) => product.id === id)?.images?.[index])
    errors.add("Unknown bread gallery photo " + id);
}
for (const [name, location] of Object.entries(schedule.locations)) {
  if (location.menu && !Object.hasOwn(cafeMenus, location.menu))
    errors.add("Unknown menu for " + name);
}
assert.equal(productIds.size, products.length, "Product IDs must be unique");
assert.deepEqual([...errors], [], "Broken local links or references");
console.log(
  `Verified ${internal.size} unique local destinations, all product photos and the menu/gallery references.`,
);
console.log(`${external.size} external URLs were inventoried. Their servers were not contacted.`);
