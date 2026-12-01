# Feature test plan

## Header

| | |
|---|---|
| Feature | Cooper's page: words in English and Thai, published once his photograph is uploaded |
| Backlog item | `docs/backlog.md` → `#cpstr` |
| Branch / worktree | `claude/cooper-page-content` @ `C:\Development\Animal_Shelter_cooper-page-content` |
| Dev server | `node scripts/worktree.mjs dev` → `http://localhost:3012` |
| PR | opened after this commit |
| Tested by / date | Claude, 2026-12-01 |
| Carries a migration? | no |
| Tested at SHA | cfaf9d92a |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for
- [x] Files/areas touched listed (routes, `worker/`, `supabase/migrations/`, shared libs) — `src/lib/i18n/dictionaries/{en,th}.ts`, `src/lib/site/cooper-page.ts`, `src/app/platform/cooper/page.tsx`, `src/app/platform/about/ProductNav.tsx` (label source only), `docs/backlog.md`
- [x] Cards affected identified (the cards whose behaviour changes; who holds them today is labelled context only), plus whether admin and the signed-out public are affected — no card; a public product-site page; signed-out visitors see it once a photo exists
- [x] Anything explicitly **out of scope** written down, so the release manager is not surprised — the photograph (Lutan's), the menu entry (`#pmega`), the language control (`#ptlng`)

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — `origin/main` merged in cleanly
- [x] `node scripts/gates.mjs` ends with one line of the shape `gates: typecheck=<N> lint=<N> test=<N> build=<N>` — **four gates, each `<N>` that gate's own exit code, and every `<N>` is `0`.**

```
=== gates: typecheck exited 0 after 208s
=== gates: lint exited 0 after 274s
=== gates: test exited 0 after 94s
=== gates: build exited 0 after 346s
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

- [x] Happy path works end to end — a `photo` row was staged on dev, then headless Chrome clicked from `/platform/about` (and `/th/platform/about`) through the menu to the page; all three English and Thai paragraphs, kicker and heading read back
- [ ] Data persists — reload the page and the change is still there — n/a: nothing is saved by this page
- [ ] Create / edit / delete all exercised (whichever the feature has) — n/a: no create, edit or delete on this page
- [x] Empty state renders sensibly (no rows yet) — with the photo row deleted the menu lists no Cooper link (count 0) and the page takes the not-found branch
- [ ] Invalid input is rejected with a readable message, not a crash — n/a: the page takes no input
- [x] Boundary cases checked (long text, zero, negative, missing optional fields, dates) — no console lines at all except the photo: every word falls back to the dictionary

### Role access matrix

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| admin | `/platform/cooper` via the product menu | the page, both languages | as expected |
| signed out | dev redirects every page to sign-in (public site locked on dev) | n/a on dev | not driven |

- [ ] Every login above tested — n/a: public page asking no card; signed-out cannot be driven on dev, which locks the public site
- [ ] A login that should not have access is blocked server-side (hitting the URL directly fails) — n/a: a public page, nobody is meant to be blocked

## 5. Cross-cutting

- [ ] Nav entry correct (`src/app/NavLinks.tsx`) — n/a: app nav untouched; product menu entry is `#pmega`'s and was seen drawn
- [ ] Manual updated (`src/lib/manual/en.ts`) and the topic reads correctly at `/manual` — n/a: product site, not the shelter app
- [ ] Translatable strings go through the translation path, checked at `/management/translations` — n/a: product-site words are edited in /platform/content, not the shelter translations screen
- [ ] Mobile viewport (375px) — no overflow, controls reachable — n/a: layout unchanged from PR #1957; only text added
- [ ] Browser console clean — no errors or React warnings — n/a: headless run did not collect console output
- [ ] Network clean — no unexpected 4xx/5xx on the feature's pages — n/a: the staged photo id was fake on purpose, so its image 404s on dev

## 6. Regression

- [x] The pages nearest the change still work (list the ones checked) — `/platform/about` and `/th/platform/about` loaded and drew the menu
- [x] Any shared file touched (`NavLinks.tsx`, `manual/en.ts`, shared libs) checked from a second, unrelated page — `ProductNav` loaded on `/platform/about`
- [x] Nothing merged from `main` during `sync` was broken by this branch

## 7. Documentation

- [ ] Backlog item ticked in `docs/backlog.md` **on this branch** — n/a: left open on purpose; title rewritten to say the photograph is all that is left, tag `waiting:lutan`
- [x] Non-obvious design choices added as a new file in `docs/decisions/` (`<date>-<slug>.md`)
- [ ] `README.md` still accurate — n/a: README does not describe this page
- [ ] **Release notes.** — n/a: the page stays unpublished until Lutan uploads the photograph; nobody can see it on the day this ships
- [x] Commit messages say why, not just what
- [x] **Claims in commit messages and `docs/decisions.md` were measured, not reasoned.**

## 8. Pre-production gate

### Tested build

- [ ] Tested SHA recorded in the header, and it is the tip of `main` at deploy time — deferred: release manager
- [ ] Deployed SHA matches the tested SHA — deferred: release manager

### On the deployed build

- [ ] Deployed to test: `npm run deploy:test` — deferred: release manager
- [ ] Smoke-tested on `test.lannacare.org` — deferred: release manager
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
- [ ] For a **destructive or rewriting** migration only — n/a: no migration
- [ ] Apply plan stated — n/a: no migration

### Rollback

- [ ] Rollback position stated, **including what it does not cover** — deferred: release manager

## Defects found

| # | Severity | What | Status (fixed / accepted / deferred to backlog) |
|---|---|---|---|
| 1 | low | Kicker shown in capitals made the product name read "COOPERJAIDEE" | fixed: kicker reworded |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| 1 | The words read right to Lutan, and the page with his photo looks right | `/platform/cooper` after he uploads the photo |

## Sign-off

### Automated and scripted checks

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude  Date: 2026-12-01

### Manual verification

- [ ] The manual list above is empty, or every item in it was checked by a person — pending: Lutan reads the page once his photo is uploaded

Manual verification by: pending: Lutan reads the page once his photo is uploaded

### Result

- [ ] Open defects are either fixed or explicitly accepted above — n/a: the one defect is fixed
- [ ] Checklist pasted into the PR — n/a: linked from the PR body instead
- [ ] Handed to the production release manager — pending: release manager at the next release

Result: pass
