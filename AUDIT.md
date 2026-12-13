# Daily Bread Bakehouse technical audit

13 December 2026 · Baseline `f2eb405`, the local source for the private Bakehouse preview. Scope covers the storefront, holiday hours page, standalone pastry card, browser data and interactions, styles, assets, tests and hosting manifest. The separate design and meeting previews are separate codebases.

A Git bundle with complete history and a static export were verified before website files were changed. The bundle is at `../../bakehouse-audit-backup/bakehouse-f2eb405.bundle` from the checkout. Restore with `git clone /absolute/path/to/bakehouse-f2eb405.bundle bakehouse-restored` and use commit `f2eb405`.

## Initial findings by severity

| Severity | Evidence in the baseline | Disposition |
| --- | --- | --- |
| High for commerce | `dist/pickup.js:44` creates a local Order preview dialog. The sign-in view says it uses a sample address. There is no service to validate stock, prices, payment, dispatch or pickup on the server. | Preserved as a preview. Production ordering and authentication require separate approved work. |
| High for maintenance | `dist/catalogue.js:1` relies on array order for URLs and saved cart indices. The 36,676-byte `dist/storefront.js` mixes navigation, search, menus, cart, delivery, galleries and content. `dist/storefront.js:328` replaces a window-level render function to save carts. `dist/pickup.js` calls back through window globals and reads its total from the page. | Explicit product IDs retain links and storage compatibility. Modules now exchange typed-by-convention records and explicit callbacks. Totals come from cart data. |
| Medium for security | Inline event attributes and HTML assembled from product, FAQ and location data make the boundary between authored HTML and visitor input hard to audit and prevent a strict script policy. No secret patterns were found in checked text or the inspected Git history. | Removed inline handlers and escaped dynamic labels, attributes and search text. FAQ and descriptive rich text remain authored HTML. Added a build scan and package advisory auditing. |
| Medium for layout | `dist/bakery.css` is 51,584 bytes and repeats header, typography and card declarations in successive revisions. The deleted cart drawer still had selectors. HTML and render functions supplied inline styles independently of the stylesheet. | Removed orphan drawer selectors and extracted inline declarations while retaining cascade order. Older overlapping design rules remain wherever their removal would require separate layout proof. |
| Medium for business updates | Bakery addresses lived in the storefront logic, the catering menu was mixed into a single 36,549-byte HTML page, and contacts and gallery references were repeated. Nested arrays and names such as `L`, `P`, `D`, `cur` and `pdraw` made updates difficult to trace. | Centralised data, named state and routines, and separated authored view templates. Business staff now have a maintenance guide. |
| Medium for performance | Initial rendering eagerly populated all 47 catalogue cards on the home page. Images already in the local build occupied about 8 MiB. | Shop now renders on entry. Kept image files and visual fidelity, including five images with no in-repository references to preserve old direct asset links. |
| Medium for assurance | The repository had five calendar tests and no dependency manifest, HTML validator, browser regression suite, automated accessibility scan or visual comparison. Axe found missing gallery labels, location menu labels that disagreed with visible wording, and an unfocusable bread strip. | Pinned seven development tools, added automated checks and improved gallery, menu and strip semantics without visible changes. |

## Verification

- 15 tests passed, including five calendar tests, two viewport-specific pickup journeys, checkout cutoff, Panettone, legacy cart migration and delivery quote, search/navigation/gallery/catering, and layout checks at 320, 390, 768 and 1440 px.
- Prettier, ESLint, generated HTML freshness, HTML validation and the credential-pattern check passed. The link checker verified 51 unique local destinations and catalogue, menu and gallery references. It inventoried 13 HTTP destinations without contacting those services.
- Axe scanned 16 routes at each of two sizes using WCAG 2.0 and 2.1 A/AA rule sets. The baseline had 15 affected elements across five route/rule combinations. The refactor had zero violations in the same scans. Keyboard and assistive-technology testing on physical devices remains a separate check.
- All 30 full-page before/after screenshot pairs matched pixel for pixel at 390 × 844 and 1440 × 1000 using software rendering. Screenshots are in `artifacts/baseline/` and `artifacts/after/`.
- The registry audit reported no known advisories in the installed development dependency graph. Runtime dependencies are zero. The seven direct development dependencies are Prettier, ESLint, HTML Validate, Playwright, axe-core, Pixelmatch and PNGJS. No prior dependencies were removed.
- A second reviewer independently compared all 47 product IDs, prices, options, statuses, asset references and copy, and compared pickup behavior across 800 dates, ten bakeries and both sides of noon. The review found a same-product selection reset, outdated guide references and weaknesses in the axe regression harness. All three were corrected and rechecked by that reviewer.

## Measurements

| Metric | Before | After |
| --- | ---: | ---: |
| Highest measured function complexity, ESLint decision count | 49 | 32 |
| Size of largest browser JavaScript file | 36,676 B | 23,903 B |
| Longest JavaScript line | 5,969 characters | 878 characters |
| Inline event attributes in HTML and templates rendered by JS | 20 | 0 |
| Inline style declarations in HTML and templates rendered by JS | 29 | 0 |
| Browser JavaScript files | 6 | 21 |
| Total uncompressed JavaScript source | 90,883 B | 114,318 B |
| Desktop homepage image requests, median of three cold loopback runs | 51 | 14 |
| Desktop homepage image bodies, median of three cold loopback runs | 4,666,725 B | 2,210,175 B |

The larger uncompressed source reflects named fields, formatting and smaller modules. The image measurement uses Chrome on loopback and excludes real CDN and device conditions. It is a request and byte count rather than a load time benchmark.

## Remaining production work

- Retail payments, customer authentication, inventory, authoritative fulfilment and order verification need an approved test integration and server-side validation before real orders are accepted. Owner decisions on unconfirmed holiday hours and pickup remain pending.
- Verify hosted security headers, access controls, caching, failure monitoring and rollback on the actual release target. Credential scanning is a pattern check and does not prove the absence of every kind of secret. Keep rich authored HTML under trusted review.
- The CSS still has a layered historical cascade. Product routes and stored variant slots still have backward-compatibility constraints. Some browser views still assemble trusted markup from templates. Physical devices and other browser engines have not been exercised by this audit.
- The photograph payload remains material on slow connections. Five apparently unused photos account for about 1.1 MB on disk and were kept for direct URL compatibility. External link uptime and business policy content were outside this local verification.

## Scores for the local refactor

| Area | Score | Reason |
| --- | ---: | --- |
| Readability | 8/10 | Explicit data names and smaller feature files. Some long HTML templates and inherited CSS remain. |
| Maintainability | 8/10 | Central data, stable IDs, documented updates and repeatable checks. The older CSS cascade still carries risk. |
| Architecture | 7/10 | Clear boundaries for a static storefront. The single-page routing and demo checkout limit the architecture for commerce. |
| Security | 7/10 | No payment integration or frontend secret requirement. Inline script removed and boundaries audited. Production security headers and transactional controls remain unverified. |
| Performance | 7/10 | Fewer homepage image requests. Several large photos and production cache behavior remain. |
| Test coverage | 8/10 | Appropriate regression, responsive, accessibility and visual coverage for the current storefront. No code percentage is claimed, and cross-browser and live integration coverage remain open. |
