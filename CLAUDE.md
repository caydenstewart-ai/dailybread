# Daily Bread Bakehouse: agent and developer guide

@AGENTS.md

Static storefront for an Auckland bakery. Demo cart by default. Inside the Shopify theme (`shopify/README.md`) the same code uses the Shopify cart, prices and checkout for the products listed in the theme's Live product IDs setting. Read `AGENTS.md` for the standing project rules. This file adds the working map.

## Git safety

- Before editing: `pwd`, `git remote -v`, `git branch --show-current`, `git status`, `git worktree list`. Never reset, stash, rebase or force-push work you did not start.
- Work on an `engineering/*` or `feat/*` branch. No pushes, pull requests, merges, deploys, Cloudflare or GitHub settings changes without the owner's approval.
- Photography work lives on its own branch. Do not mix it into engineering commits.

## Commands

```sh
pnpm install --frozen-lockfile
pnpm build            # regenerate dist/*.html and dist/_headers from templates/ and data
pnpm check            # everything CI runs: build is current, format, lint, HTML, links, secrets, tests, axe
pnpm test             # unit and browser tests; set BAKEHOUSE_CHROMIUM=<chrome path> if Playwright's browser is not installed
pnpm format           # only before committing; do not reformat unrelated files
```

## Architecture

| Concern | Location | Notes |
| --- | --- | --- |
| Authored HTML | `templates/` | `dist/*.html` and `dist/_headers` are generated. Never edit them by hand |
| Business settings | `dist/data/business.js`, `dist/dates/bakery-schedule.js`, `dist/data/public-holidays.js` | The only place for prices, fees, cutoffs, hours, closures |
| Rules as pure functions | `dist/dates/bakery-calendar.js`, `dist/cart/delivery.js`, `dist/cart/cart-model.js`, `dist/cart/order.js` | No DOM. Unit-tested. Change rules here, not in views. Cart lines are only changed through cart-model functions; `orderSummary()` is the one order calculation |
| Rendering and events | `dist/browse/`, `dist/cart/cart-view.js`, `dist/cart/pickup.js`, `dist/checkout/review.js` | Escape visitor text or use `textContent` |
| Catalogue | `dist/data/catalogue.js` | Explicit product IDs. Options are `{ id, slot, label, price }`. **`id` and `slot` are permanent; `slot` is saved in carts. Never change, reuse or remove one; mark withdrawn options `retired: true`.** `tests/fixtures/variant-slots.json` enforces this |
| Security headers | `scripts/headers.mjs` | Hashes derived from built HTML. CSP stays report-only until approved |
| Styles | `dist/bakery.css` | One layered cascade. Do not reorder or merge rules without screenshot comparison |

Pickup, delivery and catering rules are deliberately independent settings. Use Auckland time for anything date-dependent.

## Key rules

- Pickup: order before 12:00 Auckland, 3 days ahead, 28-day window. Federal St is weekdays only and closed on public holidays.
- Delivery: $25 minimum (inclusive), free over $120, zones in `business.js`, closure days in `delivery.closedMonthDays`.
- Browser data is untrusted. Saved carts and pickup choices are validated on load.
- Do not claim production readiness. See `PRODUCTION-READINESS.md`.

## Workflow

1. Read the relevant file and test first. Change one thing.
2. Add or update a deterministic test with a fixed Auckland date. Reproduce a bug before fixing it.
3. `pnpm build && pnpm format && pnpm check`. Report failures and skipped checks honestly.
4. Small commits with a category prefix (`test:`, `refactor:`, `security:`, `docs:`).
5. Ask for independent review of the real diff before merging.

Routine tasks (hours, closures, products, photos, delivery rules, rollback) are in `MAINTENANCE.md`. Release and rollback are in `ROLLBACK.md`.

## Start of session

- Read `PLAN.md` for current progress. If another doc disagrees with it about what's done, trust `PLAN.md` and tell me.
- If this file and `AGENTS.md` disagree, follow `AGENTS.md`.

## Where to work

- This `source` folder is the only real project. Don't edit or upload `../theme`, `../Daily-Bread-Preview`, `../Daily-Bread-Preview.zip`, `../outputs` or `shopify/build-simplified`. They are old copies.
- `shopify/build/` is generated. Change `templates/`, `dist/` or `shopify/`, then rebuild it.

## Running checks on this Mac

Playwright's browser isn't installed, so use Chrome:

```sh
export BAKEHOUSE_CHROMIUM="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
pnpm check
python3 shopify/build-theme.py
```

- Browser tests have timed out before and passed on a rerun. Rerun a timeout once. If it fails again, treat it as a real failure.

## Known traps

- The theme removes everything inside `demo-only` markers, including the `#review` popup. Shared code must not assume those elements exist.
- `shopify/build/` can contain stray copies with names like `theme 2.liquid`. Check for them after a rebuild and never upload them. Report them to me rather than deleting them.
- Only products in the Live product IDs setting can be ordered. Others showing as unavailable is expected, not a bug.
