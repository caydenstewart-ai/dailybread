# PLAN.md — making the Daily Bread shop real on Shopify

Tick items off as they're done (`[x]`). Add notes under a step if something
comes up. Work top to bottom. See AGENTS.md for the rules and `shopify/README.md`
for how the theme and the Live product IDs setting work.

## Phase 0 — Check where we are
- [ ] Short status report: what's live in the theme, what's still demo-only, and whether `pnpm check` passes
- [ ] Confirm Rēwena (product 3, SKUs `DB-3-0/1/2`) still adds to the real cart on the unpublished dev theme
- [ ] Note any uncommitted work, and which other copies of the project on my Mac are out of date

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
