# Daily Bread Shopify theme

A hand-written Online Store 2.0 theme. Edit these files directly.

The static site (`dist/`, `templates/`) is separate and unchanged. `shopify/build-theme.py` is the
older generated theme and will be removed once this one covers everything.

## Preview

```sh
shopify theme dev --path theme --store daily-bread-zi6dpgnd.myshopify.com
```

This uses a temporary development theme. It does not change your live or preview themes.

```sh
shopify theme check --path theme
```

## Where to edit things (theme editor)

| What | Where |
| --- | --- |
| Announcement bar text and holiday link | Header > Announcement bar |
| Free-delivery amounts shown in the bar | Theme settings > Delivery |
| Contact emails, social and policy links | Theme settings |
| Logo and main menu | Header > Header |
| Footer text, Explore links, bakery list | Footer > Footer |

The footer bakery list does not apply holiday closures. It shows usual hours only, as before.

## Product pages

Name, price, options, photos and description come from the product in Shopify admin. Extra
product fields (Settings > Custom data > Products), all optional:

| Namespace and key | Type | Shows |
| --- | --- | --- |
| `custom.ingredients` | Multi-line text | Ingredients line under the description |
| `custom.notes` | Multi-line text | Notes such as "Vegan" |
| `custom.available_until` | Date | Last day on sale (store time zone should be Auckland) |

The award badge is set in the theme editor on a product page (Product section).

Previous and next links appear only when the product is opened from a collection. The theme does
not yet enforce pickup or delivery dates; that arrives with the cart page. Do not publish before then.
