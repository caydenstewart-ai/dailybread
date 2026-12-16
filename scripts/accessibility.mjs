import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import axe from "axe-core";
import { launchBrowser, openPage, viewports } from "./browser.mjs";
import { serve } from "./serve.mjs";

const pages = {
  home: "/",
  shop: "/#shop",
  product: "/#p-3",
  panettone: "/#p-46",
  cart: "/?preview=cart#cart",
  menus: "/#menu",
  catering: "/#catering",
  wholesale: "/#wholesale",
  locations: "/#locations",
  about: "/#about",
  faq: "/#faq",
  delivery: "/#delivery",
  careers: "/#careers",
  account: "/#account",
  contact: "/#contact",
  holiday: "/holiday-hours",
  card: "/pastry-card-preview.html",
};
const reportOnly = process.argv.includes("--report");
const budgets = reportOnly
  ? {}
  : JSON.parse(await readFile("tests/known-accessibility.json", "utf8"));
const server = await serve(process.env.BAKEHOUSE_DIST || "dist");
const isolatedBrowser = process.env.BAKEHOUSE_BROWSER_PER_TEST === "1";
let browser;
const findings = {};
const targets = {};
const regressions = [];

try {
  if (!isolatedBrowser) browser = await launchBrowser();
  for (const viewport of viewports) {
    browser ??= await launchBrowser();
    const page = await openPage(browser, viewport);
    for (const [name, route] of Object.entries(pages)) {
      const response = await page.goto(
        server.origin +
          route.replace("#", (route.includes("?") ? "&" : "?") + "a11y=" + name + "#"),
        { waitUntil: "load" },
      );
      if (response?.status() === 404) throw new Error("Missing page " + route);
      const hash = route.split("#")[1];
      const view = hash?.startsWith("p-") ? "product" : hash;
      if (view) await page.locator("#v-" + view + ".on").waitFor();
      await page.addScriptTag({ content: axe.source });
      const results = await page.evaluate(() =>
        window.axe.run({
          runOnly: {
            type: "tag",
            values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"],
          },
        }),
      );
      const scope = viewport.name + "/" + name;
      for (const violation of results.violations) {
        const key = scope + ":" + violation.id;
        findings[key] = violation.nodes.length;
        targets[key] = violation.nodes.map((node) => node.target);
        if (!reportOnly) {
          const knownTargets = (budgets[key] ?? []).map((target) => JSON.stringify(target));
          for (const target of targets[key]) {
            const selector = JSON.stringify(target);
            if (!knownTargets.includes(selector)) regressions.push(key + " " + selector);
          }
        }
      }
    }
    await page.context().close();
    if (isolatedBrowser) {
      await browser.close();
      browser = undefined;
    }
  }
} finally {
  await browser?.close();
  await server.close();
}

if (reportOnly) {
  console.log(JSON.stringify({ counts: findings, targets }, null, 2));
} else {
  console.log(
    `axe checked ${Object.keys(pages).length * viewports.length} page and viewport combinations. ${Object.keys(findings).length} known rule/page combinations remain.`,
  );
  assert.deepEqual(regressions, [], "New or expanded accessibility findings");
}
