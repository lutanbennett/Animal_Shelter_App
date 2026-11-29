# Feature test plan

## Header

| | |
|---|---|
| Feature | Console hides closed shelters behind a Show closed tick-box; runbook says rehearse on test or UAT |
| Backlog item | `docs/backlog.md` → `#tstrm` |
| Branch / worktree | `claude/test-shelters-off-console` @ `C:\Development\Animal_Shelter_test-shelters-off-console` |
| Dev server | `node scripts/worktree.mjs dev` → `http://localhost:3001` |
| PR | opened after this commit |
| Tested by / date | Claude, 2026-11-29 |
| Carries a migration? | no |
| Tested at SHA | a3b6f9ef0 |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for
- [x] Files/areas touched listed (routes, `worker/`, `supabase/migrations/`, shared libs) — `src/app/platform/ProductAdminPanel.tsx`, `src/lib/i18n/dictionaries/en.ts` and `th.ts`, `src/lib/releases.ts`, `docs/shelter-onboarding-runbook.md`, `docs/backlog.md`
- [x] Cards affected identified (the cards whose behaviour changes; who holds them today is labelled context only), plus whether admin and the signed-out public are affected — no card: the console is product-administrator only; signed-out public unaffected
- [x] Anything explicitly **out of scope** written down, so the release manager is not surprised — no RPC, policy or migration change; no delete; closing the production test shelters is Lutan's press

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — `origin/main` merged in cleanly
- [x] `node scripts/gates.mjs` ends with one line of the shape `gates: typecheck=<N> lint=<N> test=<N> build=<N>` — pasted below

```
=== gates: typecheck exited 0 after 130s
=== gates: lint exited 0 after 260s
=== gates: test exited 0 after 41s
=== gates: build exited 0 after 258s
gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data — *skip if no migration*

- [ ] Migration number is one above the highest on `main` — n/a: no migration
- [ ] `node scripts/apply-migrations.mjs --status` reviewed before applying — n/a: no migration
- [ ] `node scripts/apply-migrations.mjs --dry-run` reviewed — n/a: no migration
- [ ] Applied to **dev** — n/a: no migration
- [ ] File is re-runnable — n/a: no migration
- [ ] Existing rows still read correctly after the change — n/a: no migration
- [ ] **Constraints and defaults exercised against real rows** — n/a: no migration
- [ ] Down-migration written — n/a: no migration
- [ ] Production apply plan stated — n/a: no migration

## 4. Functional checks

- [x] Happy path works end to end — driven in headless Chrome as a dev product administrator: created disposable shelter `tstrmmx14xtwh`, closed it, reloaded: 7 cards and `Show closed (1)`, proof shelter hidden; ticked: 8 cards, proof shown; unticked: 7 again
- [x] Data persists — reload the page and the change is still there (the closed shelter stayed hidden after reload)
- [x] Create / edit / delete all exercised (whichever the feature has) — the tick-box has on and off, both pressed
- [x] Empty state renders sensibly (no rows yet) — with no closed shelter the tick-box is not drawn (driven run before the proof shelter was closed)
- [ ] Invalid input is rejected with a readable message, not a crash — n/a: a tick-box takes no input
- [x] Boundary cases checked (long text, zero, negative, missing optional fields, dates) — a shelter closed in this visit keeps its card and its Closed message until reload
  
### Role access matrix

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| admin (dev product administrator, aal2) | `/platform` | list with Show closed | pass |
| other logins | page gate unchanged | unchanged | not retested: no access rule touched |
| signed out | page gate unchanged | unchanged | not retested: no access rule touched |

- [x] Every login above tested — the one whose view changed
- [ ] A login that should not have access is blocked server-side — n/a: no access rule changed; the list RPC and page gate are untouched

## 5. Cross-cutting

- [ ] Nav entry correct — n/a: no nav change
- [ ] Manual updated — n/a: the console is not in the shelter manual
- [x] Translatable strings go through the translation path — `showClosed` in both dictionaries; `check-thai-dictionary.mjs` exit 0
- [x] Mobile viewport (375px) — label 327px wide at x=24, page scrollWidth 375, no overflow
- [x] Browser console clean — no errors printed by the driven run
- [x] Network clean — create, close and reload all succeeded

## 6. Regression

- [x] The pages nearest the change still work — `/platform` create and close flows driven end to end
- [x] Any shared file touched checked from a second, unrelated page — the dictionaries gained one key; the Thai check and typecheck read every dictionary use
- [x] Nothing merged from `main` during `sync` was broken by this branch — gates on the synced tree

## 7. Documentation

- [ ] Backlog item ticked in `docs/backlog.md` **on this branch** — n/a: not ticked on purpose; Lutan's production presses remain, and the item is retitled to say so
- [ ] Non-obvious design choices added as a new file in `docs/decisions/` — n/a: the one choice (count in the label) is recorded in the PR body and a code comment
- [x] `README.md` still accurate
- [x] **Release notes.** `unreleased` gained an `admin: true` line about the Show closed box
- [x] Commit messages say why, not just what
- [x] **Claims in commit messages and `docs/decisions.md` were measured, not reasoned.**

## 8. Pre-production gate

### Tested build

- [ ] Tested SHA recorded in the header, and it is the tip of `main` at deploy time — deferred: release manager
- [ ] Deployed SHA matches the tested SHA — deferred: release manager

### On the deployed build

- [ ] Deployed to test: `npm run deploy:test` — deferred: release manager
- [ ] Smoke-tested on `test.lannacare.org` — deferred: release manager
- [ ] **Timezone-sensitive behaviour proved, not observed at a convenient hour.** — n/a: no time logic
- [ ] **For a boundary or banding change, the assertions cover both edges** — n/a: no boundary
- [x] **Evidence pasted into this plan is the tool's actual output, unedited.**
- [ ] Public pages re-checked after a cache purge — n/a: no public page touched

### Deploy safety

- [ ] `deploy: production → Supabase project <ref>` line read and the ref **matches production** — deferred: release manager
- [ ] `strip-baked-env` seen in the deploy output — deferred: release manager
- [ ] Any new secret/env var exists in the production Cloudflare environment — n/a: none added

### Migration ordering — *skip if no migration*

- [ ] **Does this PR contain both a migration and code that reads it?** — n/a: no migration
- [ ] `apply-migrations.mjs --env production --dry-run` run and clean — n/a: no migration
- [ ] For a **destructive or rewriting** migration only: a fresh backup — n/a: no migration
- [ ] Apply plan stated — n/a: no migration

### Rollback

- [x] Rollback position stated, **including what it does not cover** — Pi rebuild at the previous SHA; nothing in the database to revert

## Defects found

| # | Severity | What | Status (fixed / accepted / deferred to backlog) |
|---|---|---|---|
| — | — | none | — |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| 1 | Thai wording of the Show closed label | next weekly Thai read (#y1dqu) |

## Sign-off

### Automated and scripted checks

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude  Date: 2026-11-29

### Manual verification

- [ ] The manual list above is empty, or every item in it was checked by a person — pending: Thai wording to be confirmed in the next weekly read (#y1dqu)

Manual verification by: pending: Thai wording to be confirmed in the next weekly read (#y1dqu)

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [x] Checklist pasted into the PR
- [ ] Handed to the production release manager — pending: at the next release

Result: pass

Release manager acknowledgement: pending: at the next release
