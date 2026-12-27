import { contact, links } from "../dist/data/business.js";
import { routeMetadata, siteName } from "../dist/data/seo.js";
import { escapeHtml } from "../dist/helpers/ui.js";

export const pages = {
  "index.html": { ...routeMetadata.home, path: "/" },
  "404.html": routeMetadata["not-found"],
  "holiday-hours.html": {
    path: "/holiday-hours",
    title: "Auckland Bakery Holiday Hours & Pickup | Daily Bread",
    description:
      "Check Daily Bread’s holiday opening hours, closures and online pickup availability by Auckland bakery before you visit.",
  },
  "pastry-card-preview.html": {
    title: "Mixed Pastry Box Card Preview | Daily Bread",
    description: "See the Daily Bread mixed pastry box card used in the bakery catalogue preview.",
  },
};

export function siteOrigin(publish) {
  const configured = process.env.BAKEHOUSE_SITE_ORIGIN;
  const value = configured ?? (publish ? "" : process.env.CF_PAGES_URL || "http://127.0.0.1:4173");
  const url = URL.parse(value);
  const loopback = ["127.0.0.1", "localhost", "[::1]"].includes(url?.hostname);
  const validProtocol =
    url?.protocol === "https:" || (!publish && loopback && url?.protocol === "http:");
  if (
    !validProtocol ||
    url.pathname !== "/" ||
    url.href !== url.origin + "/" ||
    (publish && loopback)
  ) {
    throw new Error("Set BAKEHOUSE_SITE_ORIGIN to the site origin, such as https://example.com.");
  }
  return url.origin;
}

function structuredData(origin) {
  const home = origin + "/";
  const organisation = home + "#organization";
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Organization",
        "@id": organisation,
        name: siteName,
        url: home,
        logo: origin + "/wordmark.jpg",
        email: contact.general,
        sameAs: [links.instagram, links.facebook],
      },
      {
        "@type": "WebSite",
        "@id": home + "#website",
        name: siteName,
        url: home,
        inLanguage: "en-NZ",
        publisher: { "@id": organisation },
      },
    ],
  };
}

export function seoHead(page, origin, publish) {
  const { path, title, description } = page;
  const meta = (name, value, attribute = "name") =>
    `<meta ${attribute}="${name}" content="${escapeHtml(value)}" />`;
  const tags = [
    `<title>${escapeHtml(title)}</title>`,
    meta("description", description),
    '<link rel="icon" href="/favicon.ico" sizes="16x16 32x32 48x48" />',
    '<link rel="icon" href="/favicon-96.png" type="image/png" sizes="96x96" />',
    '<link rel="apple-touch-icon" href="/apple-touch-icon.png" sizes="180x180" />',
  ];
  if (!publish || !path) tags.push(meta("robots", "noindex"));
  if (path) {
    const canonical = origin + path;
    const image = origin + "/social-bakehouse.jpg";
    const imageAlt = "A baker beside shelves of freshly baked loaves at Daily Bread";
    tags.push(
      `<link rel="canonical" href="${escapeHtml(canonical)}" />`,
      ...Object.entries({
        "og:type": "website",
        "og:site_name": siteName,
        "og:locale": "en_NZ",
        "og:title": title,
        "og:description": description,
        "og:url": canonical,
        "og:image": image,
        "og:image:type": "image/jpeg",
        "og:image:width": 1200,
        "og:image:height": 630,
        "og:image:alt": imageAlt,
      }).map(([property, value]) => meta(property, value, "property")),
      meta("twitter:card", "summary_large_image"),
      meta("twitter:title", title),
      meta("twitter:description", description),
      meta("twitter:image", image),
      meta("twitter:image:alt", imageAlt),
    );
    if (path === "/") {
      const json = JSON.stringify(structuredData(origin), null, 2).replaceAll("<", "\\u003c");
      tags.push(
        '<script type="application/ld+json">',
        ...json.split("\n").map((line) => "  " + line),
        "</script>",
      );
    }
  }
  return tags.join("\n    ");
}

export function crawlerFiles(origin, publish) {
  if (!publish)
    return {
      "robots.txt":
        "# Crawlers must be able to read the preview's noindex meta tags.\nUser-agent: *\nDisallow:\n",
      "sitemap.xml": null,
    };

  const urls = Object.values(pages)
    .filter(({ path }) => path)
    .map(({ path }) => `  <url><loc>${escapeHtml(origin + path)}</loc></url>`);
  return {
    "robots.txt": `User-agent: *\nDisallow:\n\nSitemap: ${origin}/sitemap.xml\n`,
    "sitemap.xml": [
      '<?xml version="1.0" encoding="UTF-8"?>',
      '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
      ...urls,
      "</urlset>",
      "",
    ].join("\n"),
  };
}
