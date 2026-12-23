# Card gate fixes: `#rsphl`, `#rmtab`, `#stadm` (2026-12-23)

No migration, no new card, no role named. Admin keeps everything through `perms.isAdmin`.

## `#rsphl` — nothing to fix in the link, and no code changed

**Cause established, and it is not what the item said.** A login holding exactly `website_photos` (grants `website.content` read and
`website.gallery`) is drawn a link labelled **Residents**, but that link goes to `/hub/residents`, not `/residents` (measured with a driven
`--cards website_photos` login: `Residents -> /hub/residents`). `/residents` is not offered, because its rule needs `resident.record` and
the card does not carry it. `/hub/residents` opens (it is a grid of the pages the login may open), and its one tile, Medical, leads to
`/management/sterilisation-drives`, whose route rule **and** page guard both ask `website.content` at read, which the card grants. So the
link and the pages agree; the only oddity is that the Director's layout puts the desexing-drives page under Residents → Medical, which
is a page about the public website's content.

**What was not done:** moving that page to another hub. That is layout, not security, and a placement choice is Lutan's. If he wants a
photos-only login to see no Residents link at all, the change is the `hub:` of `/management/sterilisation-drives` in `routes.ts`.

## `#rmtab` — the route admits any tab's card; each tab shows only to its own

`/management/suppliers/remembered-names` now carries `anyOf` (`resident.record` read, `stock.delivery`, `stock.purchasing`) beside its
`suppliers.directory` read, and the page guards with `requireRoute`, so the guard and the entry are one list. Inside the page the Supplier
names tab is drawn and queried only for `suppliers.directory`; Animal names for `resident.record`; Stock names for either stock card. A
tab asked for without its card falls to the first tab the login does hold. Delete and Add controls are unchanged (same activities).
The database select policies are untouched; hiding is the courtesy, not the security.

## `#stadm` — `/admin/setup` is Admin only (Lutan, 2026-12-23)

An `adminOnly` entry in `routes.ts` (as `/admin/security`), `requireAdminUser()` on the page, the Settings landing's link drawn only for
Admin, and the page's pin removed from `check-permission-catalogue.mjs` (the registry now decides it). The import pages under it keep
their own entries and cards.

## Proof (driven headless Chrome, dev, one disposable login per row)

| Login | `/management/suppliers/remembered-names` | `/admin/setup` |
|---|---|---|
| `suppliers` only | opens, Supplier names tab only | |
| `view_residents` only | opens, Animal names tab only (`?tab=stock` falls back to it) | |
| `record_delivery` only | opens, Stock names tab only (`?tab=animals` falls back to it) | |
| `website_photos` only | `/no-access` | |
| Admin | | opens |
| `edit_reference_types` only (a Settings card) | | `/no-access` |

## A visible side effect of `#rmtab`, found by the lint gate

`check-home-screens.mjs` pinned a volunteer's home as Residents and Enclosures and nothing else. Admitting `resident.record` read to
the Remembered names route gives that login a Remembered names tile (Animal names tab, read only; Forget still asks `resident.record` edit).
That is what the task asked for ("let the route admit any of the three tabs' cards"), so the pin was updated, not the route. If Lutan
does not want every resident reader to see that page, the narrowing is a card of its own (needs a migration), not a route change.
