import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readdir, readFile } from "node:fs/promises";
import { test } from "node:test";
import { inlineScriptHashes } from "../scripts/headers.mjs";

const files = (await readdir("dist")).filter((file) => file.endsWith(".html"));
const pages = Object.fromEntries(
  await Promise.all(files.map(async (file) => [file, await readFile("dist/" + file, "utf8")])),
);
const headers = await readFile("dist/_headers", "utf8");
const header = (name) => headers.match(new RegExp("^  " + name + ": (.+)$", "m"))?.[1];
const policy = header("Content-Security-Policy(?:-Report-Only)?");

test("inline script hashes ignore external scripts and data blocks but keep inline code", () => {
  const code = "window.ready = true;";
  const html = [
    '<script src="/a.js"></script>',
    '<script type="application/ld+json">{"a":1}</script>',
    "<script>" + code + "</script>",
    '<script type="module">' + code + " </script>",
  ].join("\n");
  const sha = (text) => "'sha256-" + createHash("sha256").update(text).digest("base64") + "'";
  assert.deepEqual(inlineScriptHashes(html), [sha(code), sha(code + " ")]);
});

test("the published CSP allows exactly the inline scripts in the built HTML", () => {
  const published = policy.match(/script-src ([^;]+)/)[1].split(" ");
  const inline = Object.values(pages).flatMap(inlineScriptHashes);
  assert.ok(inline.length > 0);
  assert.deepEqual(
    published.filter((source) => source.startsWith("'sha256-")).sort(),
    [...new Set(inline)].sort(),
  );
  assert.ok(published.includes("'self'"));
});

test("the policy stays strict and keeps the other headers", () => {
  assert.ok(policy, "a Content-Security-Policy header is published");
  assert.doesNotMatch(policy, /unsafe-inline|unsafe-eval|\*|https?:/);
  for (const directive of ["object-src 'none'", "base-uri 'self'", "frame-ancestors 'none'"]) {
    assert.ok(policy.includes(directive), directive);
  }
  assert.equal(header("X-Content-Type-Options"), "nosniff");
  assert.equal(header("X-Frame-Options"), "DENY");
  assert.equal(header("Referrer-Policy"), "strict-origin-when-cross-origin");
  assert.match(header("Permissions-Policy"), /camera=\(\)/);
  assert.equal(header("Strict-Transport-Security"), undefined, "HSTS awaits the final domain");
});

test("pages avoid inline styles and event handlers that the policy would block", () => {
  for (const [file, html] of Object.entries(pages)) {
    const markup = html.replace(/<script[\s\S]*?<\/script>/g, "");
    assert.doesNotMatch(markup, /<style|\sstyle=|\son[a-z]+=/i, file);
  }
});
