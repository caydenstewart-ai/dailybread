# Daily Bread deployment and rollback

## Release record

| Setting | Verified value |
| --- | --- |
| Hosting | Cloudflare Pages with GitHub integration |
| Production branch in Pages | `main` |
| Build command | `pnpm build && test -s dist/index.html` |
| Published directory | `dist` |
| Last known working hosted revision | `7ff8bf4c8914907ff571eccaa9733f9fb5e8cc46` |
| Cloudflare deployment corresponding to that revision | `8d41bb42-3d9e-4a02-b6e3-919ee272f484` |
| Repository toolchain | pnpm 11.25.0 and Node.js in the version range in `package.json` |
| Local rehearsal toolchain | pnpm 11.25.0 and Node.js 24.22.3 |

Check the dashboard and record the active commit, deployment ID, build settings and Access coverage immediately before a release. Cloudflare uses the term “production” for the deployment from `main`, including while the site is still private. Changes to hosting, DNS and Shopify require separate authorisation.

## Before releasing

1. Capture the full revision of the approved candidate and a known-good deployment ID. Confirm the rollback target is still listed and eligible. Keep both commits available locally.
2. In a clean checkout, use the repository’s Node range and pinned pnpm version. Run `pnpm install --frozen-lockfile`, `pnpm build` and `pnpm check`. Package only the contents of `dist` for hosting. Keep secrets, test evidence and Shopify credentials outside that directory.
3. Run the smoke checks below against the approved candidate in an authorised private environment. Use a clean session and one with an existing saved cart. Record open failures and agree on release criteria.
4. After authorised promotion, use Cloudflare’s build log to confirm the deployed revision and build output. Repeat the smoke checks and record the time and deployment ID.

## Post-deployment smoke checks

- In a signed-out browser, check that the project hostname and any deployment hostname require Cloudflare Access. Then check that an authorised session can view the home page.
- Open `/holiday-hours` directly. Verify that Home, Shop, Product, Cart, Menus, Locations and Delivery work. Check that product and bakery photography loads and that there are no storefront console errors.
- Search for Rēwena, add Toast slice plus another variant, choose New Lynn and save a valid collection date. Verify the cart after refresh and check that browsing a product’s pickup dates preserves the cart selection.
- Test delivery eligibility for `0600` and an unsupported postcode. Switch back to pickup and check that the shown date remains valid. Confirm that pickup-only items explain the restriction and checkout blocks incompatible dates.
- Check the seasonal order deadlines, a New Lynn menu and catering handoff. Confirm the checkout label accurately describes the environment. Use authorised test-only checkout for any Shopify smoke order.
- Repeat the main cart and navigation checks on a phone. Include a session opened before the rollout because browser storage may persist across deployments.

## Recover a known-good release

1. If the new release breaks checkout, access restrictions or a major route, record the affected URL, current deployment ID, error and time. Stop further promotions until the cause is understood.
2. With authorisation, open **Workers & Pages → project → Deployments**. Select the recorded known-good deployment and choose **Rollback to this deployment**. Confirm that the Pages production deployment shows the expected revision. Cloudflare Rollback can target a retained, successful production deployment. For a preview branch, or if the target is no longer retained, redeploy the saved Git revision through the approved release workflow. On a shared branch, prepare a reviewed revert commit so Git history records the change.
3. Run the smoke checks against the restored deployment and check the build revision before reopening promotion. The known-good revision above predates recent pickup fixes. Call that out if it is used.
4. Cloudflare Pages restores site assets. Check Shopify, payment and fulfilment records separately if an incident affected them. Review any Access or DNS incident directly in the relevant console. Browser storage may survive the switch, so include a populated cart in the checks.

[Cloudflare Pages rollback documentation](https://developers.cloudflare.com/pages/configuration/rollbacks/)

## Local rehearsal evidence

On 14 December 2026 NZ time, two isolated directories were extracted from Git. The candidate was the committed preview snapshot `ff68d4d2a1d639fa5b0394a3a65f46b515bddac2`. The fallback was `7ff8bf4c8914907ff571eccaa9733f9fb5e8cc46`. Both builds passed `pnpm build`, `pnpm check:build`, the check of 51 local destinations and five calendar tests each.

One loopback server initially served the candidate. Its content directory was then replaced with the freshly rebuilt fallback. Both versions returned HTTP 200 for `/`, `/holiday-hours`, `/pastry-card-preview`, `/storefront.js`, `/pickup.js` and `/bakery.css`, and HTTP 404 for a missing page. Each of the six successful responses matched its expected SHA-256 checksum. The home page, main JavaScript, pickup module and CSS switched to the fallback checksums at the same origin.

This rehearsal covers rebuilding and serving restored content locally. Cloudflare’s actual rollback action, Access policy and cache behaviour remain to be verified in an authorised hosting environment.
