# Daily Bread Bakehouse

This repository contains the static Bakehouse storefront. The retail cart and sign-in are previews. The catering button links to Daily Bread's existing ordering provider. There is no backend, payment handling, production inventory integration, or credential configuration in this project.

## Run locally

Use Node 22.22 or newer in the 22 series, or Node 24.8 or newer. Use the pnpm version pinned in `package.json`.

```sh
pnpm install --frozen-lockfile
pnpm exec playwright install chromium
pnpm build
pnpm serve
```

Open `http://127.0.0.1:4173`. The local server binds to loopback, serves `/holiday-hours` from `holiday-hours.html`, and leaves the product and shop routes as hashes. Use `BAKEHOUSE_CHROMIUM` with an absolute browser executable path if Chromium is already installed separately. The preview server also sends the headers from `dist/_headers`.

## Run checks

```sh
pnpm format
pnpm build
pnpm check
pnpm audit:deps
```

`pnpm check` checks the generated HTML and security headers are current, verifies formatting and JavaScript, validates HTML, verifies local links and image references, scans the static build for known credential patterns, and runs the unit, browser, responsive and axe checks. Browser checks use a fixed Auckland date to make seasonal availability repeatable. The dependency audit queries the registry. The local link check inventories external destinations without issuing requests to them.

To compare against an earlier release, export its `dist/` to a separate directory and run the capture script against both directories using the same browser and machine.

```sh
node scripts/screenshots.mjs capture /path/to/previous/dist artifacts/baseline
node scripts/screenshots.mjs capture dist artifacts/after
node scripts/screenshots.mjs compare artifacts/baseline artifacts/after artifacts/differences
node scripts/metrics.mjs dist
```

## File layout

| Area | Source |
| --- | --- |
| Page structure and content | `templates/` and `templates/views/` |
| Built HTML and static assets | `dist/` |
| Styles | `dist/bakery.css` and the standalone `dist/pastry-card.css` |
| Public business data | `dist/data/`, `dist/dates/bakery-schedule.js`, `dist/data/catalogue.js` |
| Startup | `dist/storefront.js`, `dist/holiday-hours.js` |
| Browsing screens | `dist/browse/` |
| Cart and pickup | `dist/cart/` |
| Checkout and Shopify | `dist/checkout/` |
| Dates and helpers | `dist/dates/`, `dist/helpers/` |
| Tooling and regression checks | `scripts/` and `tests/` |

HTML in `dist` is generated and tracked so the existing hosting setup can use the checked release. Edit templates, then regenerate HTML. Browser modules, CSS and images in `dist` are maintained directly. [Maintenance guide](MAINTENANCE.md)

## Search and social metadata

Edit storefront titles and descriptions in `dist/data/seo.js` and standalone page metadata in `scripts/seo.mjs`. Product views use the catalogue name and first description paragraph. The icon set is derived from the existing croissant artwork. Both social cards use a 1200 × 630 crop of the approved homepage bakehouse photograph.

The home page and `/holiday-hours` each have their own HTML response, canonical URL and Open Graph and Twitter Card tags. When someone shares a link such as `/#catering` or `/#p-3`, the fragment stays in the browser and the platform receives the home document and its card. The browser title and description update after navigation. Separate search listings and social cards for those views would require real paths with view-specific HTML, metadata and links. The current hash links can be mapped to those paths in the browser during a future migration. [Google’s URL structure guidance](https://developers.google.com/search/docs/crawling-indexing/url-structure)

`pnpm build` puts `noindex` in every HTML document and removes any sitemap from a previous public build. Its robots file lets a crawler read the directive if it can reach the page. Keep the demo behind its existing access controls. A social crawler outside that access gate cannot retrieve the page or photo. For absolute metadata URLs in preview builds, set `BAKEHOUSE_SITE_ORIGIN` to the authorised preview origin. Cloudflare Pages builds can use their injected `CF_PAGES_URL`. Local builds default to `http://127.0.0.1:4173`. [Google’s noindex guidance](https://developers.google.com/search/docs/crawling-indexing/block-indexing)

After launch approval, run the public build in a clean release checkout using the confirmed HTTPS origin:

```sh
BAKEHOUSE_SITE_ORIGIN=https://approved-host.example pnpm build --public
BAKEHOUSE_SITE_ORIGIN=https://approved-host.example pnpm check:build --public
```

The public build generates `dist/sitemap.xml` from the home and Holiday Hours canonical URLs and advertises it in `dist/robots.txt`. The pastry card prototype retains `noindex`. Check the current holiday schedule, the photo’s public-use clearance, clean URL responses, canonical redirects, effective index directives, favicon and social image access on the approved host. Then validate the deployed social cards and submit the sitemap in Search Console. Keep generated public-build output out of the checked-in demo.

## Analytics and commerce reporting

Analytics is off by default. The [analytics guide](ANALYTICS.md) covers local debugging, event definitions, production consent review and the future Shopify handoff. The [monthly commerce report](MONTHLY-COMMERCE-REPORT.md) is the owner template for reporting after data is available.

## Status and limitations

This is a demonstration storefront, **not a production shop.** The cart ends at a local review. There is no Shopify connection, payment, inventory, server-side validation or monitoring, and no Shopify access has been granted. [Production readiness](PRODUCTION-READINESS.md) lists what is outstanding, which rules Daily Bread must still confirm, and the plan for gating merges. Safari, Firefox and physical devices have not been tested.

## Documentation map

[CLAUDE.md](CLAUDE.md) for developers and AI agents · [MAINTENANCE.md](MAINTENANCE.md) routine edits · [ROLLBACK.md](ROLLBACK.md) release and rollback · [SECURITY-HEADERS.md](SECURITY-HEADERS.md) · [VARIANT-MIGRATION.md](VARIANT-MIGRATION.md) · [PRODUCTION-READINESS.md](PRODUCTION-READINESS.md) · [SHOPIFY-PILOT.md](SHOPIFY-PILOT.md) · [ANALYTICS.md](ANALYTICS.md) · [AUDIT.md](AUDIT.md)

## Deployment handoff

After the owners approve a release, build and verify it from a clean checkout. The current Sites manifest points at `dist/`. Serve that directory with clean HTML URLs and check the approved audience, the site root, `/holiday-hours`, and the existing product and cart routes after release. The local HTTP server is for development. Review the audit's production items before enabling real ordering. Keep service credentials and order processing server-side if an integration is added later. [Audit report](AUDIT.md)
