# Feature test plan

## Header

| | |
|---|---|
| Feature | The product home page leads on two things, then one short feature list |
| Backlog item | `docs/backlog.md` → `#cjtwo` |
| Branch / worktree | `claude/home-page-two-things` @ `C:\Development\Animal_Shelter_home-page-two-things` |
| Dev server | `node scripts/worktree.mjs dev` → `http://localhost:3012` |
| PR | opened from this branch after this commit |
| Tested by / date | Claude, 2026-11-30 |
| Carries a migration? | no |
| Tested at SHA | 0877474df |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for: cooperjaidee.org's home drops its six feature bands and leads on Lutan's two claims, then one short feature list linking each subject's own page
- [x] Files/areas touched listed: `src/app/platform/about/page.tsx`, the `admin.productAdmin.about` region of `src/lib/i18n/dictionaries/en.ts` and `th.ts`, a decision file, the backlog tick
- [x] Cards affected identified: none. The page is public, needs no card and draws no action control; admin and signed-out visitors see the same page
- [x] Out of scope written down: the 56 orphaned `0442` rows are deliberately left (decision file); the hero, the feature pages and the mega menu's code are unchanged

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — `origin/main` merged in; one conflict in `docs/backlog.md` (main had reworded `#cjtwo`), resolved by keeping main's wording and applying the tick
- [x] `node scripts/gates.mjs` ends with one line of the shape `gates: typecheck=<N> lint=<N> test=<N> build=<N>`, every `<N>` `0`:

```
=== gates: typecheck exited 0 after 154s
=== gates: lint exited 0 after 393s
=== gates: test exited 0 after 83s
=== gates: build exited 0 after 379s
gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data — *skip if no migration*

- [ ] Migration number is one above the highest on `main` — n/a: no migration
- [ ] `node scripts/apply-migrations.mjs --status` reviewed before applying — n/a: no migration
- [ ] `node scripts/apply-migrations.mjs --dry-run` reviewed — n/a: no migration
- [ ] Applied to **dev** and recorded in `schema_migrations` — n/a: no migration
- [ ] File is re-runnable — n/a: no migration
- [ ] Existing rows still read correctly after the change — n/a: no migration; the existing `0442` rows for the hero and band names/lines are still read and were seen drawn on dev
- [ ] **Constraints and defaults exercised against real rows** — n/a: no migration
- [ ] Down-migration written — n/a: no migration
- [ ] Production apply plan stated — n/a: no migration

## 4. Functional checks

- [x] Happy path works end to end: headless Chrome on `http://localhost:3012/platform/about` and `/th/platform/about`, both 200, page text read: hero, the two claims, "What it does" with six linked subjects, who it is for, join
- [ ] Data persists — n/a: the page saves nothing
- [ ] Create / edit / delete all exercised — n/a: the page has no create, edit or delete
- [x] Empty state renders sensibly: the claims and list heading are new keys with no `platform_content` row, so they render from the dictionary fallback, which is the empty-database case
- [ ] Invalid input is rejected with a readable message — n/a: the page takes no input
- [ ] Boundary cases checked — n/a: static words only; long Thai lines checked by reading the Thai page

### Role access matrix

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| admin | n/a: public page, no card involved | same page as signed out | not separately run |
| signed out | `/platform/about`, `/th/platform/about` | the page | 200, page read |

- [x] Every login above tested: signed out is the case that matters for a public page; nothing on it is gated
- [ ] A login that should not have access is blocked server-side — n/a: a public page with no gated content or action

## 5. Cross-cutting

- [ ] Nav entry correct (`src/app/NavLinks.tsx`) — n/a: the app's nav is untouched; the product mega menu was opened and lists all six feature pages plus Overview
- [ ] Manual updated — n/a: the product website is not covered by the shelter manual
- [ ] Translatable strings go through the translation path — n/a: product-page words are dictionary plus the `/platform/content` console, not the translation queue; English and Thai both added
- [ ] Mobile viewport (375px) — pending: not driven at 375px; the list is a one-column grid below `sm` and the claims one column below `md`
- [ ] Browser console clean — pending: not read in a browser console; headless runs raised no page errors to the script
- [x] Network clean — both pages and the two clicked feature pages answered 200

## 6. Regression

- [x] The pages nearest the change still work: the mega menu (six feature links + Overview), and clicking "Medical care" and "Donations, receipts and expenses" from the home list reached `/platform/features/medical` and `/platform/features/money` with their own headings
- [x] Shared file touched checked from a second page by loading it: the dictionaries feed the feature pages, and both feature pages above loaded with their own headings
- [x] Nothing merged from `main` during `sync` was broken by this branch: gates run after the merge

## 7. Documentation

- [x] Backlog item ticked in `docs/backlog.md` on this branch
- [x] Non-obvious design choices added as `docs/decisions/2026-11-30-product-home-page-two-things.md`
- [x] `README.md` still accurate: it does not describe the product home page's layout
- [ ] **Release notes.** — n/a: the product website, not the shelter app; no shelter user, Admin or product administrator sees a screen of theirs change
- [x] Commit messages say why, not just what
- [x] Claims in commit messages and the decision file were measured: the database-wins rule read in `product-content.ts`; the 55 mock rows counted in `0442`; the page read in headless Chrome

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
| 1 | low | 56 inert `platform_content` rows (`home` `bands.1-5.mock.*`, `readMore`) still listed as editable in `/platform/content` | accepted, deliberately left (decision file); for the planner |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| 1 | The two claims read well to a shelter director, English and Thai | `/platform/about`, `/th/platform/about` |
| 2 | The page at phone width | same pages, 375px |

## Sign-off

### Automated and scripted checks

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude  Date: 2026-11-30

### Manual verification

A red `test-plan` that says what it is waiting for is a red people act on. An
illegible one is a red people learn to ignore.

- [ ] The manual list above is empty, or every item in it was checked by a person — pending: Lutan to read the two pages

Manual verification by: pending: Lutan to read the wording, English and Thai, and the page at phone width

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [ ] Checklist pasted into the PR — pending: done when the PR is opened
- [ ] Handed to the production release manager — pending: at the next release

Result: pass with accepted defects

Release manager acknowledgement: pending: next release
