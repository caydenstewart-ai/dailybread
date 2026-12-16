# Daily Bread monthly commerce report

| Report detail | Entry |
| --- | --- |
| Reporting month | [Month and year] |
| Scope | Retail storefront and eligible NZD online orders, Pacific/Auckland calendar month |
| Comparisons | Prior month [dates], same month last year [dates, if comparable] |
| Prepared by / review date | [Name] / [Date] |
| Data coverage | [Preview, approved analytics coverage, Shopify reconciliation status, known gaps] |
| Trading context | [Holiday hours, delivery changes, product launches, stockouts or campaigns] |

Use **F** for measures whose storefront events can be verified now in local debug. Actual volumes require an authorised production destination. Use **P** for proposed measures that need approved session measurement, additional events or other validation. Use **S** for measures requiring Shopify integration or a reconciled Shopify export. Enter **Unavailable** when the source is missing, the denominator is zero, or data is incomparable. Use a numeric zero only when an enabled source had verified coverage.

## Monthly scorecard

| Measure | Definition | Status | This month | Prior month | Change |
| --- | --- | --- | --- | --- | --- |
| Storefront page views | Count of `page_view`; break down by safe route and flag traffic changes | F | — | — | — |
| Sessions and acquisition | Sessions by approved channel/source, device group and landing page | P | — | — | — |
| Product detail views | Count of `view_item` by product; rank the top five with view counts | F | — | — | — |
| Product searches | Count of `search` by search surface and approved catalogue term | F | — | — | — |
| No-results rate | `search_no_results` count ÷ `search` count; display counts and the unclassified share | F | — | — | — |
| Add and remove activity | `add_to_cart` and `remove_from_cart` item units and events; show first adds, quantity changes and variant swaps separately | F | — | — | — |
| Cart views | `view_cart` counts by populated or empty state | F | — | — | — |
| Demo review opens | `begin_checkout` with `checkout_stage = demo_review`; for preview QA | F | — | — | — |
| Product-to-cart conversion | Product-view sessions with a later add for the same product ÷ sessions viewing that product; exclude swaps | P | — | — | — |
| Cart-to-checkout progression | Cart-activity sessions with a later live checkout start ÷ sessions with a qualified populated cart or first add | P + S | — | — | — |
| Cart-to-checkout drop-off | 1 − cart-to-checkout progression, using the same cohort and window | P + S | — | — | — |
| Cart abandonment | Qualified cart sessions without a linked paid purchase within seven days ÷ qualified cart sessions; proposed starting window | P + S | — | — | — |
| Checkout abandonment | Live checkout-start sessions without a linked paid purchase within seven days ÷ live checkout-start sessions | P + S | — | — | — |
| Paid orders | Distinct eligible paid online Shopify orders for the month | S | — | — | — |
| Storefront purchase conversion | Storefront sessions with a linked paid order ÷ eligible measured storefront sessions | P + S | — | — | — |
| Net merchandise sales and AOV | Shopify merchandise sales less discounts and refunds, excluding taxes and shipping; AOV uses that value ÷ eligible paid orders | S | — | — | — |
| Fulfilment intent | Selections by pickup, local delivery and nationwide shipping; show bakery choices by source | F | — | — | — |
| Actual fulfilment mix | Paid orders by confirmed Shopify fulfilment method and pickup bakery | S | — | — | — |
| Delivery friction | Failure counts by reason and surface; a failure rate requires a future all-checks denominator including successes | F for counts / P for rate | — | — | — |
| Catering and store interest | Catering page, provider and enquiry clicks, café menu opens and directions clicks by bakery | F | — | — | — |

Show raw counts beside rates and month-over-month changes in percentage points for rates. Label short or incomplete periods. Keep consented session denominators and matched orders in the same measured cohort. Report Shopify ledger totals for their full eligible channel scope separately. Allow the proposed seven-day window to mature before publishing cohort abandonment. Record the final cohort rule, capture window, attribution model and exclusions in the first live report.

## Product and customer journeys

| Journey or question | Evidence to review | Observation / supporting count |
| --- | --- | --- |
| Which landing routes and acquisition sources bring qualified visitors? | Entry pages and approved acquisition dimensions, followed by product views and adds in session order (P) | [Fill in] |
| Which products attract views, add intent and fulfilled demand? | Products with high views and few adds (F/P), confirmed sales by mapped variant (S) | [Fill in] |
| Where does retail search lose intent? | Approved catalogue terms, no-results proportion and unclassified share (F). Test representative search behaviour manually. | [Fill in] |
| Where does the cart journey stall? | Cart, fulfilment selection, eligibility failures and live checkout (F/P/S), then linked paid orders where available (S) | [Fill in] |
| How do visitors use catering and physical stores? | Menu, directions, bakery-selection and catering destination activity (F). The catering provider and in-person sales require separate evidence. | [Fill in] |

## Decisions for next month

Choose up to three actions supported by the month's evidence. Examples include improving product search synonyms, surfacing local delivery limits earlier, or making the relevant café menu easier to reach. A recommendation should identify the audience or route affected, the expected outcome and the measure that will verify it.

| Evidence and business impact | Recommended change | Success measure and baseline | Owner / due date | Next review |
| --- | --- | --- | --- | --- |
| [Finding and count or rate] | [Action] | [Metric, baseline and target] | [Owner / date] | [Date] |
| [Finding and count or rate] | [Action] | [Metric, baseline and target] | [Owner / date] | [Date] |
| [Finding and count or rate] | [Action] | [Metric, baseline and target] | [Owner / date] | [Date] |

**Coverage notes** [List outages, consent changes, sample exclusions, reconciliation differences, attribution changes and metrics awaiting activation. Record the source and extraction date for each reported dataset.]
