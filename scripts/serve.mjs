import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname, resolve, sep } from "node:path";
import { pathToFileURL } from "node:url";

const types = {
  ".avif": "image/avif",
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".ico": "image/vnd.microsoft.icon",
  ".jpg": "image/jpeg",
  ".png": "image/png",
  ".svg": "image/svg+xml",
  ".txt": "text/plain; charset=utf-8",
  ".webp": "image/webp",
  ".woff2": "font/woff2",
  ".xml": "application/xml; charset=utf-8",
};

// Apply the catch-all block of the build's `_headers` file, as Cloudflare Pages does.
export function readHeaders(text) {
  const headers = {};
  let applies = false;
  for (const line of text.split("\n")) {
    if (!line.trim()) continue;
    if (!line.startsWith(" ")) applies = line.trim() === "/*";
    else if (applies) {
      const colon = line.indexOf(":");
      headers[line.slice(0, colon).trim()] = line.slice(colon + 1).trim();
    }
  }
  return headers;
}

export async function serve(root = "dist", port = 0) {
  const directory = resolve(root);
  const sharedHeaders = readHeaders(
    await readFile(resolve(directory, "_headers"), "utf8").catch(() => ""),
  );
  const server = createServer(async (request, response) => {
    try {
      const pathname = decodeURIComponent(new URL(request.url, "http://localhost").pathname);
      const relative = pathname === "/" ? "index.html" : pathname.slice(1);
      const file = resolve(directory, extname(relative) ? relative : relative + ".html");
      if (!file.startsWith(directory + sep)) throw new Error("Path outside preview root");
      const contents = await readFile(file);
      response
        .writeHead(200, {
          ...sharedHeaders,
          "Content-Type": types[extname(file)] ?? "application/octet-stream",
          "X-Content-Type-Options": "nosniff",
        })
        .end(request.method === "HEAD" ? undefined : contents);
    } catch {
      const fallback = await readFile(resolve(directory, "404.html")).catch(() => undefined);
      response
        .writeHead(404, {
          ...sharedHeaders,
          "Content-Type": types[".html"],
          "X-Content-Type-Options": "nosniff",
        })
        .end(request.method === "HEAD" ? undefined : fallback);
    }
  });
  await new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(port, "127.0.0.1", resolve);
  });
  return {
    origin: "http://127.0.0.1:" + server.address().port,
    close: () => new Promise((resolve) => server.close(resolve)),
  };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const preview = await serve(process.argv[2], Number(process.env.BAKEHOUSE_PORT ?? 4173));
  console.log(preview.origin);
}
