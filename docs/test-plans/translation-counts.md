# Feature test plan

## Header

| | |
|---|---|
| Feature | translation-counts |
| Backlog item | `docs/backlog.md` → #lblsh (t2, t6, t7), #rvhub t4 |
| Branch / worktree | `claude/translation-counts` @ `C:\Development\Animal_Shelter_translation-counts` |
| Dev server | `node scripts/worktree.mjs dev` → `http://localhost:3007` |
| PR | see the PR |
| Tested by / date | Claude, 2026-12-21 |
| Carries a migration? | yes (0591, dev only) |
| Tested at SHA | 249fff2ba |

## 1. Scope and risk

- [x] One sentence: the Translations page shows only this shelter's words, and its counts equal What is waiting's
- [x] Touched: `supabase/migrations/0591`, `src/app/management/translations/TranslationQueue.tsx`, `src/lib/releases.ts`, one harness, decision file, tasks
- [x] Card affected: `translations` (view and manage); Admin sees the same through the Admin bypass; signed-out public unaffected
- [x] Out of scope: how a translation is made or approved, the third language, production, the bills list, dates

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — `origin/main` merged in cleanly
- [x] `node scripts/gates.mjs` all four gates exit 0

```
=== gates: typecheck exited 0 after 64s
=== gates: lint exited 0 after 120s
=== gates: test exited 0 after 100s
=== gates: build exited 0 after 200s
gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data

- [x] Migration 0591 is one above the highest on `main` (0590); no other stream in the batch carries one
- [x] `--status` reviewed before applying
- [x] `--dry-run` reviewed (ok)
- [x] Applied to dev and recorded in `schema_migrations`
- [x] Re-runnable (`create or replace`, `drop function if exists`)
- [x] Existing rows read correctly: the label page returned 1003 rows for the shelter, down from 1264 before, and the read-only check prints that no row belongs to another shelter
- [x] Harness `supabase/harness/translation_counts_harness.sql`: login holding only the translations card of shelter A, claims set with role=authenticated; asserts no row of another shelter, and page counts equal What is waiting's for missing, proposed and stale before and after approving a proposed label
- [ ] Down-migration — n/a: re-creating the two functions from 0509 and 0585 undoes it; `label_translations_for` had no callers
- [ ] Production apply plan — pending: apply 0591 to production before the deploy that ships this release (dependent t3 on #lblsh)

## 4. Functional checks

- [x] Happy path: Translations page loads in English, Waiting lists a machine-drafted prose text with its "Draft — not yet approved" badge (screenshot looked at, desktop and 390 px)
- [ ] Data persists — n/a: nothing new is written by this change
- [ ] Create / edit / delete — n/a: approve and propose paths are unchanged; approve_label_th was exercised in the harness
- [x] Empty state: a shelter with no rows reads zero in the harness
- [ ] Invalid input — n/a: no new input
- [ ] Boundary cases — n/a: no new input; shelter-less rows (features) stay visible

### Role access matrix

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| exactly `translations` | /management/translations | own shelter's rows only | pass (page, harness) |
| admin | same | unchanged | n/a: Admin bypass untouched |
| signed out | n/a | refused | n/a: no change to the gate |

- [x] Login holding only the card tested
- [ ] Blocked server-side — n/a: the function's own permission check is unchanged

## 5. Cross-cutting

- [ ] Nav — n/a: no nav change
- [ ] Manual — n/a: no word on the screen changed
- [x] Translatable strings: no new strings
- [x] Mobile viewport (390 px): looked at, no overflow
- [ ] Browser console — pending: not read; the dev page twice showed "canceling statement due to statement timeout" from the prose queue view under machine load
- [ ] Network — pending: as above

## 6. Regression

- [x] Pages checked: /management/translations in English (desktop, 390 px) and Thai (desktop)
- [ ] Shared file — n/a: no shared file touched except releases.ts
- [x] Fault leaves a test: `supabase/harness/translation_counts_harness.sql`
- [x] Nothing merged from `main` during `sync` was broken

## 7. Documentation

- [x] Backlog tasks ticked in `docs/backlog-tasks.json` (#lblsh t2 t6 t7, #rvhub t4)
- [x] Decision file `docs/decisions/2026-12-21-translation-counts.md`
- [x] `README.md` still accurate
- [x] **Release notes.** A shelter user would notice: `unreleased` in `src/lib/releases.ts` gained a line tagged `translations`. The production apply of 0591 is the ordinary release step (migrations before the deploy), not a hand step outstanding
- [x] Commit messages say why
- [x] Claims were measured: counts from the harness and the read-only check, timing from a rolled-back timer

## 8. Pre-production gate

### Tested build

- [ ] Tested SHA — deferred: release manager
- [ ] Deployed SHA — deferred: release manager

### On the deployed build

- [ ] Deployed to test — deferred: release manager
- [ ] Smoke-tested — deferred: release manager
- [ ] Timezone-sensitive behaviour — n/a: no dates involved
- [ ] Boundary or banding — n/a: no threshold change
- [ ] Evidence pasted is the tool's output — n/a: gates block pasted as printed
- [ ] Public pages — n/a: no public page touched

### Deploy safety

- [ ] Production ref line — deferred: release manager
- [ ] strip-baked-env — deferred: release manager
- [ ] New secrets — n/a: none

### Migration ordering

- [ ] Migration and reading code together — deferred: apply 0591 to production before the deploy; the page still works on the old function
- [ ] Production dry-run — deferred: release manager
- [ ] Backup — n/a: replaces two functions and drops one, no data rewritten
- [ ] Apply plan — deferred: release manager applies 0591 to production before the deploy

### Rollback

- [ ] Rollback — deferred: release manager; re-creating the functions from 0509 and 0585 reverses it

## Defects found

| # | Severity | What | Status |
|---|---|---|---|
| 1 | low | The prose queue view (`translation_queue`) takes 2 to 6 s on dev under load and the page sometimes shows a statement timeout; not touched here | deferred to backlog (for the planner to file) |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| 1 | Press Save & approve on one label and one prose text and watch both counts fall by one | dev, /management/translations and What is waiting |

## Sign-off

### Automated and scripted checks

- [x] Everything that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude  Date: 2026-12-21

### Manual verification

- [ ] The manual list above is empty, or every item in it was checked by a person — pending: one approve press on dev

Manual verification by: pending: the approve press in the list above

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [ ] Checklist pasted into the PR — n/a: the file is in the PR
- [ ] Handed to the release manager — n/a: the release manager reads it at the release

Result: pass with accepted defects

Release manager acknowledgement: pending: release manager
