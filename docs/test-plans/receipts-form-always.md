# Feature test plan

## Header

| | |
|---|---|
| Feature | Receipts form always offered on the product console; series read-only once set |
| Backlog item | `docs/backlog.md` → `#rcptn` |
| Branch / worktree | `claude/receipts-form-always` @ `C:\Development\Animal_Shelter_receipts-form-always` |
| Dev server | `node scripts/worktree.mjs dev` → `http://localhost:3018` |
| PR | see the PR for this branch |
| Tested by / date | Claude, 2026-12-01 |
| Carries a migration? | no (reads `0460`, already merged and applied) |
| Tested at SHA | 1ba6a8374 |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for — the receipts control is drawn at all times, prefilled from what is stored, with the series read-only once set
- [x] Files/areas touched listed (routes, `worker/`, `supabase/migrations/`, shared libs) — `src/app/platform/ProductAdminPanel.tsx`, its guard test, `en.ts`/`th.ts`, `src/lib/releases.ts`, docs
- [x] Cards affected identified (the cards whose behaviour changes; who holds them today is labelled context only), plus whether admin and the signed-out public are affected — none: the console is product-admin only and the write gate (`canWrite`) is unchanged
- [x] Anything explicitly **out of scope** written down, so the release manager is not surprised — `0419`'s series refusal, other steps' controls, mistyped-series recovery (`#rcpsx`)

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — `origin/main` merged in cleanly
- [x] `node scripts/gates.mjs` ends with one line of the shape `gates: typecheck=<N> lint=<N> test=<N> build=<N>` — **four gates, each `<N>` that gate's own exit code, and every `<N>` is `0`.**

```
=== gates: typecheck — npm run typecheck
=== gates: typecheck exited 0 after 80s
=== gates: lint — npm run lint
=== gates: lint exited 0 after 352s
=== gates: test — npm test
=== gates: test exited 0 after 108s
=== gates: build — npm run build
=== gates: build exited 0 after 379s
gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data — *skip if no migration*

- [ ] Migration number is one above the highest on `main`, and no other in-flight branch carries one — n/a: no migration in this PR
- [ ] `node scripts/apply-migrations.mjs --status` reviewed before applying — n/a: no migration in this PR
- [ ] `node scripts/apply-migrations.mjs --dry-run` reviewed — n/a: no migration in this PR
- [ ] Applied to **dev** (`qxkmhwybjggxvsfxsxbd`) and recorded in `schema_migrations` — n/a: no migration in this PR
- [ ] File is re-runnable (`if not exists` / `or replace` / `drop … if exists`) — n/a: no migration in this PR
- [ ] Existing rows still read correctly after the change (checked against real dev data) — n/a: no migration in this PR
- [ ] **Constraints and defaults exercised against real rows** in a `begin; … rollback;` harness — n/a: no migration in this PR
- [ ] Down-migration written, or the reason one is not needed is stated — n/a: no migration in this PR
- [ ] Production apply plan stated for the release manager (which file, which project, when) — n/a: no migration in this PR; `0460` has its own plan in PR #1988

## 4. Functional checks

- [ ] Happy path works end to end — pending: a product administrator with two-step opens Setup on a shelter whose receipts step is done, sees the form filled in with the series read-only, changes the address and saves
- [ ] Data persists — reload the page and the change is still there — pending: same person, after the save above
- [ ] Create / edit / delete all exercised (whichever the feature has) — pending: same as the happy path; a worktree cannot get a two-step product-admin login
- [ ] Empty state renders sensibly (no rows yet) — pending: a shelter with no series still shows an editable series box
- [ ] Invalid input is rejected with a readable message, not a crash — n/a: validation unchanged; Save stays disabled while any field is blank and the action's own messages are as before
- [ ] Boundary cases checked (long text, zero, negative, missing optional fields, dates) — n/a: no new input rules; a stored issuer missing its address prefills blank and Save stays disabled

### Role access matrix

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| product administrator with write access | the receipts form | form drawn | pending: two-step login needed |
| read-only product administrator | the receipts form | not drawn (`canWrite`) | asserted by the guard test |
| signed out | `/platform` | refused | unchanged by this PR |

- [ ] Every login above tested — pending: needs a two-step product-admin login
- [ ] A login that should not have access is blocked server-side (hitting the URL directly fails) — n/a: server checks in `setShelterReceipts` and `0419` are unchanged

## 5. Cross-cutting

- [ ] Nav entry correct (`src/app/NavLinks.tsx`) — n/a: no nav change
- [ ] Manual updated (`src/lib/manual/en.ts`) and the topic reads correctly at `/manual` — n/a: the product console has no manual topic
- [x] Translatable strings go through the translation path, checked at `/management/translations` — new `receiptsSeriesFixed` in `en.ts` and `th.ts`; the dictionary tests in `npm test` passed
- [ ] Mobile viewport (375px) — no overflow, controls reachable — pending: one added line of text under the series box; to be seen by the person above
- [ ] Browser console clean — no errors or React warnings — pending: needs the rendered console
- [ ] Network clean — no unexpected 4xx/5xx on the feature's pages — pending: needs the rendered console

## 6. Regression

- [x] The pages nearest the change still work (list the ones checked) — the other Setup steps' gates are asserted unchanged by the guard test
- [ ] Any shared file touched (`NavLinks.tsx`, `manual/en.ts`, shared libs) checked from a second, unrelated page — n/a: only the dictionaries, with one added key
- [x] Nothing merged from `main` during `sync` was broken by this branch

## 7. Documentation

- [x] Backlog item ticked in `docs/backlog.md` **on this branch** (follow-ups go on the `backlog` branch instead)
- [x] Non-obvious design choices added as a new file in `docs/decisions/` (`<date>-<slug>.md`) — `2026-12-01-receipts-form-always.md`
- [x] `README.md` still accurate
- [x] **Release notes.** An admin-flagged line in `unreleased`: the name and address on receipts can now be corrected; the letters cannot
- [x] Commit messages say why, not just what
- [x] **Claims in commit messages and `docs/decisions.md` were measured, not reasoned.**

## 8. Pre-production gate

### Tested build

- [ ] Tested SHA recorded in the header, and it is the tip of `main` at deploy time — deferred: release manager
- [ ] Deployed SHA matches the tested SHA — deferred: release manager

### On the deployed build

- [ ] Deployed to test: `npm run deploy:test` — deferred: release manager
- [ ] Smoke-tested on `test.lannacare.org` — deferred: release manager
- [ ] **Timezone-sensitive behaviour proved, not observed at a convenient hour.** — n/a: nothing date-based
- [ ] **For a boundary or banding change, the assertions cover both edges of the band and both sides of the boundary** — n/a: no boundary or band
- [ ] **Evidence pasted into this plan is the tool's actual output, unedited.** — deferred: release manager
- [ ] Public pages (`/`, `/adopt`, `/our-work`, `/donate`) re-checked after a cache purge or a 10-minute wait — n/a: no public page touched

### Deploy safety

- [ ] `deploy: production → Supabase project <ref>` line read and the ref **matches production** — deferred: Lutan, production deploy
- [ ] `strip-baked-env: removed N env var(s) from the Worker bundle` seen in the deploy output — deferred: Lutan, production deploy
- [ ] Any new secret/env var exists in the production Cloudflare environment — n/a: no new secret

### Migration ordering — *skip if no migration*

- [ ] **Does this PR contain both a migration and code that reads it?** — deferred: release manager; no migration here, but this code reads `0460`, which must be applied to production first
- [ ] `node scripts/apply-migrations.mjs --env production --dry-run` run and clean — deferred: release manager
- [ ] For a **destructive or rewriting** migration only: a production backup exists and is fresh — n/a: no migration
- [ ] Apply plan stated: which file, which project, and whether it runs before or after the deploy — deferred: release manager, `0460` before the deploy

### Rollback

- [ ] Rollback position stated, **including what it does not cover**. — deferred: release manager; code only, the usual Pi rollback covers it

## Defects found

| # | Severity | What | Status (fixed / accepted / deferred to backlog) |
|---|---|---|---|
| — | — | none | — |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| 1 | On a shelter whose receipts step is done, the form shows the stored series (read-only, with its note), name and address; correcting the address and saving works | `/platform`, Setup tab, on test after deploy |
| 2 | On a shelter with no series yet, the series box is editable | same |

## Sign-off

### Automated and scripted checks

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude  Date: 2026-12-01

### Manual verification

- [ ] The manual list above is empty, or every item in it was checked by a person — pending: two items wait for a product administrator with two-step

Manual verification by: pending: the two items under Left for manual verification

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [ ] Checklist pasted into the PR — n/a: the PR body links it and summarises it
- [ ] Handed to the production release manager — n/a: handed over through the release's PR list

Result: pass

Release manager acknowledgement: n/a: not yet released
