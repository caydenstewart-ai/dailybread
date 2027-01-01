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
      couldn't load"). `closeFulfilmentReview` (`dist/checkout/review.js`) reads the `#review` popup, which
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
    before uploading. They did: 125 were back in `build/` by that evening, cause still unknown. Keep
    building to a temporary folder.
- [x] Note any uncommitted work, and which other copies of the project on my Mac are out of date
  - 2026-12-27: the brand look work was committed (c71fe06), later undone (204d3be). Work in this copy
    (`Documents/Daily Bread Site/Codex/Current Project/source`, moved out of `new-chat` that evening). Other copies found were behind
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
- [x] Decide how pickup works in Shopify checkout (pickup locations, shipping profiles). Tell me exactly what to set up in admin
  - Decided: Shopify's own store pickup, one location per bakery, with our cart passing on the choice.
    Steps are in `PICKUP-SETUP.md`. All ten bakeries were set up and tested on 2026-12-27.
  - Enforcing dates and cutoffs at checkout is a separate decision, in Phase 3.
  - Found before Ponsonby was set up: "Daily Bread - New Lynn" was the only pickup shop at checkout. Choosing Ponsonby in the cart gave New Lynn at
    checkout, with no date shown and **Ship** also offered.
  - Found: checkout can open on **Ship** even when the customer chose pickup in our cart.

## Needs Cayden
- [ ] Set the store's time zone to Auckland and weights to metric. Steps: `PICKUP-SETUP.md`, step 1.
- [x] Correct New Lynn's address in Shopify admin to 34D Portage Road
  - 2026-12-27: done by Cayden. Checkout now shows 34D.
- [x] Set up the other bakeries using `PICKUP-SETUP.md`
  - 2026-12-27: pickup is on for all ten. Checkout lists them for Rēwena, with "2-4 days".
- [x] Turn on pickup for **Federal St** in Shopify admin
  - 2026-12-27: done by Cayden. With 11 January chosen in the cart, checkout opened on Federal St, $13.00.
  - Our cart only offers Federal St dates from 11 January, when it reopens, and weekdays only. Shopify
    checkout can't enforce either.
- [x] Pass the chosen bakery to checkout (Cayden said yes, 2026-12-27)
  - Built in `dist/checkout/shopify.js` (`setCheckoutDelivery`) and `shopify-checkout.js`. Independent review
    done; `pnpm check` passes (174 tests, axe). How it works: `shopify/README.md`.
  - Tested on the unpublished theme "Daily Bread bakery checkout 2026-12-27" (#191114149997) with the real
    Checkout button. Each of the ten bakeries opened on itself: Ponsonby at 375 px, the rest at desktop width.
    Nationwide shipping opened on **Ship**.
  - Shopify ignores a change of bakery once checkout has been opened. At 375 px the cart showed the warning
    on screen, and the next press opened checkout, still on the first bakery as the warning says.
  - Not tested on Shopify: local delivery, a bakery without stock, a real phone or Safari, or a completed
    order from this theme. The theme was built before `dist/` was regrouped into folders; a build from the
    new layout has the same code lines, but has not been uploaded.
- [ ] After the pitch: decide whether Shopify counts stock, which products can be posted nationwide, and whether drinks are sold
      online. See "Decisions for you" in `PRODUCT-CHECKLIST.md`.
- [ ] After the pitch: set the five Christmas products to Draft in Shopify? They finished on 24 December but are still Active.
- [ ] `scripts/shopify-pickup-pilot.mjs` looks out of date: it checks for "Pickup bakery" and "Pickup date",
      but the site saves "Pickup location" and "Requested date". Update it or retire it?
- [ ] Before any push: GitHub's `feat/shopify-simplification` has a commit this folder lacks (7a38ffa,
      stray "… 2" files), and `main` has the separate unfinished `theme/` folder, whose tests fail.
- [ ] The other copy, `GitHub/dailybread`, is stopped partway through merging `feat/merge-brand-look` into
      `main`, with a conflict in `AGENTS.md`. Finish it or cancel it? Not touched.
- [ ] After the pitch: check costs before the real store: the session that added the bakeries saw a new location given POS
      Pro, which is normally a paid add-on.

## Phase 2 — Roll out products one at a time
**Paused, 2026-12-27.** Cayden is pitching the idea to Daily Bread first. Don't start Phases 2 to 5, or ask
Cayden to set up more in Shopify, until Cayden says the pitch is done. Rēwena is the working example.
- [x] Write and rehearse a five-minute demo: `DEMO-SCRIPT.md`
  - Found: Daily Bread's current site already runs on Shopify and uses the Zapiet app for pickup dates. So this
    is a new design for their shop, not a move to Shopify, and pickup should connect to Zapiet if they keep it.
- [x] Carry the bakery picked on Home or Shop into the cart (Cayden said yes, 2026-12-27)
  - A saved bakery and date are never changed by it, even if the date has passed. Independent review done and
    both its findings fixed. `pnpm check` passes (179 tests, axe).
  - Tested on the unpublished theme "Daily Bread pitch 2026-12-27" (#191119622253) at 1280 and 375 px, through
    to checkout. This is also the first upload with the regrouped `dist/` folders.

- [x] Hide holiday dates that have passed, and the banner link once the season ends (Cayden said yes, 2027-01-01)
  - On the unpublished theme "Daily Bread pitch 2027-01-01" (#191409193069), since replaced by v2
    below. Checked there: home page dates, search, cart, and checkout opening on Ponsonby.

- [x] Fix the theme's per-bakery "Holiday hours" links on Locations (Cayden said yes, 2027-01-01)
  - Fixed in the theme build, with a test. Links checked on theme #191409193069, at phone size too.

- [x] Phone product page and search polish (asked for by Cayden, 2027-01-01)
  - Previous and next on one line, search box empties on a new page, Add to cart much higher. Desktop is unchanged.
  - At 390 by 664, 23 of 45 products show all of Add to cart on the first screen (none did before). Long names,
    several photos and the preorder text push it lower on the rest.
  - The box around page headings is gone. Keyboard outlines on controls stay.
  - On the unpublished theme "Daily Bread pitch 2027-01-01 v2" (#191410274413). **Use this theme for the pitch.**
    Checked there at phone size, through to checkout on Ponsonby. No order placed.

For each product, in this order: I make it Active, put it on the Online Store
channel and give its variants the right SKUs and titles. Then add its ID to
Live product IDs on the dev theme and test add, change, remove, reload and totals.
- [x] Write me a checklist of every product with the SKUs and variant titles it needs in Shopify admin
  - 2026-12-27: `PRODUCT-CHECKLIST.md`. All 47 products are already Active, on the Online Store and match our
    SKUs, option names and prices, except the gift card (no SKUs).
  - Found: every product in stock except Rēwena can only be picked up at New Lynn. Each needs stocking at the
    other nine bakeries first.
- [ ] Everyday breads
  - Start with Kibbled Rye (ID 1), then the rest. Needs Cayden to stock it: `PRODUCT-CHECKLIST.md`, step 1.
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
