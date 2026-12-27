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
    width. One 401 "failed to load resource" console error, traced below.
- [x] Fix: in the theme, a saved pickup date that is no longer allowed crashes the page ("This page
      couldn't load"). `closeFulfilmentReview` (`dist/shop/review.js`) reads the `#review` popup, which
      the theme removes. Returning customers would hit this. Do before Phase 1.
  - 2026-12-27: fixed in ce44253 with a browser test; `pnpm check` passes (152 tests, axe). Confirmed on
    the unpublished theme "Daily Bread phase 1 2026-12-27" (#191104417901) with the date that crashed
    before, at 1280 and 375 px: the page loads and asks for another date. Pressing Checkout then stops at
    the date field (pressed live at 375 px; the browser test covers both sizes).
  - The 401 console error is Shopify's own bot check (`/sf_private_access_tokens`), not our code.
  - Choice: built with `build-theme.py --out <temporary folder>`, because `shopify/build/` had gained 158
    numbered copies ("theme 3.liquid") since a clean rebuild. They were not uploaded.
    With Cayden's OK, 282 were moved to the Mac's Trash the same day (158 from `build/`, 124 from
    `build-simplified/`), after checking each was a duplicate or already in git. If more appear, check
    before uploading.
- [x] Note any uncommitted work, and which other copies of the project on my Mac are out of date
  - 2026-12-27: the brand look work was committed (c71fe06), later undone (204d3be). Work in this copy
    (`Documents/Daily Bread Site/Codex/Current Project/new-chat/source`). Other copies found were behind
    or older snapshots; some may hold unsaved work, so check before deleting.

## Phase 1 — Prove checkout end to end with one product
- [x] Hosted checkout opens with the same lines and prices as the cart (needs the storefront password or an admin preview)
  - 2026-12-27, same theme: 1 Toast slice, 1 Sandwich slice and 2 Whole, $52.00. Lines, quantities and
    prices match at desktop width; at mobile width I checked the total. Shopify's test payment gateway is on. No details entered, no order.
- [x] One test order with Shopify's test payment (only with my OK)
  - 2026-12-27: Cayden placed it. Confirmation #8UNQPYZ0L, 1 Whole and 1 Toast slice Rēwena, $26.00,
    pickup at New Lynn. The site's cart was empty afterwards. The confirmation page shows the pickup shop
    but not the requested date (6 January 2027).
- [x] Pickup location, requested date and notes show on the order for staff
  - 2026-12-27: checked from Cayden's screenshot of test order #1002. The note is under **Notes**. Pickup
    location (New Lynn) and Requested date (2027-01-06) are under **Additional details** and in the note.
  - Problem: next to the items, Shopify shows its own pickup time, "Wednesday at 8:50 pm", not the date the
    customer chose. Staff must go by **Requested date**.
  - Problem: the store clock isn't on Auckland time. An order placed at about 2:51 pm on 27 December shows
    as 8:51 pm on 26 December, which fits US Eastern time. Weights also show in pounds.
- [ ] Decide how pickup works in Shopify checkout (pickup locations, shipping profiles). Tell me exactly what to set up in admin
  - Steps are in `PICKUP-SETUP.md`. Not ticked: they need doing in admin, and a decision (below).
  - Found before Ponsonby was set up: "Daily Bread - New Lynn" was the only pickup shop at checkout. Choosing Ponsonby in the cart still gives New Lynn at
    checkout, with no date shown and **Ship** also offered.
  - Found: checkout can open on **Ship** even when the customer chose pickup in our cart.

## Needs Cayden
- [ ] Set the store's time zone to Auckland and weights to metric. Steps: `PICKUP-SETUP.md`, step 1.
- [x] Correct New Lynn's address in Shopify admin to 34D Portage Road
  - 2026-12-27: done by Cayden. Checkout now shows 34D.
- [ ] Set up the other bakeries using `PICKUP-SETUP.md`.
  - 2026-12-27: Ponsonby is set up and offered at checkout for all three Rēwena options.
- [ ] Say yes or no to trialling a way for the cart to pass the chosen bakery to checkout. Needs a second
      bakery set up first, or there is nothing to choose between.
  - Tried in the browser on the dev store, 2026-12-27. No code built, no order. It works without an app or
    token: `cartBuyerIdentityUpdate` accepts the ID from `/cart.js`, and asking for pickup at New Lynn
    changed checkout from **Ship** to **Pickup**. A made-up bakery ID did no harm: checkout still opened.
  - The same API lists the pickup shops that stock a product (`storeAvailability`), so
    `shopify/snippets/db-shopify-data.liquid` probably doesn't need changing.
  - Catch: once checkout has been opened, later changes are ignored with no error. Saving the date and note
    or changing a quantity didn't free it. Emptying the cart did. So a customer who goes back and picks
    another bakery would still see the first one at checkout. The reply shows the old choice, so our cart
    could spot this and warn them.
  - Later on 2026-12-27, with Ponsonby set up: asking for Ponsonby opened checkout on Ponsonby, and asking for
    New Lynn opened it on New Lynn. Going back and changing bakery was still ignored.
  - Not tested: a bakery without stock, or a completed order at Ponsonby.
- [ ] `scripts/shopify-pickup-pilot.mjs` looks out of date: it checks for "Pickup bakery" and "Pickup date",
      but the site saves "Pickup location" and "Requested date". Update it or retire it?
- [ ] Before any push: GitHub's `feat/shopify-simplification` has a commit this folder lacks (7a38ffa,
      stray "… 2" files), and `main` has the separate unfinished `theme/` folder, whose tests fail.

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
