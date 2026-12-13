import { readdir, readFile } from "node:fs/promises";
import { join } from "node:path";

const files = await readdir("dist", { recursive: true });
const patterns = {
  "private-key block": /-----BEGIN (?:[A-Z]+ )*PRIVATE KEY-----/,
  "payment secret": /\b(?:sk|rk)_(?:live|test)_[A-Za-z0-9]{16,}\b/,
  "AWS access key": /\b(?:AKIA|ASIA)[A-Z0-9]{16}\b/,
  "GitHub token": /\b(?:gh[pousr]_[A-Za-z0-9]{25,}|github_pat_[A-Za-z0-9_]{25,})\b/,
  "Shopify secret": /\bshp(?:at|ca|ss|pa)_[a-f0-9]{24,}\b/i,
};

let found = false;
for (const file of files) {
  if (/(?:^|\/)\.env(?:\.|$)/.test(file)) {
    console.error("Environment file in the public build:", file);
    found = true;
  }
  if (!/\.(?:css|html|js|json|mjs|map|txt|svg|xml)$/.test(file)) continue;
  const contents = await readFile(join("dist", file), "utf8");
  for (const [name, pattern] of Object.entries(patterns)) {
    if (!pattern.test(contents)) continue;
    console.error(`Possible ${name} in ${file}`);
    found = true;
  }
}
if (found) process.exitCode = 1;
else console.log("No matching credential patterns in the static build.");
