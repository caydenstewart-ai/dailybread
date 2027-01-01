import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

// The theme build needs esbuild, which is kept beside the repository rather than inside it.
const esbuild = fileURLToPath(
  new URL("../../buildtools/node_modules/.bin/esbuild", import.meta.url),
);
const builder = fileURLToPath(new URL("../shopify/build-theme.py", import.meta.url));

test(
  "the theme has no links to the static site's holiday page",
  { skip: !existsSync(esbuild) && "esbuild is not installed beside the repository" },
  () => {
    const out = mkdtempSync(join(tmpdir(), "dailybread-theme-"));
    try {
      execFileSync("python3", [builder, "--out", out], { stdio: "pipe" });
      const read = (folder) =>
        readdirSync(join(out, folder))
          .filter((name) => /\.(js|liquid)$/.test(name))
          .map((name) => readFileSync(join(out, folder, name), "utf8"))
          .join("\n");
      const theme = ["assets", "layout", "templates", "snippets"].map(read).join("\n");
      // Shopify has no /holiday-hours page; the theme serves it as a view of the home page.
      assert.deepEqual(theme.match(/["'`]\/holiday-hours[^"'`\s]*/g), null);
      assert.match(theme, /href="\/\?view=holiday#\$\{/);
    } finally {
      rmSync(out, { recursive: true, force: true });
    }
  },
);
