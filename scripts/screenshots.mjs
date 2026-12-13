import { mkdir, readFile, readdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import pixelmatch from "pixelmatch";
import { PNG } from "pngjs";
import { launchBrowser, openPage, viewports } from "./browser.mjs";
import { serve } from "./serve.mjs";

const pages = {
  home: ["/", "A bakery, a deli."],
  shop: ["/#shop", "Shop the bakery"],
  product: ["/#p-3", "Rēwena sourdough"],
  cart: ["/?preview=cart#cart", "Your cart"],
  menus: ["/#menu"],
  catering: ["/#catering"],
  wholesale: ["/#wholesale"],
  locations: ["/#locations"],
  about: ["/#about"],
  faq: ["/#faq"],
  delivery: ["/#delivery"],
  careers: ["/#careers"],
  account: ["/#account"],
  holiday: ["/holiday-hours", "Holiday hours"],
  card: ["/pastry-card-preview.html"],
};

async function capture(root, output) {
  await mkdir(output, { recursive: true });
  const server = await serve(root);
  // Software rasterisation avoids intermittent resampling of the wordmark in macOS headless Chrome.
  const browser = await launchBrowser({ args: ["--disable-gpu"] }).catch(async (error) => {
    await server.close();
    throw error;
  });
  try {
    for (const viewport of viewports) {
      for (const [name, [route, heading]] of Object.entries(pages)) {
        const page = await openPage(browser, viewport);
        await page.goto(server.origin + route, { waitUntil: "load" });
        if (route.includes("#") && !["product", "shop", "cart"].includes(name))
          await page.locator("#v-" + route.split("#")[1]).waitFor();
        if (heading)
          await page.getByRole("heading", { name: heading, exact: true }).first().waitFor();
        await page.evaluate(async () => {
          await document.fonts.ready;
          const images = [...document.images].filter(
            (image) => image.hasAttribute("src") && image.getClientRects().length,
          );
          for (const image of images) image.loading = "eager";
          await Promise.all(images.map((image) => image.decode()));
          window.scrollTo(0, 0);
          await new Promise((resolve) =>
            requestAnimationFrame(() => requestAnimationFrame(resolve)),
          );
        });
        console.log(viewport.name, name);
        await page.screenshot({
          timeout: 15000,
          path: join(output, viewport.name + "-" + name + ".png"),
          fullPage: true,
          animations: "disabled",
        });
        await page.context().close();
      }
    }
  } finally {
    await browser.close();
    await server.close();
  }
}

async function compare(before, after, output) {
  await mkdir(output, { recursive: true });
  const files = (await readdir(before)).filter((file) => file.endsWith(".png")).sort();
  const current = (await readdir(after)).filter((file) => file.endsWith(".png")).sort();
  if (!files.length || JSON.stringify(files) !== JSON.stringify(current))
    throw new Error("Screenshot inventories differ");
  for (const file of files) {
    const oldImage = PNG.sync.read(await readFile(join(before, file)));
    const newImage = PNG.sync.read(await readFile(join(after, file)));
    if (oldImage.width !== newImage.width || oldImage.height !== newImage.height) {
      console.log(
        file,
        "dimensions differ",
        oldImage.width,
        oldImage.height,
        newImage.width,
        newImage.height,
      );
      process.exitCode = 1;
      continue;
    }
    const diff = new PNG({ width: oldImage.width, height: oldImage.height });
    let changed = 0;
    for (let index = 0; index < oldImage.data.length; index += 4) {
      if (oldImage.data.compare(newImage.data, index, index + 4, index, index + 4) !== 0) changed++;
    }
    if (changed) {
      pixelmatch(oldImage.data, newImage.data, diff.data, diff.width, diff.height, {
        threshold: 0,
        includeAA: true,
      });
      await writeFile(join(output, file), PNG.sync.write(diff));
      process.exitCode = 1;
    }
    console.log(file, changed, "pixels changed");
  }
}

const [command, ...args] = process.argv.slice(2);
if (command === "capture" && args.length === 2) await capture(...args);
else if (command === "compare" && args.length === 3) await compare(...args);
else throw new Error("Use capture DIST OUTPUT or compare BEFORE AFTER DIFFERENCES");
