import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { cp, mkdir, mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

const buildScript = fileURLToPath(new URL("../scripts/build.mjs", import.meta.url));

test("a public build requires an explicit origin and a subsequent preview build restores noindex", async (t) => {
  const cwd = await mkdtemp(join(tmpdir(), "daily-bread-seo-"));
  t.after(() => rm(cwd, { recursive: true, force: true }));
  await mkdir(join(cwd, "dist"));
  await cp(new URL("../templates/", import.meta.url), join(cwd, "templates"), { recursive: true });

  const read = (file) => readFile(join(cwd, "dist", file), "utf8");
  const origin = "https://bakery.example";
  const preview = "https://demo.example";
  const run = (args, configured) => {
    const env = { ...process.env, CF_PAGES_URL: preview };
    delete env.BAKEHOUSE_SITE_ORIGIN;
    if (configured) env.BAKEHOUSE_SITE_ORIGIN = configured;
    return spawnSync(process.execPath, [buildScript, ...args], { cwd, env, encoding: "utf8" });
  };
  for (const configured of [undefined, "http://bakery.example", origin + "/nested"]) {
    const result = run(["--public"], configured);
    assert.equal(result.status, 1);
    assert.match(result.stderr, /Set BAKEHOUSE_SITE_ORIGIN/);
  }

  const publicBuild = run(["--public"], origin);
  assert.equal(publicBuild.status, 0, publicBuild.stderr);
  const sitemap = await read("sitemap.xml");
  assert.deepEqual(
    [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((match) => match[1]),
    [origin + "/", origin + "/holiday-hours"],
  );
  assert.ok((await read("robots.txt")).includes(`Sitemap: ${origin}/sitemap.xml`));

  const documents = [
    ["index.html", "/"],
    ["holiday-hours.html", "/holiday-hours"],
  ];
  const titles = new Set();
  const descriptions = new Set();
  for (const [file, path] of documents) {
    const html = await read(file);
    assert.doesNotMatch(html, /name="robots"/);
    assert.ok(html.includes(`<link rel="canonical" href="${origin + path}"`));
    assert.ok(html.includes(`property="og:url" content="${origin + path}"`));
    assert.ok(html.includes(`property="og:image" content="${origin}/social-bakehouse.jpg"`));
    assert.ok(html.includes(`name="twitter:card" content="summary_large_image"`));
    titles.add(html.match(/<title>([^<]+)<\/title>/)[1]);
    descriptions.add(html.match(/name="description" content="([^"]+)"/)[1]);
  }
  assert.equal(titles.size, documents.length);
  assert.equal(descriptions.size, documents.length);
  const [organisation, website] = JSON.parse(
    (await read("index.html")).match(
      /<script type="application\/ld\+json">([\s\S]*?)<\/script>/,
    )[1],
  )["@graph"];
  assert.equal(organisation["@type"], "Organization");
  assert.equal(organisation.logo, origin + "/wordmark.jpg");
  assert.equal(website["@type"], "WebSite");
  assert.equal(website.publisher["@id"], organisation["@id"]);
  assert.match(await read("pastry-card-preview.html"), /name="robots" content="noindex"/);

  const previewBuild = run([]);
  assert.equal(previewBuild.status, 0, previewBuild.stderr);
  for (const [file, path] of documents) {
    const html = await read(file);
    assert.match(html, /name="robots" content="noindex"/);
    assert.ok(html.includes(`<link rel="canonical" href="${preview + path}"`));
  }
  assert.doesNotMatch(await read("robots.txt"), /Sitemap:|Disallow:\s*\//);
  await assert.rejects(read("sitemap.xml"), { code: "ENOENT" });
});
