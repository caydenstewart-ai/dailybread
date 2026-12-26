import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { after, before, test } from "node:test";
import { launchBrowser, openPage, viewports } from "../scripts/browser.mjs";
import { fakeProduct, renderSection } from "./helpers/render-theme.mjs";

let browser;
before(async () => (browser = await launchBrowser()));
after(async () => browser?.close());

const sliced = () =>
  fakeProduct({
    variants: [["Whole"], ["Sandwich slice", 1400], ["Toast slice", 1300, false]],
  });

const render = (product) =>
  renderSection("main-product", { product, collections: { all: { products: [] } } });

async function open(product, { addResponse = { status: 200, body: {} } } = {}) {
  const page = await openPage(browser, viewports[0]);
  const added = [];
  const html = `<!doctype html><body>${await render(product)}<span id="n">0</span></body>`;
  await page.route("http://theme.test/**", async (route) => {
    const { pathname } = new URL(route.request().url());
    if (pathname === "/assets/product.js")
      return route.fulfill({
        contentType: "text/javascript",
        body: readFileSync("theme/assets/product.js", "utf8"),
      });
    if (pathname === "/cart/add.js") {
      added.push(route.request().postDataJSON());
      return route.fulfill({ status: addResponse.status, json: addResponse.body });
    }
    if (pathname === "/cart.js") return route.fulfill({ json: { item_count: 2 } });
    return route.fulfill({ contentType: "text/html; charset=utf-8", body: html });
  });
  await page.goto("http://theme.test/products/x");
  return { page, added };
}

test("one heading, the option label and the slicing note", async () => {
  const html = await render(sliced());
  assert.equal(html.match(/<h1/g).length, 1);
  assert.match(html, /class="variant-label">slicing</);
  assert.match(html, /Toast slices are thicker/);
  assert.match(html, /application\/ld\+json/);
});

test("adds the chosen option and quantity to Shopify's cart", async () => {
  const { page, added } = await open(sliced());
  await page.selectOption(".variant-label select", "101");
  assert.equal(await page.textContent("[data-price]"), "$14.00");
  assert.equal(new URL(page.url()).searchParams.get("variant"), "101");
  await page.click('[data-quantity="1"]');
  await page.click("[data-add-selection]");
  await page.waitForSelector("text=2 × Rēwena sourdough added to cart.");
  assert.deepEqual(added, [{ items: [{ id: 101, quantity: 2 }] }]);
  assert.equal(await page.textContent("#n"), "2");
  await page.close();
});

test("a sold-out option cannot be added, and Shopify's refusal is shown", async () => {
  const { page, added } = await open(sliced(), {
    addResponse: { status: 422, body: { description: "Only 1 left." } },
  });
  await page.selectOption(".variant-label select", "102");
  assert.equal(await page.isVisible("[data-add-selection]"), false);
  assert.equal(await page.isVisible("[data-unavailable]"), true);
  await page.selectOption(".variant-label select", "100");
  await page.click("[data-add-selection]");
  await page.waitForSelector("text=Only 1 left.");
  assert.equal(added.length, 1);
  await page.close();
});

test("sold-out, unpriced and finished seasonal products offer no add button", async () => {
  const cases = [
    [fakeProduct({ variants: [["Default Title", 1300, false]] }), /This item is sold out/],
    [fakeProduct({ variants: [["Default Title", 0]] }), /Price TBC/],
    [
      fakeProduct({ metafields: { custom: { available_until: { value: "2020-12-24" } } } }),
      /finished for the year/,
    ],
  ];
  for (const [product, message] of cases) {
    const html = await render(product);
    assert.match(html, message);
    assert.doesNotMatch(html, /data-add-selection/);
  }
});
