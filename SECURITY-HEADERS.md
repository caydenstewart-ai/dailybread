# Proposed security headers

Status: **proposal, not enabled.** Cloudflare Pages applies a `_headers` file from the published directory, so creating `dist/_headers` and merging it to `main` would turn these on. That needs owner approval.

## Assessment

The storefront suits a strict policy. Scripts, styles, images and fonts are same-origin, there are no iframes, inline styles or inline event handlers, and external services are reached only by ordinary links. There are three small inline scripts, which can be allowed by hash. JSON-LD blocks are data and need no allowance.

## Proposed `dist/_headers`

Stage 1 reports the CSP without enforcing it. The other headers take effect immediately.

```text
/*
  X-Content-Type-Options: nosniff
  X-Frame-Options: DENY
  Referrer-Policy: strict-origin-when-cross-origin
  Permissions-Policy: camera=(), microphone=(), geolocation=(), payment=(), usb=()
  Content-Security-Policy-Report-Only: default-src 'self'; script-src 'self' 'sha256-uEqz2VDieRzD9a3lKOZ1HgZC9FWIoIBLdVlQjCiFYj8=' 'sha256-EPKKuYrAFCyTZ5WKKDBdxFypNexcUDf4bJeic/mvzFs=' 'sha256-zTiS4y9ls3wMXo8aivW224W3W/8ykbLNDFuvIHeNshw='; style-src 'self'; img-src 'self'; font-src 'self'; connect-src 'self'; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'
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

On 17 December 2026 the CSP above was **enforced** locally in Chrome against this branch's `dist/`, following every same-origin link from `/`, `/holiday-hours`, `/pastry-card-preview` and a missing path (84 routes). There were no violations, and a deliberately injected inline script was blocked. This did not cover Safari, Firefox, Cloudflare itself or every interactive state.

## Rollout

1. Check the Cloudflare dashboard for features that inject scripts: Web Analytics, Rocket Loader, Email Address Obfuscation, Zaraz. Any that are on will conflict with `script-src` and need a decision first.
2. Add `dist/_headers` as above on a branch and confirm the headers on the Access-protected preview deployment.
3. Exercise cart, pickup, delivery and order review on desktop and an iPhone with the console open. No endpoint is proposed for reports, so violations are read from the console.
4. After a clean pass, rename `Content-Security-Policy-Report-Only` to `Content-Security-Policy`.
5. Roll back by reverting the `_headers` commit.

## Ongoing

- Editing any inline script (in `templates/index.html`, `templates/views/home.html` or `templates/views/page-loader.html`) changes its hash. Once the CSP is enforced, add a check that compares the hashes in `_headers` with the built HTML.
- Enabling analytics or adding Shopify, payment or monitoring scripts requires reviewing `script-src`, `connect-src`, `form-action` and possibly `frame-src`.
