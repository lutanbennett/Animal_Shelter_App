# The review hub, built: only what differs from the design

**2026-12-20, `#rvhub` t2.** The design is `2026-12-20-review-hub-shape.md`; this lists only where the build departs from it. No real person, supplier or amount appears here.

- **Migration 0585** is the design's SQL as written. The card is given to every existing non-Admin role by `role_cards` (the `role_cards_recompute` trigger writes the grants), selected by `roles.kind <> 'fixed' and not roles.is_admin`, never by a role name. A temp table remembers whether `review_hub` had a grant before the run, so a re-run gives it to nobody again and a role it was removed from stays without it. Lutan, 2026-12-20: *"Yes"* to every existing role.
- **The page guards with `requirePermission("hub.waiting")`**, not `requireRoute("/review")`: `check-permission-catalogue.mjs` (E) wants the route's activity written in the page. The route entry exists for the menu.
- **Photo parts and the website part all link to `/photos/approve`.** That page's tabs are not addressable by a query string, so the link opens the page, and the tab holds the same number. The website part needs both `website.approve` and `photos.approve`, because the page asks the second to open at all.
- **`bills.review` and `bills.slips` link to `/bills`; `bills.no_supplier` to `/bills/list`; `files.held` to `/admin` for Admin only; `uploads.staged` has no list yet, so no link and no padlock.**
- **No badge on the home tile**, as designed. The home gets a lead tile for any login holding `hub.waiting`.
- **Declarations:** `scripts/lib/tenancy-catalogue.mjs` (both functions left on `postgres` on purpose) and one `database.declared` entry in `docs/hard-coded-security-registry.json` for `private.waiting_counts_for` (counts only, callable by no login).
- **The Thai is a first draft for a person to read**, as the design says; in particular `บัตรสิทธิ์` for "cards".
- **The safeguard test** (`src/lib/review/review-hub.test.mjs`) asserts `rpc("waiting_counts")` appears in the hub page and no other source file, that the tiles list exactly the counted keys, and that those equal the keys in the migration.
- **CLAUDE.md** now names the hub as the one exception under "A button is shown only if the login's cards let it do that action".
- Left alone: `check-home-cards.mjs` still fails on `propose_website` (`#chkst` t2), and `#rvhub` t3 (screens for the queues with none).
