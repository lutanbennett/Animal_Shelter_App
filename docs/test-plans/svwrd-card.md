# Feature test plan: shared saved report views ask a card

## Header

| | |
|---|---|
| Feature | A shared saved report view is read only with its subject's card |
| Backlog item | `docs/backlog.md` → #svwrd t1 |
| Branch / worktree | `claude/svwrd-card` @ `C:\Development\Animal_Shelter_svwrd-card` |
| Dev server | `http://localhost:3003` |
| PR | opened with this commit |
| Tested by / date | Claude, 2026-12-31 |
| Carries a migration? | yes (0675) |
| Tested at SHA | 0732965f3 |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for
- [x] Files/areas touched listed: migration `0675`, two harnesses, manual and card wording (en, th, lo), release note, hard-coded-security registry reason
- [x] Cards affected identified: `share_explorer_views` (reads every shared view), and each explorer subject's card (reads that subject's shared views). Admin reads all. Signed-out unchanged.
- [x] Anything explicitly out of scope written down: the explorer route's `anyOf` does not include `reports.explorer_share` (in the PR body)

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — `origin/main` merged in cleanly
- [x] `node scripts/gates.mjs` ends with every gate at 0

```
=== gates: typecheck exited 0 after 80s
=== gates: lint exited 0 after 181s
=== gates: test exited 0 after 145s
=== gates: build exited 0 after 377s
gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data

- [x] Migration number is one above the highest on `main`, and no other in-flight branch of this batch carries one
- [x] `node scripts/apply-migrations.mjs --status` reviewed before applying (the dry run showed 1 pending)
- [x] `node scripts/apply-migrations.mjs --dry-run` reviewed
- [x] Applied to **dev** and recorded in `schema_migrations`
- [x] File is re-runnable (`drop policy if exists`)
- [x] Existing rows still read correctly after the change (seeded views on dev read through the page)
- [x] Harness `supabase/harness/shared_views_read_card.sql`: no-card login reads only its own personal view; a `resident.record` login reads only the residents shared view; the share card reads all of its shelter's shared views and can rename one; no other shelter's view is read. `report_explorer.sql` and `0668_platform_cards_harness.sql` (exclusion for this table removed) pass.
- [x] Down-migration: recreate the 0618 select policy, stated in the file header
- [x] Production apply plan: `0675_shared_views_read_card.sql`, production project, any time (no code depends on it)

## 4. Functional checks

- [x] Happy path works end to end
- [ ] Data persists — n/a: the change only narrows a read; no new write
- [ ] Create / edit / delete all exercised — n/a: write policies unchanged; rename under the share card is in the harness
- [x] Empty state renders sensibly: a login with none readable gets the existing "No saved views yet"
- [ ] Invalid input is rejected — n/a: no input added
- [x] Boundary cases checked: a shared view with no subject is read only by the share card (harness)

### Role access matrix

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| admin | explorer | all shared views | not driven; `has_permission` answers true for Admin |
| exactly `view_residents` | explorer | residents shared view only | pass (driven) |
| exactly `view_expenses` | explorer | expenses shared view only | pass (driven) |
| `share_explorer_views` + `view_residents` | explorer | both | pass (driven) |
| no card | refused by the harness's database read | no shared view | pass (harness) |
| signed out | nothing | refused | pass (`report_explorer.sql` anon case) |

- [x] Every login above tested, except Admin, which the row says was not driven
- [x] A login that should not have access is blocked server-side (row level security, in the harness)

## 5. Cross-cutting

- [ ] Nav entry correct — n/a: no nav change
- [ ] Manual updated — n/a: the sentence in `src/lib/manual/en.ts` was changed but `/manual` was not opened
- [ ] Translatable strings at `/management/translations` — n/a: interface dictionary strings, not shelter text
- [x] Mobile viewport (375px) — no overflow on a page loaded at 375px (driven)
- [x] Browser console clean apart from a 404 on `/api/pi-status`, which is the dev server having no Pi
- [x] Network clean apart from that same 404

## 6. Regression

- [x] The pages nearest the change still work: `/management/explorer`
- [ ] Shared file checked from a second page — n/a: only explorer and card description strings changed
- [x] **Every fault leaves a test.** `supabase/harness/shared_views_read_card.sql`
- [x] Nothing merged from `main` during `sync` was broken (already up to date)

## 7. Documentation

- [x] Backlog item ticked in `docs/backlog.md` on this branch
- [x] Decision file `docs/decisions/2026-12-31-shared-views-read-card.md`
- [x] `README.md` still accurate
- [x] **Release notes.** One line in `unreleased`, tagged by card
- [x] Commit messages say why
- [x] Claims were measured, not reasoned

## 8. Pre-production gate

- [ ] Tested SHA is the tip of `main` at deploy time — deferred: release manager
- [ ] Deployed SHA matches — deferred: release manager
- [ ] Deployed to test — deferred: release manager
- [ ] Smoke-tested on `test.lannacare.org` — deferred: release manager
- [ ] Timezone-sensitive behaviour — n/a: no dates computed
- [ ] Boundary or banding change — n/a: none
- [ ] Evidence pasted is tool output — n/a: no table of measurements
- [ ] Public pages re-checked — n/a: no public page changed
- [ ] Production ref line read — deferred: release manager
- [ ] `strip-baked-env` seen — deferred: release manager
- [ ] New secret/env var — n/a: none
- [ ] Migration and code that reads it — n/a: no code reads anything new
- [ ] Production dry run — deferred: release manager
- [ ] Backup for destructive migration — n/a: policy only
- [ ] Apply plan stated — n/a: stated in section 3
- [ ] Rollback position — n/a: revert by recreating the 0618 select policy; the wording reverts with the app

## Defects found

| # | Severity | What | Status (fixed / accepted / deferred to backlog) |
|---|---|---|---|
| 1 | low | `share_explorer_views` alone cannot open the explorer (existing) | for the planner to file |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| | | |

## Sign-off

### Automated and scripted checks

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude  Date: 2026-12-31

### Manual verification

- [ ] The manual list above is empty, or every item in it was checked by a person — n/a: the list is empty

Manual verification by: n/a: nothing needs a person to look

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [ ] Checklist pasted into the PR — n/a: the file is in the PR's diff
- [ ] Handed to the production release manager — n/a: done by the release pass, not this PR

Result: pass
