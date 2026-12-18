# Shopify theme

The static storefront in `dist/` becomes a Shopify theme with `python3 shopify/build-theme.py`
(output `shopify/build/`, ignored by git, never hand-edited). Liquid that must survive a rebuild
lives here in `shopify/`. The theme build needs `esbuild`: pass `--esbuild <path>` if it is not at
`../buildtools/node_modules/.bin/esbuild`.

## How it works

- `snippets/db-shopify-data.liquid` publishes Shopify's products, variants, prices and
  availability as `window.dbShopify`. Without it the site stays the static demo.
- `dist/shop/shopify.js` maps each Shopify variant to the catalogue by **SKU `DB-<productId>-<slot>`**
  and requires the Shopify variant title to equal the catalogue label. Anything else is
  unavailable. This is the stable mapping, so no Shopify IDs are copied into the repository and
  `integration/shopify-variant-map.json` stays unused.
- Shopify's price and availability overwrite the catalogue's. The cart is the Shopify cart (Ajax
  Cart API), stored by Shopify, so it persists across reloads and tabs.
- Only products listed in the theme setting **Live product IDs** (currently `3`, Rēwena) can be
  ordered. Widen it only after the previous product is verified on a development theme.
- Checkout handoff re-reads the cart, writes `Fulfilment`, `Pickup location`, `Requested date`,
  `Delivery postcode` as cart attributes and the order notes as the cart note, then opens
  `/checkout`.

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
