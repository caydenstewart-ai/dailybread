import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { Liquid } from "liquidjs";
import { products } from "../dist/data/catalogue.js";
import { buildMapping } from "../dist/checkout/shopify.js";

// Renders the theme's Liquid snippet with stand-ins for Shopify's objects. This checks the
// snippet's logic and the JSON it emits. Shopify's own Liquid engine is checked on the theme.
const template = readFileSync("shopify/snippets/db-shopify-data.liquid", "utf8");
const variant = (id, sku, title, price, available = true) => ({ id, sku, title, price, available });
const catalogue = [
  {
    id: 7001,
    handle: "rewena-sourdough",
    title: "Rēwena “sourdough”",
    variants: [
      variant(1, "DB-3-0", "Whole", 1300),
      variant(2, "DB-3-1", "Sandwich slice", 1300),
      variant(3, "DB-3-2", "Toast slice", 1300, false),
    ],
  },
  {
    id: 7002,
    handle: "kibbled-rye",
    title: "Kibbled Rye",
    variants: [variant(4, "DB-1-0", "Whole", 1200)],
  },
  {
    id: 7003,
    handle: "unrelated",
    title: "Unrelated",
    variants: [variant(5, "", "Default Title", 500)],
  },
];

// Stand-in for Shopify's paginate tag: inside it a collection lists one page of products, up to the
// requested size or `limit`, whichever is smaller. Outside it Shopify lists 50.
function engine(limit) {
  const liquid = new Liquid();
  liquid.registerTag("paginate", {
    parse(token, remaining) {
      this.size = Number(/^collections\.all\.products by (\d+)$/.exec(token.args.trim())[1]);
      this.templates = [];
      const stream = this.liquid.parser
        .parseStream(remaining)
        .on("tag:endpaginate", () => stream.stop())
        .on("template", (part) => this.templates.push(part))
        .on("end", () => {
          throw new Error("paginate is not closed");
        });
      stream.start();
    },
    *render(context, emitter) {
      const { products: all, products_count } = context.environments.collections.all;
      const page = all.slice(0, Math.min(this.size, limit));
      context.push({ collections: { all: { products: page, products_count } } });
      yield this.liquid.renderer.renderTemplates(this.templates, context, emitter);
      context.pop();
    },
  });
  return liquid;
}

async function render({
  live = "3",
  items = catalogue,
  count = items.length,
  pageLimit = 250,
} = {}) {
  const output = await engine(pageLimit).parseAndRender(template, {
    settings: { live_product_ids: live },
    routes: { root_url: "/" },
    cart: { currency: { iso_code: "NZD" } },
    collections: { all: { products: items, products_count: count } },
  });
  return JSON.parse(output.match(/window\.dbShopify = (\{[\s\S]*\});\s*<\/script>/)[1]);
}

test("publishes only live Daily Bread products with Shopify's own values", async () => {
  const data = await render();
  assert.equal(data.root, "/");
  assert.equal(data.currency, "NZD");
  assert.deepEqual(data.live, ["3"]);
  assert.equal(data.truncated, false);
  assert.deepEqual(
    data.products.map((product) => product.handle),
    ["rewena-sourdough"],
  );
  assert.equal(data.products[0].title, "Rēwena “sourdough”");
  assert.deepEqual(
    data.products[0].variants.map(({ sku, price, available }) => [sku, price, available]),
    [
      ["DB-3-0", 1300, true],
      ["DB-3-1", 1300, true],
      ["DB-3-2", 1300, false],
    ],
  );
  const mapping = buildMapping(data, products);
  assert.deepEqual(mapping.problems, []);
  assert.equal(mapping.bySlot.get("3_2").available, false);
});

test("expands to more products only by changing the setting", async () => {
  const data = await render({ live: "3, 1" });
  assert.deepEqual(
    data.products.map((product) => product.handle),
    ["rewena-sourdough", "kibbled-rye"],
  );
});

test("no live products still yields valid data", async () => {
  const data = await render({ live: "" });
  assert.deepEqual(data.products, []);
});

const filler = (count) =>
  Array.from({ length: count }, (_, index) => ({
    id: 8000 + index,
    handle: "filler-" + index,
    title: "Filler " + index,
    variants: [variant(9000 + index, "", "Default Title", 100)],
  }));

test("a shop with more than 50 products keeps selling", async () => {
  // The live product is last, so it is only found if every product is read.
  const data = await render({ items: [...filler(60), ...catalogue] });
  assert.equal(data.truncated, false);
  const mapping = buildMapping(data, products);
  assert.equal(mapping.bySlot.size, 3);
});

test("an incomplete Shopify list disables every product", async () => {
  const data = await render({ items: [...catalogue, ...filler(60)], pageLimit: 50 });
  assert.equal(data.truncated, true);
  const mapping = buildMapping(data, products);
  assert.equal(mapping.bySlot.size, 0);
  assert.match(mapping.problems[0], /truncated/);
});
