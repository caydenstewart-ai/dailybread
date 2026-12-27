# Setting up pickup in Shopify

Click-by-click steps for Cayden. Written 2026-12-27 from Shopify's help pages and a look at the dev
store's checkout, then checked again against Shopify's help pages the same day. Nobody has walked through them in the admin yet, so a label may differ slightly.

## What happens today

- Checkout offers all ten pickup shops for Rēwena, all free and "Usually ready in 2-4 days".
- **Federal St** reopens on 11 January 2027 and is weekdays only. Our cart follows that, but Shopify
  checkout doesn't, so a customer can still switch to it there.
- On the unpublished theme "Daily Bread bakery checkout 2026-12-27", checkout opens on the bakery chosen in
  our cart. The live theme doesn't do this yet. The chosen date is saved for staff, but not shown at
  checkout.

## Where staff find the pickup details

On the order page in Shopify admin, look at the right-hand column:

- **Additional details** shows the pickup location and the **Requested date**. Go by this date.
- **Notes** shows the customer's note.

Ignore the time beside the items, such as "Wednesday at 8:50 pm". Shopify works that out from the "2-4
days" setting. It is not the date the customer chose.

## Words you'll meet

- **Location:** a shop or warehouse Shopify knows about. Each pickup bakery needs to be one.
- **Shipping zone:** the list of countries a location can send orders to. Pickup needs one too, even
  though nothing is posted.

## Step 1: Fix the store settings and New Lynn

First, the store's clock. The first test order showed a time 18 hours behind Auckland.

1. Click **Settings** (bottom left), then **General**. Find **Store defaults**.
2. Set **Time zone** to **Auckland**. Set the **Unit system** to **Metric** and the **Default weight
   unit** to **kg**. Click **Save**.

Then New Lynn:

1. In Shopify admin, click **Settings** (bottom left), then **Locations**.
2. Click **Daily Bread - New Lynn**.
3. The address should say **34D Portage Road**. Done: checkout showed 34D on 2026-12-27.
4. Go back to **Locations** and count the active ones. Basic, Grow and Advanced plans allow **10**,
   exactly the number of bakeries. If there is a spare one, such as "Shop location", rename it to a
   bakery rather than adding an eleventh.

## Step 2: Add a bakery

Do one bakery all the way through step 5 before starting the next. All ten are done on the dev store.

1. **Settings > Locations > Add location**.
2. Next to **Name**, click the edit (pencil) icon, type the name from the table, click **Done**. Copy it
   exactly: our site uses the name to open checkout on the right bakery.
3. Next to **Address**, click the edit icon, enter the address, click **Save**.
4. Leave **Use inventory at this location to fulfill online orders** on. Pickup needs it.
5. Click **Save**.

| Name | Address on our website |
| --- | --- |
| Daily Bread - Point Chevalier | 1210 Great North Road, Point Chev, Auckland 1022 |
| Daily Bread - Ponsonby | 108 Ponsonby Road, Grey Lynn, Auckland 1011 |
| Daily Bread - Belmont | 43 Eversleigh Road, Auckland 0622 |
| Daily Bread - Britomart | 13 Galway Street, Auckland 1010 |
| Daily Bread - New Lynn | 34D Portage Road, New Lynn, Auckland 0600 |
| Daily Bread - Federal St | 33 Federal St, CBD, Auckland 1010 |
| Daily Bread - Newmarket | 8/10 Morrow St, Newmarket, Auckland 1023 |
| Daily Bread - Botany | 280 Botany Road, Golflands, Auckland 2013 |
| Daily Bread - Stonefields | 86 Lunn Ave, Mount Wellington, Auckland 1072 |
| Daily Bread - Takapuna | 11 Porana Road, Wairau Valley, Auckland 0627 |

## Step 3: Make Rēwena available there

New locations start with nothing in stock. This matters even though we don't count stock.

1. **Products > Rēwena sourdough**.
2. Find **Inventory**, click **Edit locations**, tick the new bakery, click **Done**, then **Save**.
3. Check all three options (Whole, Sandwich slice, Toast slice) are stocked there. If you can't see
   **Edit locations**, send me a screenshot.

## Step 4: Shipping profile (skip unless pickup doesn't appear)

Ponsonby appeared at checkout without this step, although Shopify's help pages say it can be needed. Do
step 5 first. Only come back here if checkout doesn't offer the bakery.

1. **Settings > Shipping and delivery**. Under **Shipping profiles**, click the one that contains Rēwena.
2. Under **Fulfillment locations**, click **Add location**, select the bakery, click **Add**. This lets it
   share New Lynn's shipping zone.
3. Check the zone includes **New Zealand**, then click **Save** if Shopify shows it.

If you see **Shipping options** arranged by market instead of **Shipping profiles**, stop and send me a
screenshot. That is Shopify's newer layout and these steps may not fit. If Shopify offers to upgrade you to
it, leave it for now.

## Step 5: Turn pickup on

1. **Settings > Shipping and delivery**. Under **Additional delivery methods**, click **Pickup in store**.
2. Click the bakery.
3. Turn on **Let customers pick up orders directly at this location**.
4. Under **Expected pickup date**, choose **2-4 days**, the same as New Lynn. It is the closest choice to
   our three-day rule.
5. Under **Ready for pickup notification**, write what customers should do. This goes in the email
   sent when staff mark the order ready. Suggested: "Bring your order number to the counter."
6. Skip **Store transfers**. Click **Save**.

Then tell me, and I'll check that the bakery appears at checkout.

## What Shopify can't do by itself

I found no built-in way to offer a pickup date, close orders at noon, require three days' notice, or
limit Federal St to weekdays. Our cart checks all of these, but Shopify checkout does not.

| Option | What it does | Catch |
| --- | --- | --- |
| Staff check the order | Free. Bakery and date are saved with the order | Relies on people. The two bakeries can disagree |
| Cart passes the bakery to checkout (built, not live) | Checkout starts on the chosen bakery | The customer can still change it, and it sticks once checkout is opened |
| Pickup date app | Enforces dates and cutoffs | Monthly cost, and may duplicate our date picker |
| Custom checkout rule (a "Function") | Blocks orders that break our rules | A custom one needs the Shopify Plus plan. An App Store app that does it works on any plan |

**Suggested:** decide between an app and a custom rule in Phase 3.

## Sources

- [Pickup in store](https://help.shopify.com/en/manual/fulfillment/setup/delivery-methods/pickup-in-store)
- [Locations and plan limits](https://help.shopify.com/en/manual/fulfillment/setup/locations/setup)
- [Locations in shipping profiles](https://help.shopify.com/en/manual/fulfillment/setup/shipping-profiles/managing-fulfillment-locations)
- [Shopify's newer shipping layout](https://help.shopify.com/en/manual/fulfillment/setup/shipping-options/whats-changing-with-shipping)
- [Store settings](https://help.shopify.com/en/manual/intro-to-shopify/initial-setup/setup-business-settings)
- [Inventory at locations](https://help.shopify.com/en/manual/locations/assigning-inventory-to-locations)
- [Cart delivery preferences](https://shopify.dev/docs/api/storefront/latest/objects/CartDeliveryPreference)
- [Functions and plans](https://shopify.dev/docs/api/functions/latest)
