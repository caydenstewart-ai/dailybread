# Product checklist for Shopify

For Cayden. Checked against the dev store on 2026-12-27.

## The short version

**You don't need to type in any products.** All 47 are already in the dev store, Active and on the Online
Store. I ran the site's own matching code over them: every SKU, option name and price matches our catalogue,
except the gift card (see the end).

What's left is mostly one job: **stocking products at the other nine bakeries.** Rēwena can be picked up from
all ten. Everything else in stock can only be picked up from New Lynn, so Shopify can't offer it at another bakery.

| Group | Products | Options | What's needed |
| --- | --- | --- | --- |
| Rēwena | 1 | 3 | Done |
| Everyday breads | 15 | 38 | Stock at nine bakeries, then test |
| Pastries and boxes | 18 | 27 | Stock at nine bakeries, then test |
| Drinks, deli and retail | 5 | 8 | Stock at nine bakeries, then test |
| Sold out | 2 | 2 | Nothing until they're back |
| Christmas and gift cards | 6 | 14 | Leave for now. Decisions below |

## Words you'll meet

- **SKU:** Shopify's product code. Ours look like `DB-1-0`: product 1, first option. The site finds products by it.
- **Option (variant):** a choice within a product, such as Whole or Toast slice.
- **Stocked:** Shopify's word for "this bakery can supply this product". It is separate from how many there are.
- **Live product IDs:** a setting in our theme listing which products can be ordered. It says `3` (Rēwena).

## Step 1: Try one product

Start with **Kibbled Rye** so any problem shows up early.

1. In Shopify admin, go to **Products > Inventory**.
2. Search for **Kibbled Rye** and tick its three options.
3. Click **Bulk edit**.
4. You need a **Status** column for each bakery, such as "Daily Bread - Ponsonby – Status". If one is missing,
   click **Columns** and select that bakery.
5. In each bakery's Status column, change **Not stocked** to **Available**.
6. Click **Save**, then tell me. I'll check all ten bakeries offer it.

These labels come from Shopify's help pages. I haven't walked through the screens, so send me a screenshot if
yours look different.

## Step 2: Do the rest of the group

Once Kibbled Rye works, repeat step 1 with the rest of the breads ticked. To fill a column quickly, set the
top cell to **Available**, then drag the small handle in its corner down the column.

Then tell me "the breads are stocked". With your OK, I'll add their IDs to **Live product IDs** on an unpublished
theme and test add, change, remove, reload and totals. Then we do the next group.

Please don't change Live product IDs in the theme editor. It would only change that one theme, and my next
upload would start from `3` again.

## Don't change these

The site checks them, and won't sell an option if one doesn't match:

- **SKU:** exactly as shown below.
- **Option name:** the same words. 100% rye uses **Sandwich** and **Toast**, not "Sandwich slice" and "Toast
  slice". That is correct.
- Where the option says **none**, the product has no choices. Don't add any.

**Prices are yours to change.** The site shows Shopify's price, not the one below.

## Done

| Product | ID | Option name | SKU | Price | Stocked / tested |
| --- | --- | --- | --- | --- | --- |
| **Rēwena sourdough** | 3 | Whole | `DB-3-0` | $13.00 | ☑ / ☑ |
|  |  | Sandwich slice | `DB-3-1` | $13.00 |  |
|  |  | Toast slice | `DB-3-2` | $13.00 |  |

## Everyday breads

| Product | ID | Option name | SKU | Price | Stocked / tested |
| --- | --- | --- | --- | --- | --- |
| **Kibbled Rye** | 1 | Whole | `DB-1-0` | $12.00 | ☐ / ☐ |
|  |  | Sandwich slice | `DB-1-1` | $12.00 |  |
|  |  | Toast slice | `DB-1-2` | $12.00 |  |
| **Caraway Loaf** | 2 | Whole | `DB-2-0` | $13.00 | ☐ / ☐ |
|  |  | Sandwich slice | `DB-2-1` | $13.00 |  |
|  |  | Toast slice | `DB-2-2` | $13.00 |  |
| **White loaf** | 9 | Whole | `DB-9-0` | $8.00 | ☐ / ☐ |
|  |  | Sandwich slice | `DB-9-1` | $8.00 |  |
|  |  | Toast slice | `DB-9-2` | $8.00 |  |
| **Sprouted quinoa** | 14 | Whole | `DB-14-0` | $16.00 | ☐ / ☐ |
|  |  | Sandwich slice | `DB-14-1` | $16.00 |  |
|  |  | Toast slice | `DB-14-2` | $16.00 |  |
| **Ciabatta** | 19 | none | `DB-19-0` | $8.00 | ☐ / ☐ |
| **Pioneer sourdough** | 25 | Whole | `DB-25-0` | $13.00 | ☐ / ☐ |
|  |  | Sandwich slice | `DB-25-1` | $13.00 |  |
|  |  | Toast slice | `DB-25-2` | $13.00 |  |
| **Cheese bun** | 28 | none | `DB-28-0` | $6.00 | ☐ / ☐ |
| **Potato bun** | 30 | Single | `DB-30-0` | $2.00 | ☐ / ☐ |
|  |  | 6 Pack | `DB-30-1` | $12.00 |  |
| **Seeded sourdough** | 34 | Whole | `DB-34-0` | $13.00 | ☐ / ☐ |
|  |  | Sandwich slice | `DB-34-1` | $13.00 |  |
|  |  | Toast slice | `DB-34-2` | $13.00 |  |
| **Baguette** | 35 | none | `DB-35-0` | $6.50 | ☐ / ☐ |
| **Fermented oat sourdough** | 36 | Whole | `DB-36-0` | $13.00 | ☐ / ☐ |
|  |  | Sandwich slice | `DB-36-1` | $13.00 |  |
|  |  | Toast slice | `DB-36-2` | $13.00 |  |
| **Sesame spelt sourdough** | 37 | Whole | `DB-37-0` | $13.00 | ☐ / ☐ |
|  |  | Sandwich slice | `DB-37-1` | $13.00 |  |
|  |  | Toast slice | `DB-37-2` | $13.00 |  |
| **Kūmara sourdough** | 38 | Whole | `DB-38-0` | $13.00 | ☐ / ☐ |
|  |  | Sandwich slice | `DB-38-1` | $13.00 |  |
|  |  | Toast slice | `DB-38-2` | $13.00 |  |
| **Smoked rye sourdough** | 43 | Whole | `DB-43-0` | $13.00 | ☐ / ☐ |
|  |  | Sandwich slice | `DB-43-1` | $13.00 |  |
|  |  | Toast slice | `DB-43-2` | $13.00 |  |
| **100% rye sourdough** | 45 | Whole | `DB-45-0` | $10.00 | ☐ / ☐ |
|  |  | Sandwich | `DB-45-1` | $10.00 |  |
|  |  | Toast | `DB-45-2` | $10.00 |  |

For Live product IDs later: `1, 2, 9, 14, 19, 25, 28, 30, 34, 35, 36, 37, 38, 43, 45`

## Pastries and boxes

| Product | ID | Option name | SKU | Price | Stocked / tested |
| --- | --- | --- | --- | --- | --- |
| **Mixed pastry box** | 0 | Box of 6 | `DB-0-0` | $42.00 | ☐ / ☐ |
|  |  | Box of 12 | `DB-0-1` | $84.00 |  |
| **Croissant box** | 4 | 6 pack | `DB-4-0` | $39.00 | ☐ / ☐ |
|  |  | 12 pack | `DB-4-1` | $78.00 |  |
| **Mixed doughnut box** | 5 | 6 pack mixed | `DB-5-0` | $45.00 | ☐ / ☐ |
|  |  | 12 pack mixed | `DB-5-1` | $88.00 |  |
| **Mixed hazelnut pastry box** | 42 | Box of 6 | `DB-42-0` | $54.00 | ☐ / ☐ |
|  |  | Box of 12 | `DB-42-1` | $108.00 |  |
| **Frozen pastries** | 12 | Mix of eight | `DB-12-0` | $28.00 | ☐ / ☐ |
|  |  | Six croissants | `DB-12-1` | $21.00 |  |
|  |  | Six pain au chocolat | `DB-12-2` | $23.00 |  |
| **Pain aux raisin** | 8 | none | `DB-8-0` | $7.50 | ☐ / ☐ |
| **Hazelnut pain au chocolat** | 11 | none | `DB-11-0` | $9.00 | ☐ / ☐ |
| **Doughnut of the day** | 13 | Strawberry & cream | `DB-13-0` | $8.00 | ☐ / ☐ |
|  |  | Vanilla Custard | `DB-13-1` | $8.00 |  |
| **Orange & almond loaf** | 20 | One slice | `DB-20-0` | $7.00 | ☐ / ☐ |
|  |  | Half loaf | `DB-20-1` | $28.00 |  |
|  |  | Whole loaf | `DB-20-2` | $57.00 |  |
| **Salted toffee & chocolate cookie — 4 pack** | 21 | none | `DB-21-0` | $15.00 | ☐ / ☐ |
| **ANZAC biscuits — 4 pack** | 22 | none | `DB-22-0` | $15.00 | ☐ / ☐ |
| **Ham & cheese croissant** | 24 | none | `DB-24-0` | $9.50 | ☐ / ☐ |
| **Hazelnut croissant** | 26 | none | `DB-26-0` | $9.00 | ☐ / ☐ |
| **Cinnamon & brown butter doughnut** | 27 | none | `DB-27-0` | $6.50 | ☐ / ☐ |
| **Cardamom morning bun** | 29 | none | `DB-29-0` | $7.50 | ☐ / ☐ |
| **Peach danish** | 31 | none | `DB-31-0` | $8.00 | ☐ / ☐ |
| **Pain au chocolat** | 32 | none | `DB-32-0` | $7.50 | ☐ / ☐ |
| **Croissant** | 33 | none | `DB-33-0` | $6.50 | ☐ / ☐ |

For Live product IDs later: `0, 4, 5, 42, 12, 8, 11, 13, 20, 21, 22, 24, 26, 27, 29, 31, 32, 33`

## Drinks, deli and retail

| Product | ID | Option name | SKU | Price | Stocked / tested |
| --- | --- | --- | --- | --- | --- |
| **Almighty sparkling water** | 6 | Peach and ginger | `DB-6-0` | $4.50 | ☐ / ☐ |
|  |  | Passionfruit | `DB-6-1` | $4.50 |  |
| **Oat latte** | 7 | none | `DB-7-0` | $6.50 | ☐ / ☐ |
| **Daily tote** | 10 | none | `DB-10-0` | $10.00 | ☐ / ☐ |
| **Cacao hazelnut muesli** | 23 | none | `DB-23-0` | $19.00 | ☐ / ☐ |
| **Daily Roast Blend — 200 g** | 40 | Whole beans | `DB-40-0` | $14.00 | ☐ / ☐ |
|  |  | Filter ground | `DB-40-1` | $14.00 |  |
|  |  | Espresso ground | `DB-40-2` | $14.00 |  |

For Live product IDs later: `6, 7, 10, 23, 40`

## Sold out

Marked sold out in both our catalogue and Shopify. When one is back, stock it in Shopify and treat it like the rest.

| Product | ID | Option name | SKU | Price | Back in stock |
| --- | --- | --- | --- | --- | --- |
| **ĀREPA** | 18 | none | `DB-18-0` | $7.50 | ☐ |
| **Stacker mug** | 41 | none | `DB-41-0` | $30.00 | ☐ |

## Not yet

**Christmas products.** Their last day on sale was 24 December, so our site has stopped selling them. They're
still Active in Shopify. I suggest setting them to **Draft** until next Christmas. Panettone also has set pickup
dates that Shopify can't enforce, so our code won't sell it through Shopify yet.

| Product | ID | Option name | SKU | Price | Set to Draft |
| --- | --- | --- | --- | --- | --- |
| **Traditional strawberry mince tarts** | 15 | none | `DB-15-0` | $25.99 | ☐ |
| **Pineapple, burnt butter & rum fruit mince tarts – NEW FLAVOUR** | 16 | none | `DB-16-0` | $25.99 | ☐ |
| **Plum & rhubarb fruit mince tarts – NEW FLAVOUR** | 17 | none | `DB-17-0` | $25.99 | ☐ |
| **Stollen (1kg)** | 44 | none | `DB-44-0` | $65.00 | ☐ |
| **Panettone classico** | 46 | none | `DB-46-0` | $55.00 | ☐ |

**Daily Bread Gift Card (ID 39).** Shopify has it with nine values, $10 to $200, but no SKUs, and it calls them
"$10.00" where we say "$10". Leave it as it is: our code blocks gift cards until you decide how they should work.

## Decisions for you

1. **Do you want Shopify to count stock?** Rēwena is counted: each bakery has 30 test loaves of each
   option, and Shopify refused a bigger order. The other breads and pastries I tried aren't counted, so they never run out.
   I suggest not counting, because orders come three days ahead. Rēwena would then need changing to match.
2. **What can be posted nationwide?** Our cart lets customers ship anything, including an oat latte or a
   fresh doughnut. Daily Bread should say which products are pickup or local delivery only.
3. **Should drinks be sold online at all?** The three-day notice applies to them too.

## How this was checked

- Read from the store on 2026-12-27: names, SKUs, option names, prices, availability and pickup bakeries for all 47.
- Matched with `buildMapping` in `dist/checkout/shopify.js`, as if every product were live.
- Counting was tried on Kibbled Rye, Pioneer sourdough, Croissant and Daily Roast Blend only.
- Not tested: ordering anything except Rēwena, and whether changing Status alone is enough for pickup. Step 1 tests that.
- Every product's weight is 0 in Shopify. That only matters if shipping is ever charged by weight.

## Sources

- [Bulk editing inventory](https://help.shopify.com/en/manual/inventory-and-locations/adjusting-inventory/bulk-editing-inventory)
- [Assigning inventory to locations](https://help.shopify.com/en/manual/locations/assigning-inventory-to-locations)
