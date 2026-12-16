# Security headers

Status: **implemented on the engineering branch, not deployed.** `pnpm build` generates `dist/_headers` (source: `scripts/headers.mjs`). Cloudflare Pages applies that file from the published directory, so **merging it to `main` turns these headers on.** That needs owner approval. Do not edit `dist/_headers` by hand: `pnpm check:build` fails if it differs from the generated file.

The Content-Security-Policy is **report-only**. The other four headers are enforced as soon as they are deployed.

## Assessment

The storefront suits a strict policy. Scripts, styles, images and fonts are same-origin, there are no iframes, inline styles or inline event handlers, and external services are reached only by ordinary links. There are three small inline scripts, allowed by hash. JSON-LD blocks are data and need no allowance.

## How the policy stays correct

- The build computes each inline script's SHA-256 from the final HTML and writes it into `script-src`. Editing an inline script changes its hash automatically on the next `pnpm build`.
- `tests/headers.test.mjs` recomputes the hashes from `dist/*.html` and fails if `dist/_headers` allows a different set, if the policy gains `unsafe-inline`, `unsafe-eval`, wildcards or remote origins, or if a page gains an inline style or event handler. It also asserts that HSTS is absent.
- The generated headers are:

```text
X-Content-Type-Options: nosniff
X-Frame-Options: DENY
Referrer-Policy: strict-origin-when-cross-origin
Permissions-Policy: camera=(), microphone=(), geolocation=(), payment=(), usb=()
Content-Security-Policy-Report-Only: default-src 'self'; script-src 'self' <hashes>; style-src 'self'; img-src 'self'; font-src 'self'; connect-src 'self'; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'
```

| Header | Purpose | Compatibility note |
| --- | --- | --- |
| `X-Content-Type-Options` | Stops MIME sniffing | None expected |
| `X-Frame-Options`, `frame-ancestors` | Stops clickjacking | Remove or narrow if the site must be embedded, for example in a pitch deck. `frame-ancestors` does nothing while the CSP is report-only |
| `Referrer-Policy` | Limits URL leakage to other sites | Matches the current default in major browsers |
| `Permissions-Policy` | Disables unused browser features | Revisit `payment` if an on-site wallet button is added |
| CSP | Limits what injected markup can load or run | See rollout below |

HSTS is deliberately left out. Decide it with the final custom domain and every subdomain in view, because browsers cache it and a mistake is slow to undo. Start with a short `max-age` and no `includeSubDomains` or `preload`.

## Evidence so far

The local preview server (`scripts/serve.mjs`) sends the generated headers, and every journey in `tests/browser.test.mjs` fails on any `securitypolicyviolation` event. On 16 December 2026 all 65 tests passed with no violations in headless Chromium at 390px and 1440px. A probe confirmed the detector reports an injected inline script and a foreign image. Safari, Firefox, Cloudflare itself and the Access-protected preview were **not** tested.

## Rollout

1. Check the Cloudflare dashboard for features that inject scripts: Web Analytics, Rocket Loader, Email Address Obfuscation, Zaraz. Any that are on will conflict with `script-src` and need a decision first.
2. Deploy the branch to the Access-protected preview and confirm the response headers (`curl -I` with the Access credentials, or the browser network panel).
3. Exercise cart, pickup, delivery and order review on desktop and an iPhone with the console open. No endpoint is proposed for reports, so violations are read from the console.
4. After a clean pass and owner approval, rename `Content-Security-Policy-Report-Only` to `Content-Security-Policy` in `scripts/headers.mjs` and rebuild.
5. Roll back by reverting the `_headers` commit.

## Possible conflicts

None of these services is enabled by this repository. Each needs a decision before it is switched on.

| Service or integration | Conflict | Action when adopted |
| --- | --- | --- |
| Cloudflare Web Analytics | The injected beacon is a script and posts to a Cloudflare host, so `script-src` and `connect-src` would report it | Add the exact beacon host after owner approval, or use the dashboard-free analytics already in `ANALYTICS.md` |
| Rocket Loader | Rewrites script tags, which breaks hash matching | Keep off |
| Email Address Obfuscation | Injects a script into the HTML and changes the page | Turn off for this site. Contact addresses are public by design |
| Zaraz | Injects third-party scripts and requests | Keep off until a consent decision is made |
| Shopify Storefront API | Needs `connect-src` for the shop domain | Add that one host |
| Shopify checkout or payment wallets | Navigations to a hosted checkout need `form-action` if a form posts there. Embedded wallets need `frame-src`, `script-src` and `Permissions-Policy: payment` | Review when the checkout design is chosen |
| Error-reporting service | Needs `connect-src` for its ingest host and possibly `script-src` | Add the single host, and avoid sending personal data |
| Embedding the site elsewhere | `X-Frame-Options: DENY` and `frame-ancestors 'none'` block any iframe, including pitch decks and design-review tools | The repository contains no embedding workflow. Check before the owner demonstration, and relax to `SAMEORIGIN` or an allowlist only if needed |

## Ongoing

- Hashes follow inline-script edits automatically. A change to the inline scripts in `templates/` shows up in the `dist/_headers` diff for review.
- Enabling analytics or adding Shopify, payment or monitoring scripts requires reviewing `script-src`, `connect-src`, `form-action` and possibly `frame-src`.
