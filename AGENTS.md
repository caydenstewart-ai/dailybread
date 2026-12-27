# AGENTS.md — Daily Bread Shopify theme

Read this file and PLAN.md at the start of every session.

## About the project
Daily Bread is an Auckland bakery & deli (10 stores). This repo is its Shopify theme.

- Dev store: daily-bread-zi6dpgnd.myshopify.com
- Static site: `pnpm build`, then `pnpm serve` (http://127.0.0.1:4173)
- Shopify theme: `python3 shopify/build-theme.py` builds `shopify/build/` (never hand-edit it); preview it on an unpublished theme as described in `shopify/README.md`
- Checks: `pnpm format`, `pnpm build`, `pnpm check`

## About me
I'm fairly new to Shopify theme development. When you change something:
- Explain what you changed and why, in plain language.
- Tell me how to test it.
- If you use a Shopify concept I may not know (sections, blocks, metafields, Liquid filters), explain it in a sentence or two.

## How the project works today
- One codebase, two outputs: the static site in `dist/` (authored HTML in `templates/`), and a Shopify theme generated from it by `shopify/build-theme.py`.
- Every "page" is a section in one document, switched by `#hash` links.
- The catalogue lives in `dist/catalogue.js`. Business rules (delivery, hours, closures) live in `dist/data/` and `dist/bakery-schedule.js`.
- On the static site the cart is a demo (localStorage, "Demo checkout").
- In the Shopify theme the cart is Shopify's real cart. Variants map to the catalogue by SKU `DB-<productId>-<slot>`. Only products in the theme setting **Live product IDs** can be ordered (currently `3`, Rēwena, verified 2026-12-20). See `shopify/README.md`.
- Other docs worth reading when relevant: `MAINTENANCE.md`, `ROLLBACK.md`, `VARIANT-MIGRATION.md`, `PRODUCTION-READINESS.md`.

PLAN.md tracks progress.

## The goal
Keep the design, copy and feel exactly as they are, but make the shop real:
- Every product can be ordered through Shopify's real cart and checkout, rolled out one product at a time.
- Prices and availability come from Shopify.
- Later: real URLs for products and pages so they show up in search, and content I can edit without code.

## Rules
1. **Don't redesign.** Reuse the existing CSS, markup and class names wherever possible. If something has to look different, ask first.
2. **Small steps.** One template or feature at a time. Don't start the next step until the current one works.
3. **Plan before big changes.** For anything touching more than a couple of files, tell me the plan and wait for my OK.
4. **Commit after each working step** with a clear message (e.g. `Product template: real add to cart`).
5. **Update PLAN.md** when a step is done: tick it off and add anything new you discovered.
6. **Don't touch Shopify admin.** Don't change products, prices, collections, theme settings (including Live product IDs) or anything else in the store. If something needs creating there, tell me exactly what and I'll do it.
7. **Protect saved carts.** Never change, reuse or remove a product ID or variant `id`/`slot` in `dist/catalogue.js`; mark withdrawn options `retired: true`. Keep hash routes working.
8. **No new dependencies or apps** without asking.
9. **Ask, don't guess.** If something is unclear, stop and ask.
10. **Git safety.** Work on a `feat/*` or `engineering/*` branch. Never push, merge, deploy, publish a theme or use `--live` without my OK. Never reset, stash or force-push work you didn't start.

## Quality checks before saying a step is done
- `pnpm format`, `pnpm build` and `pnpm check` pass. Report anything failing or skipped honestly.
- For theme changes: rebuild with `build-theme.py` and test on an unpublished theme, desktop and mobile width.
- No console errors.
- Add to cart (where relevant) shows up in `/cart.js` with Shopify's prices.

## End-of-session report
Finish every session with:
- What you did
- How to test it
- What's next in PLAN.md
- Anything I need to do (in Shopify admin or elsewhere)
