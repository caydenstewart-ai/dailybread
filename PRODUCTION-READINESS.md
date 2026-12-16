# Production readiness

The storefront is a **static demonstration**. Nothing here makes it ready to take real orders. This page lists what stands between the demo and a live shop, and how changes are gated meanwhile.

## Gating changes before they reach production

Cloudflare Pages deploys from its Git integration ([ROLLBACK.md](ROLLBACK.md) records the verified settings: production branch `main`, build command `pnpm build && test -s dist/index.html`). **That build does not run tests, and the GitHub Actions workflow does not stop it.** A failing check on a pull request does not prevent a Cloudflare preview build, and a direct push to `main` deploys regardless of checks. Only a GitHub rule on `main` closes that gap.

Workflow once the owner approves the settings below:

1. Develop on a branch. Pushes and pull requests run `.github/workflows/check.yml`, which runs `pnpm check` from a frozen lockfile.
2. Cloudflare builds a preview of the branch. Check it behind Access.
3. Another person or agent reviews the actual diff.
4. Merge to `main` only when the `check` job is green. Cloudflare then deploys `main`.

Settings to enable in GitHub (repository owner approval needed; nothing here has been changed):

1. Repository **Settings → Rules → Rulesets → New branch ruleset**. Target the default branch `main`. Enforcement: Active.
2. Enable **Require a pull request before merging** with at least 1 approval, and **Require status checks to pass**, adding the check named `check`. It only appears in the list after the workflow has run once on a pull request.
3. Enable **Block force pushes** and **Restrict deletions**. Leave bypass empty, or limited to the owner for emergencies.
4. Repeat for the production branch if it is ever renamed. In Cloudflare, confirm under **Workers & Pages → project → Settings → Builds** that the production branch is `main` and review **Branch control** for preview builds.

Forks: the workflow uses `pull_request` with read-only permissions, no secrets and no `pull_request_target`. If Cloudflare deployment must wait for the checks, the alternative is to deploy from Actions with a Cloudflare API token. That adds a secret and a privileged workflow, so it needs separate approval.

## Business rules: confirmed, unconfirmed, undecided

| Rule | Where | Status |
| --- | --- | --- |
| Pickup and delivery: order before 12:00 Auckland time, three days ahead, 28-day window | `bakery-schedule.js`, `data/business.js` | Existing approved behaviour. Pickup and delivery are separate settings by design. A test keeps the Christmas Eve deadline consistent between them |
| Local delivery: zones and fees, $25 minimum (inclusive), free over $120 (exclusive), nationwide free over $150, nationwide rates | `data/business.js` | Existing approved values. Not independently verified against Shopify |
| Delivery and dispatch closure days 25, 26 Dec, 1, 2 Jan | `delivery.closedMonthDays` | Existing approved behaviour, applied every year |
| Bakery hours, Federal St weekday-only and public-holiday closure, Anzac Day | `bakery-schedule.js`, `data/public-holidays.js` | Sourced from the page named in `schedule.source` (Daily Bread’s Christmas hours). The public holiday table is finite and needs extending each year |
| New Lynn and Kings Plant Barn café holiday hours | `bakery-schedule.js` | **Unconfirmed** by Daily Bread. The site says so to customers |
| Delivery on public holidays other than the four closure days (for example Good Friday, Waitangi Day) | none | **Undecided.** Delivery dates ignore public holidays except those four days. Daily Bread must say whether they deliver |
| Rural delivery and nationwide dispatch cutoffs outside Christmas | `holidayDelivery` in `data/business.js` | Dated for 2026. Needs yearly review |
| Which variants are separate stock items | catalogue | **Undecided.** See [VARIANT-MIGRATION.md](VARIANT-MIGRATION.md) |

## Browser checks are not security

Everything in this repository runs in the visitor's browser and can be altered. Before real orders, a server or Shopify must enforce all of the following. The frontend must never be the authority:

- Product, variant, price, discount, gift card value and stock, from Shopify, not the catalogue file.
- Order cutoff, lead time, closure days, bakery hours and the selected pickup date, checked at order time against Auckland time on the server.
- Delivery postcode, zone, fee, minimum and free-delivery threshold.
- Quantity limits and pickup-only or preorder restrictions.
- Payment, taxes, shipping and order creation, on Shopify's hosted checkout. No card data should touch this site.
- Staff verification of each order against the chosen bakery and date, until automated confirmation is proven.

## Shopify boundary

Not started, and blocked on access. Needs from Daily Bread: a test store with test checkout, Storefront API access, mapped products and variants, stock at named pickup locations, an agreed way to carry bakery and date through checkout (cart attributes, line properties or order notes) and who verifies it in Fresho or Shopify. See [SHOPIFY-PILOT.md](SHOPIFY-PILOT.md). First milestone: one controlled New Lynn Rēwena pickup test order.

| Should move to Shopify | Should stay in this repository |
| --- | --- |
| Products, variants, prices, stock, SKUs, gift cards, discounts, taxes | Photography, page copy, navigation, brand, layout |
| Fulfilment locations and pickup availability, shipping and delivery rates | Opening hours shown for marketing, unless Shopify location hours are adopted |
| Orders, customers, payments | Menus, FAQ, catering information |

When integrating, keep tokens out of `dist/`. Only a public Storefront token is acceptable in the browser, and `connect-src` in [SECURITY-HEADERS.md](SECURITY-HEADERS.md) must be updated first.

## Monitoring plan (not active)

Nothing is switched on, and no account or subscription exists. When Daily Bread approves:

- **Uptime.** A free external check of `/`, `/holiday-hours` and one product page every few minutes, alerting an owner mailbox. Cloudflare's built-in notifications for deployment failures cost nothing.
- **Application errors.** An error service or a small first-party endpoint reporting only the message, page and release, with no cart contents, postcodes or personal data. Update the CSP first. Do not add session replay or advertising trackers.
- **Checkout failures.** Count failed checkout creations and abandoned carts from Shopify's own reports. The local event vocabulary in [ANALYTICS.md](ANALYTICS.md) already names delivery failures. Review monthly in the [commerce report](MONTHLY-COMMERCE-REPORT.md).
- **After each release.** Run the smoke checks in [ROLLBACK.md](ROLLBACK.md).

## Not yet tested

Safari, Firefox and physical phones. The Cloudflare preview with the security headers. Cloudflare Access behaviour with the new headers. Shopify in any form.
