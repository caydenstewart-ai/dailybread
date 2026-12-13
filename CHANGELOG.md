# Bakehouse changelog

## 2026-12-13 · Local maintainability audit

- Split the storefront into ES modules for routes, catalogues, search, menus, cart, delivery, pickup and demo review.
- Added explicit product IDs, preserved variant indices and both existing storage keys, and removed script-order globals and inline event handlers.
- Centralised public contact, gallery, delivery, product, FAQ and bakery schedule data. Split authored HTML into page templates with a small static generator.
- Moved inline declarations to CSS and removed selectors for the retired cart drawer. Preserved the existing page and layout cascade.
- Added local formatting, lint, HTML validation, link and credential checks, browser and responsive regression tests, accessibility scans, visual comparison and dependency auditing.
- Documented setup, handoff and business updates. This release remains local.

Earlier evolution is recorded in [PITCH-CHANGES.md](PITCH-CHANGES.md).
