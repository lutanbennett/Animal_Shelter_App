# Feature test plan

## Header

| | |
|---|---|
| Feature | Translations page: queue first, product-site approved lines hidden by default |
| Backlog item | `docs/backlog.md` → #trord |
| Branch / worktree | `claude/trord-translations` @ `C:\Development\Animal_Shelter_trord-translations` |
| Dev server | `http://localhost:3007` |
| PR | opened after this commit |
| Tested by / date | Claude, 2026-12-17 |
| Carries a migration? | no |
| Tested at SHA | 88a561ddf |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for — the Translations page renders the queue above the product-site section, which now lists only unapproved lines until switched
- [x] Files/areas touched listed (routes, `worker/`, `supabase/migrations/`, shared libs) — `src/app/management/translations/{page,ProductSiteTranslations}.tsx`, both dictionaries, manual, release note
- [x] Cards affected identified — every card that opens the page (translations, view_translations, propose_translations, approve_product_translations) and admin; signed-out public unaffected
- [x] Anything explicitly **out of scope** written down — no change to gating, the queue, or `src/lib/management/`

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — `origin/main` merged in cleanly
- [x] `node scripts/gates.mjs` ends with one line of the shape `gates: typecheck=<N> lint=<N> test=<N> build=<N>`
```
=== gates: typecheck exited 0 after 129s
=== gates: lint exited 0 after 161s
=== gates: test exited 0 after 75s
=== gates: build exited 0 after 558s
gates: typecheck=0 lint=0 test=0 build=0
```
- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data

- [ ] Migration checks — n/a: no migration

## 4. Functional checks

- [x] Happy path works end to end — driven headless: 17 unapproved of 353 by default, 353 after the switch
- [ ] Data persists — n/a: nothing is written; the switch is page state
- [ ] Create / edit / delete all exercised — n/a: no write path changed
- [ ] Empty state renders sensibly (no rows yet) — n/a: dev has unapproved lines; the all-approved message was not reachable without approving 17 shared rows
- [ ] Invalid input is rejected with a readable message — n/a: no input added
- [ ] Boundary cases checked — n/a: no values entered or computed beyond a count

### Role access matrix

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| admin | page | 17 by default, 353 on All | pass, en and th |
| exactly `approve_product_translations` | page | same | pass, en and th |
| signed out | nothing | unchanged, `requirePermission` untouched | not re-tested |

- [x] Every login above tested — signed out excepted, its server gate is untouched
- [ ] A login that should not have access is blocked server-side — n/a: no access rule changed

## 5. Cross-cutting

- [ ] Nav entry correct — n/a: nav unchanged
- [x] Manual updated (`src/lib/manual/en.ts`) and the topic reads correctly — sentence about section position corrected; not opened at /manual
- [x] Translatable strings go through the translation path — four strings in both dictionaries, Thai seen on screen
- [x] Mobile viewport (375px) — document overflow measured 0
- [ ] Browser console clean — n/a: not captured in the headless run
- [ ] Network clean — n/a: no request added

## 6. Regression

- [x] The pages nearest the change still work — `/management/translations` for both logins
- [x] Any shared file touched checked from a second page — the dictionaries and manual are additive or text only; the nav and header rendered in the screenshot
- [x] Nothing merged from `main` during `sync` was broken by this branch

## 7. Documentation

- [x] Backlog item ticked in `docs/backlog.md` on this branch
- [x] Non-obvious design choices added as a new file in `docs/decisions/`
- [ ] `README.md` still accurate — n/a: it does not describe this page's order
- [x] **Release notes.** A line added to `unreleased`, tagged with the four translation cards
- [x] Commit messages say why, not just what
- [x] **Claims in commit messages and decisions were measured, not reasoned.**

## 8. Pre-production gate

- [ ] Tested SHA recorded and deployed — deferred: release manager
- [ ] Deployed SHA matches — deferred: release manager
- [ ] Deployed to test and smoke-tested — deferred: release manager
- [ ] Timezone and boundary checks — deferred: release manager
- [ ] Deploy safety lines — deferred: release manager
- [ ] Rollback position stated — deferred: release manager (no schema; code only)

## Defects found

| # | Severity | What | Status (fixed / accepted / deferred to backlog) |
|---|---|---|---|
| | | none in this change | |

## Left for manual verification

None.

Result: pass

Automated checks by: Claude  Date: 2026-12-17
Manual verification by: n/a: no person has looked; the page was driven and screenshotted by script
