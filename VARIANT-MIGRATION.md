# Plan: stable product and variant identifiers

Status: **steps 1 and 2 are implemented, with part of step 3; steps 4–5 are plan only.** Steps 1–4 need no Shopify access. Step 5 waits for an approved test store.

## Current state

The catalogue has 47 products, 23 with options, for 92 sellable slots.

| Concern | Today | Where |
| --- | --- | --- |
| Product identity | Explicit numeric `id`. Already stable | `dist/data/catalogue.js`, URLs `#p-<id>` |
| Variant identity | Position in the `options` array | `dist/data/catalogue.js`, `variantFor()` in `dist/cart/cart-model.js` |
| Saved cart | `{ "<productId>_<index>": quantity }` under `dailybread-demo-cart-v2`, with fallback read of `dailybread-demo-cart` | `dist/cart/cart-model.js` |
| Variant selection and editing | `<option value="<index>">`, index comparisons | `dist/browse/products.js`, `dist/cart/cart-view.js` |
| Variant photos | `images[index]` when `variantImages` is set | `productPhotos()` in `dist/browse/products.js` |
| Analytics | Validates by index, reports the display label | `dist/helpers/analytics.js` |
| Saved pickup choice | No variant data. **No migration needed** | `dist/cart/pickup.js` |

The risk: inserting, removing or reordering an option silently changes what an existing saved cart contains and which photo is shown.

## Target

Keep product `id` and `#p-<id>` URLs unchanged. Give each variant a permanent, opaque `id`, unique within its product and never reused:

```js
options: [
  { id: "v1", label: "Box of 6", price: 42, image: "photo-7dce7e2a96dd.jpg" },
  { id: "v2", label: "Box of 12", price: 84, image: "photo-7c9b8e146745.jpg" },
]
```

Products without options get one implicit variant, `v1`. IDs must not be derived from labels or prices, since both change. Shopify IDs are a separate mapping and are never the storefront's own key.

## Steps

Each step is a separate PR that passes `pnpm check` and can ship alone.

1. **Lock down current meaning. Done.** `tests/fixtures/variant-slots.json` pins every product ID, name and variant label by slot (92 slots, 47 products). `tests/cart-model.test.mjs` fails if a slot is reordered, relabelled or removed, while appending an option or product is allowed. The same file tests loading both saved-cart formats, malformed data, stale products and the 99 cap. Prices are not pinned because they legitimately change. No production code changed.
2. **Add IDs to the catalogue. Done.** Every option is `{ id, slot, label, price }`. `slot` is the explicit legacy storage number (it replaces the planned `legacySlots` map), so array order is display order only. Products without options have an implicit `{ id: "v1", slot: 0 }` via `variantsOf()`. A withdrawn option is marked `retired: true`: it keeps its ID and slot, is hidden from selection and is dropped from saved carts with a notice. The fixture pins `ids` alongside `slots`; tests reject missing, malformed, duplicate or reassigned IDs and slots. `integration/shopify-variant-map.json` lists every `<productId>:<variantId>` with `null`, outside the public build. Storage stays v2. Screenshots matched the previous build.
3. **Use IDs at runtime. Partly done:** selection, cart editing and analytics resolve variants through `variantBySlot()` and the cart model's `lineKey`/`parseLineKey`, so they follow `slot`, not array position. Remaining: key UI selection by variant `id` rather than `slot`. Move selection, cart editing, photos and analytics validation from index to variant ID. Translate to and from index only at the storage boundary, so storage is still v2 and a rollback is harmless. *About 2 days.*
4. **Introduce cart v3.** Write `dailybread-demo-cart-v3` as `[{ product, variant, quantity }]`. If v3 is absent, read v2, then legacy, translating through `legacySlots`. Leave v2 in place for at least one season so a rolled-back deployment still finds a cart. *About 2 days.*
5. **Map to Shopify.** In a separate data file, map `(productId, variantId)` to the Shopify variant GID per environment. Add a check that every purchasable variant maps exactly once and that prices agree. Unmapped variants must fail closed at checkout. *Estimate after test-store access.*

## Migration rules

- The original legacy key has one known reinterpretation: gift card slot 3 is retired and must keep being dropped with the existing notice. Apply that before any slot translation.
- Unknown product, unknown slot, sold-out or unpriced: drop the line, as today. Never guess from a label or price.
- Merge duplicate lines after translation and keep the cap of 99.
- Migration is idempotent and never deletes the source key.
- A retired variant keeps its ID reserved permanently.
- Until step 4 has shipped, **do not reorder, insert before or remove any existing option.**

## Rollback

Steps 1–3 revert cleanly. After step 4, reverting returns customers to their last v2 cart, so changes made while v3 was live would be lost. Accept that explicitly before shipping step 4, or dual-write v2 during the first release.

## Decisions needed from Daily Bread before step 5

- Which storefront options are real Shopify variants and which are preparation choices (for example Whole, Sandwich slice and Toast slice, which may share one stock pool and could be line-item properties).
- How gift card denominations and the Panettone date-limited preorder exist in their store.
- Whether products that exist only in this catalogue (Stollen, 100% rye) will be created in Shopify or removed from checkout.
- Existing SKUs, if staff or Fresho rely on them.
