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

Open `http://127.0.0.1:4173`. The local server binds to loopback, serves `/holiday-hours` from `holiday-hours.html`, and leaves the product and shop routes as hashes. Use `BAKEHOUSE_CHROMIUM` with an absolute browser executable path if Chromium is already installed separately.

## Run checks

```sh
pnpm format
pnpm build
pnpm check
pnpm audit:deps
```

`pnpm check` checks the generated HTML is current, verifies formatting and JavaScript, validates HTML, verifies local links and image references, scans the static build for known credential patterns, and runs the unit, browser, responsive and axe checks. Browser checks use a fixed Auckland date to make seasonal availability repeatable. The dependency audit queries the registry. The local link check inventories external destinations without issuing requests to them.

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
| Public business data | `dist/data/`, `dist/bakery-schedule.js`, `dist/catalogue.js` |
| Page behavior | `dist/storefront.js`, `dist/navigation.js`, `dist/content.js`, `dist/home-and-catering.js`, `dist/holiday-hours.js` |
| Cart and pickup | `dist/shop/` and `dist/pickup.js` |
| Tooling and regression checks | `scripts/` and `tests/` |

HTML in `dist` is generated and tracked so the existing hosting setup can use the checked release. Edit templates, then regenerate HTML. Browser modules, CSS and images in `dist` are maintained directly. [Maintenance guide](MAINTENANCE.md)

## Deployment handoff

After the owners approve a release, build and verify it from a clean checkout. The current Sites manifest points at `dist/`. Serve that directory with clean HTML URLs and check the approved audience, the site root, `/holiday-hours`, and the existing product and cart routes after release. The local HTTP server is for development. Review the audit's production items before enabling real ordering. Keep service credentials and order processing server-side if an integration is added later. [Audit report](AUDIT.md)
