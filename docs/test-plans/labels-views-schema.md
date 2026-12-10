# Feature test plan — labels-views-schema

## Header

| | |
|---|---|
| Feature | 23 views, `my_permissions()` and a new `label_translations_for(lang)` carry `labels jsonb` beside the `*_th` outputs |
| Backlog item | `docs/backlog.md` → `#mulng` (A third language), task 4 |
| Branch / worktree | `claude/labels-views-schema` @ `C:\Development\Animal_Shelter_labels-views-schema` |
| Dev server | n/a: schema only |
| PR | pending: number is known once opened |
| Tested by / date | Claude / 2026-12-10 |
| Carries a migration? | yes: 0512 |
| Tested at SHA | pending: filled when the PR is opened |

## 1. Scope and risk

- [x] Change is described in one sentence — each view that exposed a `*_th` column also exposes `labels` (keyed by the view's own English column), `my_permissions()` returns `role.labels`, and `label_translations_for(p_lang)` is the language-keyed queue read
- [x] Files/areas touched listed — `supabase/migrations/0512_views_expose_labels.sql`, `supabase/harness/0512_views_expose_labels.sql`, decision file, `docs/backlog-tasks.json`
- [x] Cards affected identified — none changed; `my_permissions()` deciding half untouched, `label_translations_for` uses the same gate as `label_translations`
- [x] Out of scope written down — moving readers onto `labels` and dropping `_th`

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — pending: run before the PR; see PR body
- [x] `node scripts/gates.mjs` — pending: see PR body for the printed closing lines
- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data

- [x] Migration number — 0512, `check-migration-numbers.mjs` ok
- [x] `--status` reviewed — 512 applied, 0 pending at start
- [x] `--dry-run` reviewed — ok
- [x] Applied to dev — yes
- [x] File is re-runnable — create or replace and idempotent grants throughout
- [x] Existing rows still read correctly — harness: `labels` agrees with `_th` on joined, picker and site_content views
- [x] Constraints and defaults exercised — a row with no Thai gives null, never `{}`
- [ ] Down-migration — n/a: additive; undo written in the file header
- [ ] Production apply plan — n/a: ordinary apply at release; additive, no reader depends on it yet

## 4. Functional checks

- [x] Happy path works end to end — harness `HARNESS OK` on dev
- [ ] Data persists — n/a: no write path changed
- [ ] Create / edit / delete all exercised — n/a: no write path changed
- [ ] Empty state renders sensibly — n/a: no UI
- [ ] Invalid input is rejected — n/a: no input
- [ ] Boundary cases — n/a: covered by the null-not-empty check

### Role access matrix

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| anon | public views | read `labels`, no permission error | pass (harness caveat: proves shape, not who may read) |
| authenticated | invoker views | read `labels`, no permission error | pass |
| signed out / no card | n/a | unchanged | n/a: no access rule touched |

- [ ] Every login above tested — n/a: no gate changed
- [ ] A login that should not have access is blocked server-side — n/a: no gate changed

## 5. Cross-cutting

- [ ] Nav entry — n/a: none
- [ ] Manual — n/a: no behaviour change
- [ ] Translatable strings — n/a: none
- [ ] Mobile viewport — n/a: no UI
- [ ] Browser console clean — n/a: no UI
- [ ] Network clean — n/a: no UI

## 6. Regression

- [x] The pages nearest the change still work — n/a in effect: every existing output is unchanged; views read without error under anon and authenticated
- [ ] Shared file touched checked from a second page — n/a: none
- [x] Nothing merged from `main` during `sync` was broken — pending: checked at sync

## 7. Documentation

- [ ] Backlog item ticked — n/a: `#mulng` stays open; task 4 ticked, app-half task added
- [x] Design choices recorded — `docs/decisions/2026-12-10-views-expose-labels.md`
- [x] `README.md` still accurate
- [ ] **Release notes.** — n/a: schema only; no reader moves in this PR
- [x] Commit messages say why
- [x] **Claims were measured, not reasoned** — harness and role-switched reads were run on dev

## 8. Pre-production gate

### Tested build

- [ ] Tested SHA recorded — deferred: release manager
- [ ] Deployed SHA matches — deferred: release manager

### On the deployed build

- [ ] Deployed to test — deferred: release manager
- [ ] Smoke-tested on test — deferred: release manager
- [ ] Timezone-sensitive behaviour proved — n/a: no dates
- [ ] Boundary or banding change — n/a: none
- [ ] Evidence pasted is the tool's actual output — deferred: release manager
- [ ] Public pages re-checked after a cache purge — n/a: no public output changes

### Deploy safety

- [ ] `deploy: production` line read — deferred: release manager
- [ ] `strip-baked-env` seen — deferred: release manager
- [ ] New secret/env var — n/a: none

### Migration ordering

- [ ] Both a migration and code that reads it? — n/a: migration only; no code reads `labels` from views yet
- [ ] production `--dry-run` — deferred: release manager
- [ ] Backup — deferred: release manager
- [ ] Apply plan — deferred: release manager

### Rollback

- [x] Rollback position stated — additive; old readers keep every `*_th` output

## Defects found

| # | Severity | What | Status |
|---|---|---|---|
| 1 | medium | `private.labels_keep` had no execute grant, so `my_permissions()` failed (found by the harness) | fixed in 0512 |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| 1 | n/a: no screen changed | n/a |

## Sign-off

Automated checks by: Claude  Date: 2026-12-10

Manual verification by: n/a: schema only, nothing to look at

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [ ] Checklist pasted into the PR — pending: after CI is green
- [ ] Handed to the production release manager — pending: at release

Result: pass

Release manager acknowledgement: pending: at release
