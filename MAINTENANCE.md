# Bakehouse maintenance

## Routine tasks

| Task | Edit | Then |
| --- | --- | --- |
| Opening hours, holiday or seasonal closure | `dist/bakery-schedule.js` (see below) | `pnpm test:unit`, `pnpm build`, `pnpm check` |
| Delivery fees, minimum, postcodes, closure days | `dist/data/business.js` | Update the dated test fixtures if the season changed, then `pnpm check` |
| Product name, price, photo or description | `dist/catalogue.js` | Never reorder or remove variants (see below). `pnpm check` |
| Page wording | `templates/`, then `pnpm build` | Commit templates and generated HTML together |
| Fonts and colours | `dist/*.woff2` and the brand look section at the end of `dist/bakery.css` | Black, white and grey only. New fonts must be self-hosted and cover ā, ē, ī, ō, ū |
| Photography | Add the file to `dist/`, reference it in the catalogue or gallery settings | Keep alt text accurate. Compare screenshots (see README) |
| Preview deployment | Push a branch. Cloudflare builds a preview behind Access | Run the smoke checks in [ROLLBACK.md](ROLLBACK.md) |
| Roll back a faulty release | Cloudflare Pages rollback | [ROLLBACK.md](ROLLBACK.md). Needs authorisation |
| Run the regression tests | `pnpm check` (CI runs the same command) | Set `BAKEHOUSE_CHROMIUM` if Playwright's browser is missing |

Price, stock and availability changes will move to Shopify once it is integrated. Opening hours, copy and photography stay here. See [PRODUCTION-READINESS.md](PRODUCTION-READINESS.md). Until then this repository is the only source and every change needs a developer.

## Contacts, links and images

Edit public emails, social URLs, ordering and booking links in `dist/data/business.js`. The homepage and other static templates use those values at build time. FAQ answers and storefront links use the same values directly. Contact and ordering links are only public destinations.

Use the gallery settings there for the hero, founder and catering photos, the seasonal image list, the bread strip and featured catalogue items. Copy new assets into `dist/` and keep the existing descriptive alt text accurate in the templates. Product photos are listed on the relevant catalogue record.

## Opening hours and pickup

Edit `dist/bakery-schedule.js` for addresses, kitchen notes, regular hours, holiday notices and special pickup deadlines. Keep date keys in `YYYY-MM-DD` format and times in 24-hour Auckland time.

1. Record the season and its official source. Keep each location key stable because it appears in saved pickup choices.
2. Use `hours` for regular opening and closing, `weekendHours` for a different weekend, and `weekdaysOnly` for a bakery that closes on weekends.
3. In `exceptions`, use `dates` for individual days or `from` and `through` for an inclusive period. List the applicable bakeries. A given bakery and date may appear in only one row.
4. Set walk-in and pickup independently. For a closure use `walkIn: "closed", pickup: "unavailable"`. For known special opening hours set `walkIn: "open", hours: ["09:00", "13:00"]`. Add `pickup: "available"` only once pickup is confirmed. Use `pickup: "unconfirmed"` while awaiting confirmation. For confirmed regular hours use `walkIn: "regular"`.
5. A published earlier deadline belongs in `retailPickup.deadlines`. For example, `"2026-12-24": "2026-12-21T12:00"` applies to 24 December collect orders. This does not override an unconfirmed location.
6. Run `pnpm test:unit`, regenerate HTML, and check the holiday page, Locations and the cart picker. The dated test fixture is set to December 2026. Update the relevant fixtures when changing the season.

Local delivery prices, minimum, postcodes, nationwide shipping rates and dispatch availability are specified independently in `dist/data/business.js`. `delivery.closedMonthDays` is the only list of delivery and dispatch closure days: it filters both date pickers every year and produces the closure notice on the Delivery page. At the start of a season, update `holidaySeasonStart` and the dated values in `holidayDelivery`. Bakery pickup closures remain separate, in `dist/bakery-schedule.js`. Check the explanatory delivery copy in `templates/views/delivery.html` when changing business policy. Reference prices in catering text are independent. `dist/data/public-holidays.js` contains the finite Auckland public holiday table used for Federal St. Verify new years against an official source before extending it.

## Products, menus and enquiries

- Change product names, prices, descriptions, photos, categories and variants in `dist/catalogue.js`. Keep the record's explicit numeric ID and the historical meaning of variant indices. Add products with a new ID. Record discontinued options without assigning an old index to a different product or denomination without a cart migration.
- A seasonal pickup-only product lists confirmed product-level dates in `pickupDates`. The picker intersects those dates with the location schedule and the Auckland cutoff. Removing the item removes its restrictions from the cart.
- A seasonal product's `availableUntil` is its last day on sale, as an Auckland date. The next day it leaves the shop, search and saved carts, its page says it has finished, and the home page tart feature is hidden. The Christmas products share `christmasLastDay` at the top of `dist/catalogue.js`; update it each season.
- Edit café menu entries in `dist/data/menus.js`, the catering menu snapshot and its enquiry controls in `templates/views/catering.html`, and FAQ answers in `dist/data/faq.js`. The catering paragraphs with deliberate line breaks have a formatting guard because those breaks are visible.
- Treat rich text in product descriptions, FAQ answers and location notes as authored HTML. Keep fragments minimal and never populate them with visitor input, remote data or secrets. The current checkout does not transmit pickup selections or order notes.

Follow the [README](README.md) for checks and deployment handoff.
