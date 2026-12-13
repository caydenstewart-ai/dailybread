# Bakehouse development instructions

- Treat the approved Bakehouse pages, wording, prices and business rules as the baseline. Make only changes within the current request.
- Use `templates/` for authored HTML and regenerate it with `pnpm build`. Keep generated pages in the same change as their sources. Edit browser modules, styles and assets directly under `dist/`.
- Keep the storefront static. Use the existing ES modules, native HTML and browser APIs. Introduce a dependency only when it has a clear reachable use and a test or operational benefit.
- Keep public business settings in the data modules. Set pickup, delivery and catering rules independently. Use Auckland dates and preserve the usual cutoff and confirmed exceptions.
- Preserve explicit product IDs, existing hash routes, numeric variant slots and browser storage compatibility. When retiring a variant, add a migration if reusing its slot would reinterpret a saved cart. Keep storage data untrusted.
- Keep event handlers in JavaScript. Put visitor-provided text in text nodes or escape it in markup. Treat any edited rich-text snippets in business files as repository-owned HTML. Keep secrets and any future business integrations out of the public build.
- Preserve CSS cascade order when extracting styles. Compare full-page screenshots from matching viewports and a representative flow whenever layout may change. Record any intentional differences.
- Run `pnpm format`, `pnpm build` and `pnpm check`. Run `pnpm audit:deps` when changing dependencies. Report failing or skipped checks accurately. Keep review output and screenshots outside the deployed directory.
- Treat publishing, checkout setup, changing site access, and live service calls as separate actions that require user authorization. Keep a rollback point before broad refactors.
