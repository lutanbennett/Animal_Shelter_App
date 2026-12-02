# Feature test plan

## Header

| | |
|---|---|
| Feature | Cooper's page is always reachable: the gate no longer asks for an uploaded photograph |
| Backlog item | `docs/backlog.md` → `#cpstr` |
| Branch / worktree | `claude/cooper-page-reachable` @ `C:\Development\Animal_Shelter_cooper-page-reachable` |
| Dev server | `node scripts/worktree.mjs dev` → `http://localhost:3001` |
| PR | opened after this commit |
| Tested by / date | Claude, 2026-12-02 |
| Carries a migration? | no |
| Tested at SHA | 9a76cc080 |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for — `cooperHasContent()` returns true, so menu, sitemap and page always include Cooper's page; the photograph is an enhancement
- [x] Files/areas touched listed (routes, `worker/`, `supabase/migrations/`, shared libs) — `src/lib/site/cooper-page.ts`, a comment in `src/app/platform/cooper/page.tsx`, `src/lib/releases.ts`, `docs/backlog.md`, decision file
- [x] Cards affected identified (the cards whose behaviour changes; who holds them today is labelled context only), plus whether admin and the signed-out public are affected — no card; a public product-site page, outside the card system
- [x] Anything explicitly **out of scope** written down, so the release manager is not surprised — shipping the photo in the repo (Lutan's disclosure decision), opening the product site to search, the content editor

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — `origin/main` merged in cleanly
- [x] `node scripts/gates.mjs` ends with one line of the shape `gates: typecheck=<N> lint=<N> test=<N> build=<N>` — **four gates, each `<N>` that gate's own exit code, and every `<N>` is `0`.**

```
=== gates: typecheck exited 0 after 253s
=== gates: lint exited 0 after 517s
=== gates: test exited 0 after 158s
=== gates: build exited 0 after 521s
gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data — *skip if no migration*

- [ ] Migration number is one above the highest on `main`, and no other in-flight branch carries one — n/a: no migration
- [ ] `node scripts/apply-migrations.mjs --status` reviewed before applying — n/a: no migration
- [ ] `node scripts/apply-migrations.mjs --dry-run` reviewed — n/a: no migration
- [ ] Applied to **dev** (`qxkmhwybjggxvsfxsxbd`) and recorded in `schema_migrations` — n/a: no migration
- [ ] File is re-runnable (`if not exists` / `or replace` / `drop … if exists`) — n/a: no migration
- [ ] Existing rows still read correctly after the change (checked against real dev data) — n/a: no migration
- [ ] **Constraints and defaults exercised against real rows** in a `begin; … rollback;` harness — n/a: no migration
- [ ] Down-migration written, or the reason one is not needed is stated — n/a: no migration
- [ ] Production apply plan stated for the release manager (which file, which project, when) — n/a: no migration

## 4. Functional checks

- [x] Happy path works end to end — on port 3001 with dev's photo row: `/platform/about` carries the Cooper link, `/platform/cooper` answers 200 with the image and heading "Named for Cooper"
- [ ] Data persists — reload the page and the change is still there — n/a: nothing is saved by this page
- [ ] Create / edit / delete all exercised (whichever the feature has) — n/a: no create, edit or delete on this page
- [x] Empty state renders sensibly (no rows yet) — with the photo forced off in the render, English and Thai both answered 200 with no image, the narrow single column, the heading and two paragraphs of story: it reads as finished
- [ ] Invalid input is rejected with a readable message, not a crash — n/a: the page takes no input
- [x] Boundary cases checked (long text, zero, negative, missing optional fields, dates) — photo present and photo absent, both languages

### Role access matrix

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| signed out | `/platform/cooper` on the product host | the page | 200 on cooperjaidee-test.lannacare.org |

- [x] Every login above tested
- [ ] A login that should not have access is blocked server-side (hitting the URL directly fails) — n/a: a public page; nobody is meant to be blocked

## 5. Cross-cutting

- [ ] Nav entry correct (`src/app/NavLinks.tsx`) — n/a: app nav untouched; the product menu entry now always draws
- [ ] Manual updated (`src/lib/manual/en.ts`) and the topic reads correctly at `/manual` — n/a: product site, not the shelter app
- [ ] Translatable strings go through the translation path, checked at `/management/translations` — n/a: no new strings; the page's words already ship in en.ts and th.ts
- [ ] Mobile viewport (375px) — no overflow, controls reachable — n/a: layout unchanged
- [ ] Browser console clean — no errors or React warnings — n/a: checked by fetching the HTML, not through a browser console
- [ ] Network clean — no unexpected 4xx/5xx on the feature's pages — n/a: checked by fetching the HTML; no 4xx or 5xx seen

## 6. Regression

- [x] The pages nearest the change still work (list the ones checked) — `/platform/about`, `/platform/cooper`, `/th/platform/cooper` on dev and on test
- [x] Any shared file touched checked from a second, unrelated page — `cooper-page.ts` is read by the menu on `/platform/about`, which loaded
- [x] Nothing merged from `main` during `sync` was broken by this branch

## 7. Documentation

- [ ] Backlog item ticked in `docs/backlog.md` **on this branch** — n/a: not ticked on purpose; retitled "fixed and deployed to test" and tag moved to waiting:lutan, because production shows it only after his production deploy
- [x] Non-obvious design choices added as a new file in `docs/decisions/` (`2026-12-02-cooper-page-always-reachable.md`)
- [ ] `README.md` still accurate — n/a: README does not describe this page
- [ ] **Release notes.** — n/a: the unreleased line about the content screen was reworded to say the page is always listed, not added; nobody sees it on production until the production deploy
- [x] Commit messages say why, not just what
- [x] **Claims in commit messages and `docs/decisions.md` were measured, not reasoned.**

## 8. Pre-production gate

### Tested build

- [ ] Tested SHA recorded in the header, and it is the tip of `main` at deploy time — deferred: release manager
- [ ] Deployed SHA matches the tested SHA — deferred: release manager

### On the deployed build

- [x] Deployed to test: `node scripts/deploy.mjs --env test` after `--plan`, from 9a76cc080 at about 12:10 on 2026-12-02, Worker version cb2325fd-f206-4eec-ae7c-1a30f69109f6; test's database already holds the photo row, so the readback shows the with-photo case
- [x] Smoke-tested on the test host — cooperjaidee-test.lannacare.org: home links to Cooper, both languages answer 200
- [ ] **Timezone-sensitive behaviour proved, not observed at a convenient hour.** — n/a: no date logic
- [ ] **For a boundary or banding change, the assertions cover both edges of the band and both sides of the boundary** — n/a: no boundary or banding change
- [ ] **Evidence pasted into this plan is the tool's actual output, unedited.** — deferred: release manager
- [ ] Public pages re-checked after a cache purge or a 10-minute wait — deferred: release manager

### Deploy safety

- [ ] `deploy: production → Supabase project <ref>` line read and the ref **matches production** — deferred: release manager
- [ ] `strip-baked-env: removed N env var(s) from the Worker bundle` seen in the deploy output — deferred: release manager
- [ ] Any new secret/env var exists in the production Cloudflare environment — n/a: no new secret

### Migration ordering — *skip if no migration*

- [ ] **Does this PR contain both a migration and code that reads it?** — n/a: no migration
- [ ] `node scripts/apply-migrations.mjs --env production --dry-run` run and clean — n/a: no migration
- [ ] For a **destructive or rewriting** migration only: a production backup exists and is fresh — n/a: no migration
- [ ] Apply plan stated: which file, which project, and whether it runs before or after the deploy — n/a: no migration

### Rollback

- [ ] Rollback position stated, **including what it does not cover** — deferred: release manager

## Defects found

| # | Severity | What | Status (fixed / accepted / deferred to backlog) |
|---|---|---|---|
| | | | |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| 1 | Lutan reads the page now that he can reach it | https://cooperjaidee-test.lannacare.org/platform/cooper |

## Sign-off

### Automated and scripted checks

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude  Date: 2026-12-02

### Manual verification

- [ ] The manual list above is empty, or every item in it was checked by a person — pending: Lutan looks at the test page

Manual verification by: pending: Lutan looks at the test page

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [ ] Checklist pasted into the PR — n/a: linked from the PR body instead
- [ ] Handed to the production release manager — pending: the release manager picks it up at the production deploy

Result: pass

Release manager acknowledgement: pending: release manager
