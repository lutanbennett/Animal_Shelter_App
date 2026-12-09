# The sidebar lists every page a login may open, grouped by subject (#mgnav)

Lutan, 2026-12-09: *"that's why I asked for every tile to have a navigation item… that's the fix"*, after an
Admin could not reach Bills without typing an address.

## What was found (step zero)
Not yet built: `menu: true` was still on 9 registry entries, and the sidebar drew only Home, My tasks,
Residents and links to the Operations, Management and Settings landing pages. `/bills/*` was on none of
them. `src/app/home/page.tsx:41` (`if (perms.isAdmin) redirect("/admin")`) is untouched, as he answered.

## What shipped
- `src/lib/menu/subject-menu.ts`: a hand-written list of seven groups, each a list of registered paths.
  Layout only. Whether an entry draws is `canOpen` on the registry entry, computed on the server
  (`NavPane`) and passed down as `openPaths`; a group with nothing openable draws no heading.
- `NavLinks` draws each group as a collapsible heading under the existing links. The group holding the
  current page opens itself. The hub links stay, so nothing that was reachable moved.
- Headings in English and Thai (`nav.subjects`). The Thai has not been checked by a Thai speaker.
- A test (`subject-menu.test.mjs`) fails if any registered page is missing from the map, so a page added
  later cannot be left out of the menu silently.

## Groups: Lutan's seven, unchanged in name
Money, Animals, Place and things, People, Public face, Running the shelter, and Settings (headed
"Settings pages" so it is not confused with the Settings link above it). Placements he did not list:
`/admin/enclosures`, `/admin/zones` and the reference-type pages sit under Settings; `/admin/facility-map`
under Place and things; `/management/stock-usage` under Running the shelter; the setup imports under
Settings; `/admin/shop` under Money. **No eighth group was needed.**

## A page in two places
Both copies are kept: `/contacts` and `/management/contacts` are different registry entries and each
draws for a login that opens it. Inside one group two entries with the same label (Contacts, Clinics,
Suppliers) draw **once**, for the first copy the login can open. Nothing is dropped for a login that opens
only one of them.

## Proof that nothing became reachable
Entries are filtered by the same `canOpen` the page guard asks, so the menu cannot offer a page the guard
would refuse. Driven in headless Chrome on dev: Admin landed on `/admin`, saw all seven headings, opened
Money and reached `/bills/general` by clicking; a login holding exactly the `bills` card saw only Money with
`/bills/utilities`, `/bills/general`, `/bills/import`. At 375px the drawer shows the same seven headings,
collapsed, so the long menu is a column of seven lines until one is opened.

## Not done
`scripts/check-menu-coverage.mjs` is still per role (its own backlog item); it was not used as proof.
`#adnav` (Settings tiles grouped) was already closed by its own PR; this extends the same idea to the menu.
