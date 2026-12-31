# 2026-12-31 — The share explorer views card opens the explorer (#xpshr t1)

- `/management/explorer` now lists `reports.explorer_share` in its `anyOf`. Before, a login holding only `share_explorer_views`
  was refused the page its card says it opens (seen in a driven browser before the change).
- **The route change alone was not enough.** With no subject card the page drew only "None of your cards lets you read a subject
  here", so the card still did nothing. That state now also draws the saved views list for a holder of `reports.explorer_share`.
  It adds no access: 0675 already lets that card read shared views and 0622 lets it rename and delete them.
- **Controls such a login sees** (driven on dev, `dev-signin --cards share_explorer_views`):

| Control | Activity its action or page asks |
|---|---|
| View name link | none to list it; opening asks the subject's own card and says which is missing |
| Rename, Delete (shared views) | `reports.explorer_share` (`canShare`; 0622 policies) |
| Save form | not drawn: there is no chart to save |

- No chart, total or record drawer: each asks its subject's card, unchanged.
- **Found, not changed:** the view name is still a link for this login although opening it only says which card is needed.
- `check-menu-coverage.mjs --card=share_explorer_views`: 0 pages openable before, 2 after. `/management/explorer` is reached by a
  tile on the home; `/management` needs two cards, as for many others.
