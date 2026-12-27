# Phase 2 progress

Branch `engineering/phase-2-production-readiness`, from `origin/main` at `4945f9b`. Rollback branch: `rollback/pre-phase-2-4945f9b`. Nothing pushed, merged or deployed.

## Phase 0: reconciliation

- Authoritative repository: `github.com/caydenstewart-ai/dailybread`. `origin/main` = `4945f9b` (fetched 2026-12-17).
- Every remote branch (`engineering/production-foundations2`, `feat/*`, `integration/finishing-touches`) is 0 commits ahead of main: nothing unmerged.
- The `~/Documents/...` copies and worktrees are not in this cloud container and were **not inspected**. Check them for uncommitted work on the owner's Mac before deleting anything.

## Phase 1: baseline

`pnpm check` on `4945f9b`: build current, format, lint, HTML, links, secrets, 85/85 tests, axe 44 page/viewport combinations clean. Browser tests need `BAKEHOUSE_CHROMIUM=/opt/pw-browsers/chromium` here. Performance not yet measured.

## Done

| Commit | Change |
| --- | --- |
| `fix: one cart line identity…` | Phases 2–3. `lineKey`/`parseLineKey` accept only canonical `<productId>_<slot>`, so `3_0` + `3_00` can no longer restore 198 units. The cart model validates product, variant, retired/unpriced/sold-out and quantity on add, edit, variant change and restore. Prices only from the catalogue; totals in cents. Removed saved lines show a notice. Options are `{ id, slot, label, price }`, with `retired` support, pinned IDs and a null Shopify map in `integration/` |
| `refactor: shared DOM-free order summary…` | Phase 4. `dist/shop/order.js` `orderSummary()` feeds cart estimate, postcode check and review. Review no longer reads `innerText`. Gift cards counting towards delivery minimum and free threshold is preserved behind `delivery.giftCardsCountTowardsThresholds` (**unconfirmed policy**) |
| `test: fulfilment…` | Phase 5. Scenarios A–E and pickup in F were already covered. Added: stale review closes when another tab changes the cart, tampered saved cart end to end. No fulfilment bugs reproduced |

| `fix: accept postcodes with typed or pasted spaces` (local, not pushed) | Owner reports. Leading or inner spaces (" 0602", "06 02", non-breaking) failed in cart and Delivery page because `maxlength="4"` truncated before validation. Spaces are now removed on input; validation stays four digits. Repeat baguette adds and disclosure toggles already worked; tests added for all three |

Tests: 85 → 106, all passing. Screenshots (15 pages × 2 viewports) match the baseline except `phone-shop`, which also differs between two baseline captures (non-deterministic image loading).

## Push status

Pushing any branch triggers a Cloudflare Pages preview build (GitHub check runs on `feat/*` and `engineering/*` heads show "Preview URL" / "Branch Preview URL" deployments, plus a "Workers Builds: dailybread" run). The four Phase 2 commits were **not pushed** pending owner approval of a preview deployment.

## Business decision needed

- Should emailed gift cards count towards the $25 local delivery minimum and the $120 free-delivery threshold? Today they do. Owner preference: they should not; awaiting Daily Bread confirmation before changing `delivery.giftCardsCountTowardsThresholds`.
- Product and card add buttons ignore a second press within 500 ms (double-tap guard). Keep, shorten or remove?

## Remaining

1. Phase 3 step 3 (key UI selection by variant `id`) and step 4 (cart v3). See `VARIANT-MIGRATION.md`.
2. Phase 6 targeted review of `pickup.js` (565 lines, owns pickup storage and review closing).
3. Phase 7 performance measurement (`scripts/metrics.mjs`) before any change; make the `phone-shop` screenshot deterministic.
4. Phases 8–13 as briefed.

## Next action

Run `scripts/metrics.mjs` on this branch and the rollback branch for a performance baseline, then start Phase 6 with `pickup.js`.
