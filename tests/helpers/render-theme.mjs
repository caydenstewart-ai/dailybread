import { readFileSync } from "node:fs";
import { Liquid } from "liquidjs";

// Renders theme sections with stand-ins for Shopify's objects, tags and filters. It checks our
// logic and markup. Shopify's own rendering is checked on a development theme.
export const routes = {
  root_url: "/",
  cart_url: "/cart",
  search_url: "/search",
  account_url: "/account",
  collections_url: "/collections",
  all_products_collection_url: "/collections/all",
};

export async function renderSection(type, globals, settings = {}, blocks = []) {
  const source = readFileSync(`theme/sections/${type}.liquid`, "utf8");
  const schema = JSON.parse(source.match(/{% schema %}([\s\S]*?){% endschema %}/)[1]);
  const defaults = Object.fromEntries((schema.settings ?? []).map((s) => [s.id, s.default]));
  const engine = new Liquid({
    root: "theme/snippets",
    extname: ".liquid",
    globals: { routes, ...globals },
  });
  const keywords = (args) => Object.fromEntries(args.filter(Array.isArray));
  engine.registerFilter("asset_url", (name) => "/assets/" + name);
  engine.registerFilter("money", (cents) => "$" + (cents / 100).toFixed(2));
  engine.registerFilter("image_url", (image, ...args) => image.src + "?w=" + keywords(args).width);
  engine.registerFilter("image_tag", (url, ...args) => `<img src="${url}" alt="">`);
  engine.registerFilter("structured_data", () => '{"@type":"Product"}');
  engine.registerTag("form", {
    parse(token, remaining) {
      this.templates = [];
      const stream = this.liquid.parser
        .parseStream(remaining)
        .on("tag:endform", () => stream.stop())
        .on("template", (template) => this.templates.push(template));
      stream.start();
    },
    *render(context, emitter) {
      emitter.write('<form method="post" action="/cart/add" id="product-form" novalidate>');
      yield this.liquid.renderer.renderTemplates(this.templates, context, emitter);
      emitter.write("</form>");
    },
  });
  const body = source.replace(/{% schema %}[\s\S]*?{% endschema %}/, "");
  return engine.parseAndRender(body, {
    section: { id: "main", settings: { ...defaults, ...settings }, blocks },
  });
}

export function fakeProduct(overrides = {}) {
  const variants = (overrides.variants ?? [["Default Title"]]).map(
    ([title, price = 1300, available = true], index) => ({
      id: 100 + index,
      title,
      price,
      available,
    }),
  );
  const prices = variants.map((variant) => variant.price);
  return {
    id: 1,
    title: "Rēwena sourdough",
    type: "Bread",
    url: "/products/rewena-sourdough",
    description: "<p>A loaf.</p>",
    images: [],
    options: ["Title"],
    metafields: { custom: {} },
    ...overrides,
    variants,
    price: Math.min(...prices),
    price_max: Math.max(...prices),
    price_varies: new Set(prices).size > 1,
    available: variants.some((variant) => variant.available),
    has_only_default_variant: variants.length === 1 && variants[0].title === "Default Title",
    selected_or_first_available_variant: variants.find((v) => v.available) ?? variants[0],
  };
}

// Settings defaults and section blocks as a new install of the theme would have them.
const json = (file) => JSON.parse(readFileSync("theme/" + file, "utf8"));

export const themeSettings = () =>
  Object.fromEntries(
    json("config/settings_schema.json")
      .flatMap((group) => group.settings ?? [])
      .map((setting) => [setting.id, setting.default]),
  );

export function groupBlocks(group, section) {
  const { blocks, block_order: order } = json(`sections/${group}.json`).sections[section];
  return order.map((id) => ({ ...blocks[id], shopify_attributes: "" }));
}

export function importMap() {
  const layout = readFileSync("theme/layout/theme.liquid", "utf8");
  const script = /<script type="importmap">[\s\S]*?<\/script>/.exec(layout)[0];
  return script.replace(/\{\{ '([^']+)' \| asset_url \| json \}\}/g, '"/assets/$1"');
}
