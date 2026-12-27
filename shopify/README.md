# Shopify theme

The static storefront in `dist/` becomes a Shopify theme with `python3 shopify/build-theme.py`
(output `shopify/build/`, ignored by git, never hand-edited). Liquid that must survive a rebuild
lives here in `shopify/`. The theme build needs `esbuild`: pass `--esbuild <path>` if it is not at
`../buildtools/node_modules/.bin/esbuild`.

## How it works

- `snippets/db-shopify-data.liquid` publishes Shopify's products, variants, prices and
  availability as `window.dbShopify`. Without it the site stays the static demo.
- `dist/checkout/shopify.js` maps each Shopify variant to the catalogue by **SKU `DB-<productId>-<slot>`**
  and requires the Shopify variant title to equal the catalogue label. Anything else is
  unavailable. This is the stable mapping, so no Shopify IDs are copied into the repository and
  `integration/shopify-variant-map.json` stays unused.
- Shopify's price and availability overwrite the catalogue's. The cart is the Shopify cart (Ajax
  Cart API), stored by Shopify, so it persists across reloads and tabs.
- Only products listed in the theme setting **Live product IDs** (currently `3`, Rēwena) can be
  ordered. Widen it only after the previous product is verified on a development theme.
- Checkout handoff re-reads the cart, writes `Fulfilment`, `Pickup location`, `Requested date`,
  `Delivery postcode` as cart attributes and the order notes as the cart note. It then asks Shopify to
  open checkout on the chosen method and bakery (`setCheckoutDelivery`), and opens `/checkout`.

**Attributes and notes are information for staff only. Shopify does not enforce them.** Pickup
cutoffs, weekday-only Federal St, delivery zones and minimums need Shopify configuration (pickup
locations, shipping profiles) or a checkout validation Function, set up separately.

## Test on an unpublished theme

```sh
npm install --prefix /tmp/shopify-cli @shopify/cli      # once
shopify theme check --path shopify/build
shopify theme push --path shopify/build --store daily-bread-zi6dpgnd.myshopify.com --unpublished --theme "Daily Bread shopify-dev"
```

Preview with the URL the CLI prints. Never `--live`. Sign-in happens in the browser; no token is
stored in the repository.

## Verify before expanding

1. Products 3 SKUs `DB-3-0`, `DB-3-1`, `DB-3-2` exist, are active, on the Online Store channel, and
   titled Whole, Sandwich slice, Toast slice.
2. Add each variant, change quantity, change variant, remove, reload, and confirm the totals
   against Shopify admin prices.
3. Checkout opens with the same lines and prices. Do not submit payment without approval.
4. Cart attributes and note appear on the checkout's order (use a test order only with approval).

## Verified on the development store (2026-12-20)

Unpublished theme `daily-bread-shopify-dev` on `daily-bread-zi6dpgnd.myshopify.com`, previewed through
`shopify theme dev` (admin sign-in, so no storefront password was typed into the page). The live
theme was not touched.

- Products start as **draft with zero sales channels**, which hides them from Liquid and the
  storefront. Each product must be Active and on the Online Store channel before it can be listed.
- Rēwena (`DB-3-0/1/2`, Whole, Sandwich slice, Toast slice, NZD 13.00) mapped by SKU and sold:
  add of each variant, quantity change, variant change (Toast slice to Whole, merged), removal,
  reload persistence. Page totals matched `/cart.js` throughout.
- Pickup location, requested date and the note reached the cart (`attributes` and `note`). The
  empty delivery postcode was dropped, so sending `""` clears an attribute.
- Not verified live: stock-limit behaviour (inventory is untracked), a sold-out variant, and any order.
- 2026-12-27: hosted checkout opened with the same lines and prices as the cart. It ignores the date
  chosen in the cart, and ignored the bakery until `setCheckoutDelivery` was added
  (tested the same day on theme #191114149997 with all ten bakeries). See `PICKUP-SETUP.md`.

## Simplified checkout (feat/shopify-simplification)

In the theme the cart keeps the pickup, delivery, postcode and date controls and their rules
(noon cutoff, three-day lead time, holidays). The review popup, demo wording, fee estimates and the
product-page pickup picker are gone. One **Checkout** button runs the same checks, re-reads the
cart, saves the choices and notes on the cart and opens Shopify checkout. Demo-only HTML is wrapped
in `<!-- demo-only:NAME -->` markers in `templates/`; `build-theme.py` replaces each block with
`shopify/views/NAME.html` or drops it. Only products that are not seasonal preorders or gift cards
can be listed as live.

Cart attributes do **not** choose pickup or shipping in Shopify checkout. Pickup depends on Shopify
location, inventory and market settings: see `PICKUP-SETUP.md`.

Instead, Checkout sends the choice through the Storefront API (`cartBuyerIdentityUpdate`, no token
needed). It is a starting point only:

- The Shopify location must be named exactly `Daily Bread - <bakery>`. If it isn't, that bakery is
  not preselected, and the cart asks the customer to choose it at checkout.
- The customer can still change it at checkout.
- Shopify ignores changes once checkout has been opened. The cart then warns the customer once.
- If the request fails or takes 3 seconds, checkout opens anyway. The exception is a bakery already
  known to have no matching location, which is still warned about once.

### Fulfilment request on the order

Checkout saves the choice twice for staff: as cart attributes (`Fulfilment`, `Pickup location`,
`Requested date`, `Delivery postcode`) and as a marked block under the customer's note
(`composeNote` in `dist/checkout/shopify.js`). Neither is shown in Shopify checkout or makes Shopify
enforce a date. Showing the date to the customer after checkout needs the
order confirmation email edited in Admin (`{{ attributes }}` / `{{ note }}`) or a checkout app.
