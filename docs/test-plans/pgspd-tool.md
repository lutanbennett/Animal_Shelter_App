# Feature test plan

## Header

| | |
|---|---|
| Feature | pgspd-tool: LCP and INP in the page-timing tool, over-target figures marked |
| Backlog item | `docs/backlog.md` → #pgspd, task t1 |
| Branch / worktree | `claude/pgspd-tool` @ `C:\Development\Animal_Shelter_pgspd-tool` |
| Dev server | `node scripts/worktree.mjs dev` → `http://localhost:3007` |
| PR | opened after this commit |
| Tested by / date | Claude, 2027-01-02 |
| Carries a migration? | no |
| Tested at SHA | 4683386f8 |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for
- [x] Files/areas touched listed (routes, `worker/`, `supabase/migrations/`, shared libs)
- [x] Cards affected identified (the cards whose behaviour changes; who holds them today is labelled context only), plus whether admin and the signed-out public are affected
- [x] Anything explicitly **out of scope** written down, so the release manager is not surprised

Sentence: `scripts/time-pages.mjs` now measures main content on screen (LCP, buffered PerformanceObserver) and response to a tap (INP, event-timing observer, one safe press per page), grades five figures against good/poor targets (`*` over good, `**` over poor), ranks worst first and lists pages that could not be opened, and proves its GET-only block with a POST at the start of each login. Files: `scripts/time-pages.mjs`, `docs/backlog-tasks.json`, this plan. No card's behaviour changes; no app code. Out of scope: t2 (the test-site run), pages off the menu (not in the way of this task; noted in the PR).

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — `origin/main` merged in cleanly
- [x] `node scripts/gates.mjs` ends with one line of the shape `gates: typecheck=<N> lint=<N> test=<N> build=<N>` — **four gates, each `<N>` that gate's own exit code, and every `<N>` is `0`** (typecheck and build are skipped by gates.mjs itself: only a top-level script and docs changed).** Run it yourself and paste its closing lines **exactly as your run printed them**, in a fenced block under this line

```
=== gates: typecheck SKIPPED — no changed path is TypeScript (--all forces it)
=== gates: lint — npm run lint
=== gates: lint exited 0 after 504s
=== gates: test — npm test
=== gates: test exited 0 after 258s
=== gates: build SKIPPED — no changed path is read by next build (only documents, CI config or top-level scripts changed) (--all forces it)
gates: typecheck=skipped lint=0 test=0 build=skipped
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

- [x] Happy path works end to end
- [ ] Data persists — n/a: read-only tool, it saves nothing
- [ ] Create / edit / delete all exercised — n/a: the tool creates only dev-signin's throwaway logins, removed at the end as before
- [x] Empty state renders sensibly (no rows yet)
- [ ] Invalid input is rejected with a readable message, not a crash — n/a: no new options were added
- [x] Boundary cases checked (long text, zero, negative, missing optional fields, dates)

Happy path: two runs on dev, port 3007, cards `view_residents` and `enclosures`, 13 pages, figures in the PR. Empty state: the filters table prints empty with `--filters 0`. Boundary: a page with no safe control reads `not measured`, a value exactly on a target is not marked (`>` not `>=`), a failed press reads `(press failed)` and no figure.

### Role access matrix

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| exactly `view_residents` | its menu pages | timed | 13 pages timed |
| exactly `enclosures` | its menu pages | timed | 4 pages timed |

- [x] Every login above tested
- [ ] A login that should not have access is blocked server-side — n/a: a measuring tool, it grants and checks no access

## 5. Cross-cutting

- [ ] Nav entry correct — n/a: no app change
- [ ] Manual updated — n/a: no app change; the tool's own usage header is updated
- [ ] Translatable strings go through the translation path — n/a: no app change
- [ ] Mobile viewport (375px) — n/a: no app change; phone size is t2's
- [ ] Browser console clean — n/a: no app change
- [ ] Network clean — n/a: no app change

## 6. Regression

- [x] The pages nearest the change still work (list the ones checked)
- [ ] Any shared file touched checked from a second, unrelated page — n/a: no shared app file touched
- [ ] **Every fault leaves a test.** — n/a: this adds measurements and fixes no fault
- [x] Nothing merged from `main` during `sync` was broken by this branch

The existing columns (first byte, server done, usable, first paint, jump, sizes) still print in both runs; `--from` reprints a saved run.

## 7. Documentation

- [ ] Backlog item ticked in `docs/backlog.md` — n/a: only task t1 is done; the item stays open for t2 to t4, t1 ticked in `docs/backlog-tasks.json`
- [ ] Non-obvious design choices added as a new file in `docs/decisions/` — n/a: the choices (which controls are safe, ranking order) are written in the tool's header comment and the PR
- [x] `README.md` still accurate
- [ ] **Release notes.** — n/a: a developer script; no shelter user or Admin sees any change
- [x] Commit messages say why, not just what
- [x] **Claims in commit messages and `docs/decisions.md` were measured, not reasoned.**

## 8. Pre-production gate

### Tested build

- [ ] Tested SHA recorded in the header, and it is the tip of `main` at deploy time — deferred: release manager
- [ ] Deployed SHA matches the tested SHA — deferred: release manager

### On the deployed build

- [ ] Deployed to test — n/a: a script; nothing is deployed
- [ ] Smoke-tested on `test.lannacare.org` — n/a: running it on the test site is t2
- [ ] **Timezone-sensitive behaviour proved** — n/a: nothing derives a date
- [ ] **For a boundary or banding change, the assertions cover both edges** — n/a: grades checked by reading the run: values below, between and above both targets appear in it
- [ ] **Evidence pasted into this plan is the tool's actual output, unedited.** — n/a: the run output is in the PR body, unedited apart from cutting columns to width
- [ ] Public pages re-checked after a cache purge — n/a: no public page change

### Deploy safety

- [ ] `deploy: production → Supabase project <ref>` line read — n/a: not deployed
- [ ] `strip-baked-env` seen in the deploy output — n/a: not deployed
- [ ] Any new secret/env var exists in production — n/a: none added

### Migration ordering — *skip if no migration*

- [ ] Both a migration and code that reads it — n/a: no migration
- [ ] Production dry-run — n/a: no migration
- [ ] Fresh backup for a destructive migration — n/a: no migration
- [ ] Apply plan stated — n/a: no migration

### Rollback

- [ ] Rollback position stated — n/a: a script; revert the commit

## Defects found

| # | Severity | What | Status (fixed / accepted / deferred to backlog) |
|---|---|---|---|
| 1 | low | First run pressed the header menu on every page and labelled it with the login's text | fixed: body controls first, labelled by kind only |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| | none | |

## Sign-off

### Automated and scripted checks

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude  Date: 2027-01-02

### Manual verification

- [x] The manual list above is empty, or every item in it was checked by a person

Manual verification by: n/a: a developer script with nothing for a person to look at

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [x] Checklist pasted into the PR
- [ ] Handed to the production release manager — pending: the release manager reads it before the next deploy

Result: pass

Release manager acknowledgement: pending: release manager
