import { Buffer } from "node:buffer";

import { readdir, readFile } from "node:fs/promises";
import { join } from "node:path";
import { ESLint } from "eslint";

const [directory = "dist"] = process.argv.slice(2);
const linter = new ESLint({
  overrideConfigFile: true,
  overrideConfig: { rules: { complexity: ["warn", 0] } },
});
const tracked = (await readdir(directory, { recursive: true })).filter((file) =>
  /\.(js|html|css)$/.test(file),
);
const metrics = {
  scripts: 0,
  totalJsBytes: 0,
  largestScriptBytes: 0,
  longestJsLine: 0,
  inlineHandlers: 0,
  inlineStyles: 0,
  highestFunctionComplexity: 0,
  peakFunctions: [],
};
for (const file of tracked) {
  const contents = await readFile(join(directory, file), "utf8");
  metrics.inlineHandlers += [...contents.matchAll(/\bon(?:click|change|submit)=/g)].length;
  metrics.inlineStyles += [...contents.matchAll(/\bstyle=/g)].length;
  if (!file.endsWith(".js")) continue;
  metrics.scripts++;
  const size = Buffer.byteLength(contents);
  metrics.totalJsBytes += size;
  metrics.largestScriptBytes = Math.max(metrics.largestScriptBytes, size);
  metrics.longestJsLine = Math.max(
    metrics.longestJsLine,
    ...contents.split("\n").map((line) => line.length),
  );
  const [result] = await linter.lintText(contents);
  for (const message of result.messages) {
    if (message.fatal) throw new Error(file + ": " + message.message);
    if (message.ruleId !== "complexity") continue;
    const value = Number(/complexity of (\d+)/.exec(message.message)?.[1]);
    if (!Number.isFinite(value)) continue;
    if (value > metrics.highestFunctionComplexity) metrics.peakFunctions = [];
    metrics.highestFunctionComplexity = Math.max(metrics.highestFunctionComplexity, value);
    if (value === metrics.highestFunctionComplexity)
      metrics.peakFunctions.push(file + ":" + message.line);
  }
}
console.log(JSON.stringify(metrics, null, 2));
