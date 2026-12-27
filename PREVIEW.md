# Daily Bread private preview

The shop uses a snapshot of the public Daily Bread catalogue checked on 12 December 2026. The retail cart uses browser storage and ends at a local demo review. Catering orders are handled by Daily Bread's existing Deliverect service. Use a static host with clean HTML URLs to serve `dist`; the file `dist/holiday-hours.html` is the `/holiday-hours` page.

Update the bakery schedule using the [maintenance guide](MAINTENANCE.md). The local preview and validation commands are in the [README](README.md).

## Before a Shopify test order

Provide access to a Daily Bread-approved test store with test-only checkout already configured. Give the integration Storefront API access to the test sales channel, active variants and pickup locations (`unauthenticated_read_product_pickup_locations`), and give a verifier read access to products, inventory, locations, orders and fulfilment in that test store. Enable test pickup at the named test bakery locations and stock the Rēwena Toast slice variant there. Have staff confirm whether the agreed bakery and date must appear in Shopify order details, Fresho, or both. Confirm who will validate the basket and date before payment once integrated.

The existing Shopify pitch sandbox has an unlisted Rēwena product with a Toast slice variant and one generic location. It cannot verify bakery pickup routing in its current state. No live variant IDs are used for checkout. Stollen and 100% rye are local catalogue records and only enter the demo cart. Panettone classico is a NZ$55 pickup-only preorder in the preview. Its five published collection dates are in `dist/data/catalogue.js`. The cart intersects them with bakery hours and the Auckland order deadline in the schedule. All Good Barista Oat Milk, McClures pickles and Taus croissant mug remain excluded.
