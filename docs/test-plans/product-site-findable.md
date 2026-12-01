# Feature test plan

## Header

| | |
|---|---|
| Feature | The product site search switch proven both ways; the content console marks lines no page reads |
| Backlog item | `docs/backlog.md` → `#cjseo`, `#hsfl0` |
| Branch / worktree | `claude/product-site-findable` @ `C:\Development\Animal_Shelter_product-site-findable` |
| Dev server | `node scripts/worktree.mjs dev` → `http://localhost:3008` |
| PR | opened from this branch after this commit |
| Tested by / date | Claude, 2026-12-01 |
| Carries a migration? | no |
| Tested at SHA | 54b8eb9c1 |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for: the owed two-sided proof of `PLATFORM_SEARCH` on dev, the home `metaDescription` reworded onto the two claims, and `/platform/content` marking lines no page reads instead of offering them as editable
- [x] Files/areas touched listed: `src/lib/site/product-content.ts` (+ test), `src/app/platform/content/page.tsx` and `ProductContentEditor.tsx`, the home `metaDescription` and `content.inert*` dictionary lines (en, th), `src/lib/releases.ts`, the decision file, the backlog ticks; dev's `platform_content` home `metaDescription` row. `src/lib/public-site.ts` not edited
- [x] Cards affected identified: none. `/platform/content` is gated by the product-admin list (`is_product_admin()`), not a card, and that gate is unchanged; the change removes edit controls on inert lines and adds none
- [x] Out of scope written down: the production flip of `PLATFORM_SEARCH` (Lutan's); UAT's and production's own `metaDescription` rows (edited in the console there); deleting rows; `#cjlnd`

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — `origin/main` merged in cleanly
- [x] `node scripts/gates.mjs` ends with one line of the shape `gates: typecheck=<N> lint=<N> test=<N> build=<N>`, every `<N>` `0`:

```
=== gates: typecheck exited 0 after 63s
=== gates: lint exited 0 after 268s
=== gates: test exited 0 after 77s
=== gates: build exited 0 after 256s
gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data — *skip if no migration*

- [ ] Migration number is one above the highest on `main` — n/a: no migration
- [ ] `node scripts/apply-migrations.mjs --status` reviewed before applying — n/a: no migration
- [ ] `node scripts/apply-migrations.mjs --dry-run` reviewed — n/a: no migration
- [ ] Applied to **dev** and recorded in `schema_migrations` — n/a: no migration
- [ ] File is re-runnable — n/a: no migration
- [x] Existing rows still read correctly after the change: all 330 dev rows classified by the new function (263 drawn, 67 inert); the updated `metaDescription` row read back by `curl` on both pages
- [ ] **Constraints and defaults exercised against real rows** — n/a: no migration; one content row updated in the existing table
- [ ] Down-migration written — n/a: no migration
- [ ] Production apply plan stated — n/a: no migration

## 4. Functional checks

- [x] Happy path works end to end: the switch read by `curl` with `Host: cooperjaidee.test` on `next dev` :3008, `closed` then `open`: `/robots.txt`, `/sitemap.xml`, `/platform/about`, `/th/platform/about`; page and robots agree in both states and both languages (decision file has the table)
- [ ] Data persists — n/a: no save path changed; the dev row update was read back
- [ ] Create / edit / delete all exercised — pending: the console screen needs a product-admin login at aal2, which `dev-signin.mjs` does not make; the marking logic is unit-tested and was run against all 330 dev rows
- [x] Empty state renders sensibly: a page with no inert lines shows no count; a page name no page reads marks all its lines inert, tested
- [ ] Invalid input is rejected with a readable message — n/a: no new input
- [x] Boundary cases checked: band 0's mock-up live and band 1's not, `slug` and `otherPages` inert, unknown page inert, all in `product-content.test.mjs`; the overlay walk is pinned to `overlayProductText`'s own key requests

### Role access matrix

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| product administrator | `/platform/content` | inert lines read-only with the reason, Remove only | pending: no dev login for it |
| signed out | `/platform/about`, `/th/platform/about` | the page, new description | read by curl |

- [ ] Every login above tested — pending: the product-administrator row above
- [ ] A login that should not have access is blocked server-side — n/a: the console's gate is unchanged by this PR

## 5. Cross-cutting

- [ ] Nav entry correct (`src/app/NavLinks.tsx`) — n/a: untouched
- [ ] Manual updated — n/a: the product console is not covered by the shelter manual
- [ ] Translatable strings go through the translation path — n/a: dictionary lines, English and Thai both written
- [ ] Mobile viewport (375px) — pending: the console was not driven; the marker is one short inline span
- [ ] Browser console clean — pending: not driven in a browser
- [x] Network clean — every curl read answered 200

## 6. Regression

- [x] The pages nearest the change still work: `/platform/about` and `/th/platform/about` read in both switch states with title, description, canonical and robots
- [x] Shared file touched checked from a second page by loading it: the dictionaries feed both product pages above, loaded
- [x] Nothing merged from `main` during `sync` was broken by this branch: gates run after the merge

## 7. Documentation

- [x] Backlog item ticked in `docs/backlog.md` on this branch (`#cjseo`, `#hsfl0`)
- [x] Non-obvious design choices added as `docs/decisions/2026-12-01-product-site-findable.md`
- [x] `README.md` still accurate: it does not describe the content console
- [x] **Release notes.** An `admin: true` line in `unreleased` for the inert-line marker; the search-switch half needs none, nobody would notice it (closed and stays closed)
- [x] Commit messages say why, not just what
- [x] Claims in commit messages and the decision file were measured: the switch by curl in both states, the 67 by the query in the decision file, the home page's reads by grep of the page files

## 8. Pre-production gate

### Tested build

- [ ] Tested SHA recorded in the header, and it is the tip of `main` at deploy time — deferred: release manager
- [ ] Deployed SHA matches the tested SHA — deferred: release manager

### On the deployed build

- [ ] Deployed to test — deferred: release manager
- [ ] Smoke-tested on the deployed product site — deferred: release manager
- [ ] **Timezone-sensitive behaviour proved** — n/a: no date logic
- [ ] **Boundary or banding change** — n/a: no threshold or boundary
- [ ] **Evidence pasted into this plan is the tool's actual output, unedited.** — n/a: the only pasted evidence is the gates output, pasted as printed
- [ ] Public pages re-checked after a cache purge — deferred: release manager

### Deploy safety

- [ ] `deploy: production → Supabase project <ref>` line read — deferred: release manager
- [ ] `strip-baked-env` seen in the deploy output — deferred: release manager
- [ ] Any new secret/env var exists in production — n/a: no new secret or variable

### Migration ordering — *skip if no migration*

- [ ] Migration and code in one PR — n/a: no migration
- [ ] Production dry-run — n/a: no migration
- [ ] Fresh backup for a destructive migration — n/a: no migration
- [ ] Apply plan stated — n/a: no migration

### Rollback

- [ ] Rollback position stated — deferred: release manager; the change is code and words only, so a redeploy of the previous SHA reverts it completely

## Defects found

| # | Severity | What | Status (fixed / accepted / deferred to backlog) |
|---|---|---|---|
| 1 | low | UAT and production keep their old six-feature `metaDescription` row, which outranks the dictionary | accepted: edit that line in `/platform/content` on each; no deploy needed |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| 1 | Inert lines show the note, read-only, with only Remove | `/platform/content`, home group |
| 2 | The new description reads well, English and Thai | `/platform/about` page source |

## Sign-off

### Automated and scripted checks

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude  Date: 2026-12-01

### Manual verification

- [ ] The manual list above is empty, or every item in it was checked by a person — pending: Lutan to open the console and read the description

Manual verification by: pending: Lutan to look at the console marker and the new description

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [ ] Checklist pasted into the PR — pending: done when the PR is opened
- [ ] Handed to the production release manager — pending: at the next release

Result: pass with accepted defects

Release manager acknowledgement: pending: next release
