# New Lynn Shopify pickup pilot

## Current evidence

The connected My Store 2 is a NZD trial merchant store. Read-only inspection found the unlisted Rēwena product with a tracked $13 Toast slice variant and two available units at its only active location, Shop location. There was no New Lynn location in that store. Test payments and staff access were not verified. The preview still uses its local demo cart and review.

## Test-store setup

1. Identify an authorised, isolated Shopify development store with test checkout and a verifier who can see orders and fulfilment. Restrict notifications and connected services to sandbox recipients. Use a synthetic customer.
2. Configure an active pickup location named New Lynn that fulfils online orders. Map the exact product variant ID and location ID. Publish the $13 NZD Toast slice variant to the test channel and stock it at New Lynn. Confirm transfer lead times and the pickup date rules with the operator.
3. Provision least-privilege test access for reading product and inventory, locations, orders and assigned fulfilment. Enable Storefront inventory and pickup location scopes. Put Admin and Storefront credentials in the operator's approved secret store. Keep tokens out of the repository and Cloudflare Pages assets.
4. Supply the local checker with `SHOPIFY_PILOT_STORE`, `SHOPIFY_PILOT_VARIANT_ID`, `SHOPIFY_PILOT_LOCATION_ID`, `SHOPIFY_PILOT_DATE`, `SHOPIFY_PILOT_ADMIN_TOKEN` and `SHOPIFY_PILOT_STOREFRONT_TOKEN`. Run `node scripts/shopify-pickup-pilot.mjs preflight`. It checks development-store identity, NZD pricing, variant availability, New Lynn stock and the Auckland date. Complete unverified Shopify settings in the authorised sandbox.

## Run one controlled order

1. Wire a private test storefront to the mapped variant and create a Shopify Storefront cart with one Toast slice loaf. Set intended pickup bakery and ISO collection date as order attributes. Confirm New Lynn in the checkout pickup group. The selected Shopify pickup must agree with the site's chosen date and bakery.
2. Enforce the approved date and availability rules at checkout. Resolve the target plan's server-side validation mechanism first. Reject stale dates, wrong location, unsuitable delivery addresses and conflicting products. Use date attributes so staff can see the collection information, and configure compatible validation separately to enforce these selections.
3. Open the returned `checkoutUrl` in the sandbox and verify the price, quantity, pickup date and zero shipping fee. With the test gateway and explicit test-store authorisation verified, submit one simulated payment. Check that the recorded order is marked test.
4. Provide `SHOPIFY_PILOT_ORDER_ID` and run `node scripts/shopify-pickup-pilot.mjs verify-order`. In the staff view, confirm New Lynn assignment, date visibility, variant, quantity, the pickup queue and any notes required by the bakery. Record the test order ID and compare inventory before and after. Cancel and restock in the sandbox as agreed with its operator.
5. Expand to delivery and other products only after the owner accepts the pickup workflow. Map configured Shopify rates to the approved postcode rules and check the checkout total against the storefront estimate.

No test checkout or real order was submitted in this development pass. The local checker uses GraphQL queries only and has been checked locally. It still needs a successful sandbox preflight against the live API schema.

- [Shopify test orders](https://help.shopify.com/en/manual/checkout-settings/test-orders)
- [Storefront cart and checkout URL](https://shopify.dev/docs/storefronts/headless/building-with-the-storefront-api/cart/manage)
- [Shopify pickup stock availability](https://shopify.dev/docs/api/storefront/latest/objects/StoreAvailability)
- [Checkout validation](https://shopify.dev/docs/apps/build/checkout/cart-checkout-validation)
