import assert from "node:assert/strict";
import { after, before, mock, test } from "node:test";
import { products, productsById } from "../dist/data/catalogue.js";
import { seasonEnded } from "../dist/dates/season.js";
import { cartLines, lineIssue, loadCart } from "../dist/cart/cart-model.js";
import { launchBrowser, openPage, viewports } from "../scripts/browser.mjs";
import { serve } from "../scripts/serve.mjs";

// Midnight at the end of 24 December in Auckland (UTC+13).
const lastMinute = new Date("2026-12-24T10:59:00Z");
const firstMinute = new Date("2026-12-24T11:00:00Z");
const christmas = products.filter(({ category }) => category === "Christmas");

let server;
let browser;
before(async () => {
  server = await serve(process.env.BAKEHOUSE_DIST || "dist");
  browser = await launchBrowser();
});
after(async () => {
  await browser?.close();
  await server?.close();
});

async function visit(now, run) {
  const page = await openPage(browser, viewports[1]);
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.clock.setFixedTime(now);
  try {
    await run(page, server.origin);
    assert.deepEqual(errors, []);
  } finally {
    await page.context().close();
  }
}

test("every Christmas product has a last day, and only products with one can end", () => {
  assert.ok(christmas.length);
  for (const product of christmas) {
    assert.equal(seasonEnded(product, "2026-12-24"), false, product.name);
    assert.equal(seasonEnded(product, "2026-12-25"), true, product.name);
  }
  assert.equal(seasonEnded(productsById[3], "2099-01-01"), false);
});

test("a finished product cannot be ordered and leaves saved carts", () => {
  const storage = {
    getItem: (key) => (key === "dailybread-demo-cart-v2" ? '{"15_0":2,"3_0":1}' : null),
  };
  mock.timers.enable({ apis: ["Date"], now: lastMinute });
  try {
    assert.equal(lineIssue(15, 0), "");
    assert.equal(loadCart(storage).removed, 0);
    mock.timers.setTime(firstMinute.getTime());
    assert.equal(lineIssue(15, 0), "unavailable");
    assert.equal(loadCart(storage).removed, 1);
    assert.deepEqual(
      cartLines().map(({ key }) => key),
      ["3_0"],
    );
  } finally {
    mock.timers.reset();
  }
});

test("Christmas content shows through its last day", () =>
  visit(lastMinute, async (page, origin) => {
    await page.goto(origin);
    await page.getByRole("heading", { name: "Christmas mince tarts" }).waitFor();
    await page.goto(origin + "/#shop");
    await page.locator("#filters").getByRole("link", { name: "Christmas" }).waitFor();
    await page.goto(origin + "/#p-44");
    await page.locator("#pd [data-add-selection]").waitFor();
    await page.goto(origin + "/holiday-hours");
    assert.match(await page.locator("#holiday-cutoff").innerText(), /21 Dec/);
  }));

test("Christmas content disappears from the next day", () =>
  visit(firstMinute, async (page, origin) => {
    await page.goto(origin);
    await page.getByRole("heading", { name: "Bakery favourites" }).waitFor();
    assert.equal(await page.getByRole("heading", { name: "Christmas mince tarts" }).count(), 0);
    assert.equal(await page.locator("#feat .card").count(), 4);

    await page.getByRole("searchbox", { name: "Search products" }).fill("mince tarts");
    await page.locator("#suggestions").getByText("No matching products.").waitFor();

    await page.goto(origin + "/#shop");
    await page.locator("#products .card").first().waitFor();
    assert.equal(await page.locator("#filters").getByText("Christmas").count(), 0);
    assert.equal(await page.locator("#products").getByText("Christmas").count(), 0);
    await page.goto(origin + "/#shop-christmas");
    await page.locator("#products").getByRole("link", { name: "Browse all products" }).waitFor();

    // Old links still explain what happened, without a way to order.
    for (const { id } of christmas) {
      await page.goto(origin + "/#p-" + id);
      await page
        .locator("#pd .purchase-unavailable")
        .getByText("This seasonal item has finished for the year.")
        .waitFor();
      assert.equal(await page.locator("#pd [data-add-selection]").count(), 0);
    }
    await page.goto(origin + "/holiday-hours");
    await page.locator("#holiday-cutoff").waitFor({ state: "hidden" });
  }));

// Midnight at the start of the given day in Auckland (UTC+13).
const auckland = (day) => new Date(Date.parse(day + "T00:00:00Z") - 13 * 60 * 60 * 1000);
const bannerLink = (page) => page.locator(".bar").getByRole("link", { name: "Holiday hours" });

test("the holiday page drops dates that have passed", () =>
  visit(auckland("2027-01-03"), async (page, origin) => {
    await page.goto(origin + "/holiday-hours");
    const ponsonby = await page.locator("#ponsonby").innerText();
    assert.match(ponsonby, /4 Jan/);
    assert.doesNotMatch(ponsonby, /Dec|1 Jan|2 Jan/);
    // A closure that started before today but has not ended keeps both of its dates.
    assert.match(await page.locator("#federal-st").innerText(), /18 Dec.* to .*10 Jan/);
  }));

test("the holiday dates left are listed earliest first", () =>
  visit(auckland("2027-01-01"), async (page, origin) => {
    await page.goto(origin + "/holiday-hours");
    const firsts = await page
      .locator("#botany dl > div")
      .evaluateAll((rows) => rows.map((row) => row.querySelector("time").dateTime));
    assert.deepEqual(firsts, ["2027-01-01", "2027-01-02", "2027-01-04"]);
  }));

test("a holiday date stays listed on the day itself", () =>
  visit(auckland("2027-01-04"), async (page, origin) => {
    await page.goto(origin + "/holiday-hours");
    assert.match(await page.locator("#ponsonby").innerText(), /4 Jan/);
  }));

test("a bakery with no dates left says so", () =>
  visit(auckland("2027-01-05"), async (page, origin) => {
    await page.goto(origin + "/holiday-hours");
    await page.locator("#ponsonby").getByText("No more holiday dates listed.").waitFor();
    assert.match(await page.locator("#federal-st").innerText(), /11 Jan/);
    // Nothing is unconfirmed any more, so the note about unconfirmed hours goes too.
    assert.ok(!(await page.getByText("are unconfirmed.").isVisible()));
  }));

test("the holiday banner link stays through the last holiday date", () =>
  visit(auckland("2027-01-11"), async (page, origin) => {
    await page.goto(origin);
    assert.ok(await bannerLink(page).isVisible());
  }));

test("after the last holiday date the banner link and holiday list go away", () =>
  visit(auckland("2027-01-12"), async (page, origin) => {
    await page.goto(origin);
    await page.getByRole("heading", { name: "Bakery favourites" }).waitFor();
    assert.ok(!(await bannerLink(page).isVisible()));
    await page.goto(origin + "/holiday-hours");
    await page.getByText("No holiday dates are listed at the moment.").waitFor();
    assert.ok(!(await bannerLink(page).isVisible()));
    assert.ok(!(await page.locator("#holiday-grid").isVisible()));
    assert.ok(!(await page.locator("#holiday-jump").isVisible()));
  }));
