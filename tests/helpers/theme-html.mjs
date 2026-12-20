import { existsSync, readFileSync } from "node:fs";

// The same swap shopify/build-theme.py makes: each demo-only block becomes shopify/views/<name>.html,
// or nothing when no such file exists. Browser tests use it so they see the page the theme serves.
export function themeHtml(html) {
  return html.replace(/<!-- demo-only:([\w-]+) -->[\s\S]*?<!-- \/demo-only:\1 -->/g, (_, name) => {
    const file = `shopify/views/${name}.html`;
    return existsSync(file) ? readFileSync(file, "utf8").replace(/\n+$/, "") : "";
  });
}
