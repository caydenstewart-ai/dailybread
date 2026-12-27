# PLAN.md — making the Daily Bread shop real on Shopify

Tick items off as they're done (`[x]`). Add notes under a step if something
comes up. Work top to bottom. See AGENTS.md for the rules and `shopify/README.md`
for how the theme and the Live product IDs setting work.

## Phase 0 — Check where we are
- [x] Short status report: what's live in the theme, what's still demo-only, and whether `pnpm check` passes
  - 2026-12-27: only Rēwena can be ordered in the theme; the static site cart is still a demo. Hosted
    checkout and orders are unverified. `pnpm check` passes (151 tests, axe) on c71fe06, using installed
    Chrome through `BAKEHOUSE_CHROMIUM` because Playwright's browser is not installed. Two browser tests
    timed out once and passed on rerun.
- [x] Confirm Rēwena (product 3, SKUs `DB-3-0/1/2`) still adds to the real cart on the unpublished dev theme
  - 2026-12-27, theme "Daily Bread check 2026-12-27" (#191102386285): all three add, quantity up and
    down, slicing change, remove and reload match `/cart.js` at $13.00. Add also works at mobile width.
    Upload reported one error: Shopify would not delete its default `templates/gift_card.liquid`.
- [x] Undo the 27 December brand look (not wanted); keep its layout fixes
  - 2026-12-27: `pnpm check` passes (150 tests, axe). The built theme is identical to the unpublished
    "Daily Bread old look 2026-12-27" (#191103238253); add to cart works there at desktop and mobile
    width. One 401 "failed to load resource" console error, source not yet traced.
- [ ] Fix: in the theme, a saved pickup date that is no longer allowed crashes the page ("This page
      couldn't load"). `closeFulfilmentReview` (`dist/shop/review.js`) reads the `#review` popup, which
      the theme removes. Returning customers would hit this. Do before Phase 1.
- [x] Note any uncommitted work, and which other copies of the project on my Mac are out of date
  - 2026-12-27: the brand look work was committed (c71fe06), later undone, not pushed. Work in this copy
    (`Documents/Daily Bread Site/Codex/Current Project/new-chat/source`). Other copies found were behind
    or older snapshots; some may hold unsaved work, so check before deleting.

## Phase 1 — Prove checkout end to end with one product
- [ ] Hosted checkout opens with the same lines and prices as the cart (needs the storefront password or an admin preview)
- [ ] One test order with Shopify's test payment (only with my OK)
- [ ] Pickup location, requested date and notes show on the order for staff
- [ ] Decide how pickup works in Shopify checkout (pickup locations, shipping profiles). Tell me exactly what to set up in admin

## Phase 2 — Roll out products one at a time
For each product, in this order: I make it Active, put it on the Online Store
channel and give its variants the right SKUs and titles. Then add its ID to
Live product IDs on the dev theme and test add, change, remove, reload and totals.
- [ ] Write me a checklist of every product with the SKUs and variant titles it needs in Shopify admin
- [ ] Everyday breads
- [ ] Pastries and boxes
- [ ] Drinks, deli and retail
- [ ] Decide how seasonal preorders and gift cards will work (currently not allowed as live)

## Phase 3 — Shopify rules
- [ ] Delivery zones, $25 minimum, free over $120 local / $150 nationwide set up as Shopify shipping rates
- [ ] Pickup cutoffs (noon, 3 days ahead, Federal St weekdays only): decide between Shopify settings and a checkout validation Function
- [ ] Order confirmation email shows the pickup date (edit in admin)

## Phase 4 — Search and URLs
- [ ] Plan for real URLs (`/products/...`, `/pages/...`) so products show up in Google, keeping old `#hash` links working
- [ ] Meta descriptions, alt text, product structured data

## Phase 5 — Before going live
- [ ] Open business questions answered (see PHASE-2-PROGRESS.md: gift cards and delivery thresholds, double-tap guard)
- [ ] Full test order on the dev store, mobile and desktop
- [ ] Publish the theme (I'll do this, with a rollback point)
- [ ] Remove the store password (I'll do this)
