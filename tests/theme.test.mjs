import assert from "node:assert/strict";
import { readFileSync, readdirSync, existsSync } from "node:fs";
import { test } from "node:test";

// Guards for the hand-written Shopify theme in theme/. `shopify theme check` covers the Liquid.
const read = (file) => readFileSync("theme/" + file, "utf8");

test("the theme stylesheet matches the static site's", () => {
  assert.equal(read("assets/bakery.css"), readFileSync("dist/bakery.css", "utf8"));
});

test("every JSON template and section group points at sections that exist", () => {
  const files = [
    ...readdirSync("theme/templates").map((name) => "templates/" + name),
    ...readdirSync("theme/sections").map((name) => "sections/" + name),
  ].filter((name) => name.endsWith(".json"));
  for (const file of files) {
    const { sections, order } = JSON.parse(read(file));
    assert.deepEqual([...order].sort(), Object.keys(sections).sort(), file);
    for (const { type } of Object.values(sections))
      assert.ok(existsSync(`theme/sections/${type}.liquid`), `${file}: ${type}`);
  }
});
