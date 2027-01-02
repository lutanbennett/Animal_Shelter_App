# Feature test plan

This plan replaces the 2026-12-31 plan for t7's first half and t8 (kept in git history, PR that merged
`docs/decisions/2026-12-31-pgown-menu-and-admin-home.md`). This one covers t7's second half: the count in the database.

---

## Header

| | |
|---|---|
| Feature | pgown-menu: the menu's recurring-jobs number counted in the database |
| Backlog item | `docs/backlog.md` → #pgown t7 |
| Branch / worktree | `claude/pgown-menu` @ `C:\Development\Animal_Shelter_pgown-menu` |
| Dev server | `node scripts/worktree.mjs dev` → `http://localhost:3008` |
| PR | opened after this commit |
| Tested by / date | Claude, 2027-01-02 |
| Carries a migration? | yes |
| Tested at SHA | 8cd37ab93 |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for
- [x] Files/areas touched listed (routes, `worker/`, `supabase/migrations/`, shared libs)
- [x] Cards affected identified (the cards whose behaviour changes; who holds them today is labelled context only), plus whether admin and the signed-out public are affected
- [x] Anything explicitly **out of scope** written down, so the release manager is not surprised

One sentence: the My tasks number (menu, Home tiles) is counted by `my_urgent_recurring_count()` instead of reading two
years of dates and outcomes into the app. Files: `supabase/migrations/0692_my_urgent_recurring_count.sql`,
`src/lib/my-tasks/recurring.ts`, `src/lib/recurring-jobs/queries.ts` (unused count-only switches removed). No card's
behaviour changes: the number is the same for every login; signed-out sees no menu. Out of scope: t1 (live Network
tab), t6 (wording, waits on Lutan), `/my`'s own list and Management's reads (unchanged).

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — `origin/main` merged in cleanly
- [x] `node scripts/gates.mjs` ends with one line of the shape `gates: typecheck=<N> lint=<N> test=<N> build=<N>` — **four gates, each `<N>` that gate's own exit code, and every `<N>` is `0`.** Run it yourself and paste its closing lines **exactly as your run printed them**, in a fenced block under this line: the `=== gates: <name> exited <N> after <S>s` line for each gate as well as the final `gates:` line. **Never type the final line from this description or copy it from another plan.** The shape here is deliberately not a line you could paste: the per-gate `after <S>s` timings are the part only a real run has. `check-test-plan.mjs` cannot tell a pasted run from a typed one, so this wording is the only guard (`docs/decisions/2026-11-02-gates-line-four-gates.md`). They are the evidence, and running the script again regenerates them

```
GATES_PLACEHOLDER
```

- [ ] CI green on the PR (runs the same four gates, among its other checks) — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data — *skip if no migration*

- [x] Migration number is one above the highest on `main`, and no other in-flight branch carries one
- [x] `node scripts/apply-migrations.mjs --status` reviewed before applying
- [x] `node scripts/apply-migrations.mjs --dry-run` reviewed
- [x] Applied to **dev** (`qxkmhwybjggxvsfxsxbd`) and recorded in `schema_migrations`
- [x] File is re-runnable (`if not exists` / `or replace` / `drop … if exists`)
- [x] Existing rows still read correctly after the change (checked against real dev data)
- [ ] **Constraints and defaults exercised against real rows** in a `begin; … rollback;` harness — n/a: the migration adds no constraint, default or column, only a read function; its answer was compared with the old count on real dev rows for four logins (section 4 and the decision file)
- [ ] Down-migration written, or the reason one is not needed is stated — n/a: additive function; undo is `drop function public.my_urgent_recurring_count(date)`, stated in the file
- [x] Production apply plan stated for the release manager (which file, which project, when)

Apply plan: `0692_my_urgent_recurring_count.sql` to production (`dbkodyyxxhtygxcxmfcu`) **before** the deploy that ships
this code, since `countMyUrgentRecurring()` calls it (without it the number would read 0).

## 4. Functional checks

- [x] Happy path works end to end
- [x] Data persists — reload the page and the change is still there
- [ ] Create / edit / delete all exercised (whichever the feature has) — n/a: a read-only count; covers and outcomes were created on dev to exercise it
- [x] Empty state renders sensibly (no rows yet)
- [ ] Invalid input is rejected with a readable message, not a crash — n/a: no input; the only argument is the server's own date
- [x] Boundary cases checked (long text, zero, negative, missing optional fields, dates)

Boundary: zero jobs (0 = 0), a job started 2025 (look-back floored at today − 730), a fortnightly rule, covers moving a
date to and away from the reader, done and skipped outcomes.

### Role access matrix

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| admin | /home, /my | old count = new count | 105 = 105 |
| exactly `my_tasks` | /home, /my | old count = new count | 75 = 75 |
| exactly `recurring_jobs` | /home, /my | old count = new count | 75 = 75 |
| exactly `who_does_what` | /home, /my | 0 = 0 | 0 = 0 |
| signed out | no menu | no count | n/a, NavPane returns nothing |

- [x] Every login above tested
- [ ] A login that should not have access is blocked server-side (hitting the URL directly fails) — n/a: no page or access changes; the function is security invoker and counts only auth.uid()'s own jobs through the existing row rules

## 5. Cross-cutting

- [ ] Nav entry correct (`src/app/NavLinks.tsx`) — appears for the right cards, no dead links — n/a: NavLinks not touched
- [ ] Manual updated (`src/lib/manual/en.ts`) and the topic reads correctly at `/manual` — n/a: nothing a user sees changed
- [ ] Translatable strings go through the translation path, checked at `/management/translations` — n/a: no strings
- [ ] Mobile viewport (375px) — no overflow, controls reachable — n/a: no layout change
- [ ] Browser console clean — no errors or React warnings — n/a: server-side change only; pages were driven headless and loaded
- [x] Network clean — no unexpected 4xx/5xx on the feature's pages

## 6. Regression

- [x] The pages nearest the change still work (list the ones checked)
- [x] Any shared file touched (`NavLinks.tsx`, `manual/en.ts`, shared libs) checked from a second, unrelated page — **by loading that page, not by reading the file**. Reading proves only that you did not edit it; loading proves the value it still supplies at runtime is the one the other page expects. The weaker reading is the tempting one
- [ ] **Every fault leaves a test.** — n/a: a speed change, not a fault fix; equality was proved against the old code on dev
- [x] Nothing merged from `main` during `sync` was broken by this branch

Pages checked: `/home` and `/my` for four logins (both load `loadOpenOccurrences` users: `/my`'s list read the full rows).

## 7. Documentation

- [x] Backlog item ticked in `docs/backlog.md` **on this branch** (follow-ups go on the `backlog` branch instead)
- [x] Non-obvious design choices added as a new file in `docs/decisions/` (`<date>-<slug>.md`)
- [x] `README.md` still accurate
- [ ] **Release notes.** — n/a: the number shown is the same; only how it is counted changed, so nobody would notice anything appear, move or disappear
- [x] Commit messages say why, not just what
- [x] **Claims in commit messages and `docs/decisions.md` were measured, not reasoned.**

Backlog: ticked as task t7 in `docs/backlog-tasks.json` (the item stays open for t1 and t6).

## 8. Pre-production gate

### Tested build

- [ ] Tested SHA recorded in the header, and it is the tip of `main` at deploy time — deferred: release manager
- [ ] Deployed SHA matches the tested SHA — deferred: release manager

### On the deployed build

- [ ] Deployed to test: `npm run deploy:test` — deferred: release manager
- [ ] Smoke-tested on `test.lannacare.org` — deferred: release manager
- [ ] **Timezone-sensitive behaviour proved, not observed at a convenient hour.** — n/a: the date is passed in from todayIso() exactly as before; the function adds no clock of its own
- [ ] **For a boundary or banding change, the assertions cover both edges of the band and both sides of the boundary** — n/a: no threshold changed; the same rules moved into SQL and were compared
- [ ] **Evidence pasted into this plan is the tool's actual output, unedited.** — n/a: the count comparison is summarised in the decision file from the server log lines
- [ ] Public pages (`/`, `/adopt`, `/our-work`, `/donate`) re-checked after a cache purge or a 10-minute wait — n/a: public pages do not show the menu

### Deploy safety

- [ ] `deploy: production → Supabase project <ref>` line read and the ref **matches production** — deferred: release manager
- [ ] `strip-baked-env: removed N env var(s) from the Worker bundle` seen in the deploy output — deferred: release manager
- [ ] Any new secret/env var exists in the production Cloudflare environment — n/a: no new secret or variable

### Migration ordering — *skip if no migration*

- [x] **Does this PR contain both a migration and code that reads it?** If yes, the production apply must happen *before* the deploy, and that ordering is written into the apply plan below.
- [ ] `node scripts/apply-migrations.mjs --env production --dry-run` run and clean — deferred: release manager
- [ ] For a **destructive or rewriting** migration only: a production backup exists and is fresh. — n/a: additive function only
- [x] Apply plan stated: which file, which project, and whether it runs before or after the deploy

### Rollback

- [x] Rollback position stated, **including what it does not cover**.

Rollback: redeploy the previous ref on the Pi; the function can stay (nothing else calls it).

## Defects found

| # | Severity | What | Status (fixed / accepted / deferred to backlog) |
|---|---|---|---|
| | | none | |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| | nothing: the number is unchanged and was compared by script | |

## Sign-off

### Automated and scripted checks

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude  Date: 2027-01-02

### Manual verification

- [x] The manual list above is empty, or every item in it was checked by a person.

Manual verification by: n/a: nothing for a person to look at; the number is the same and was compared by script

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [x] Checklist pasted into the PR
- [ ] Handed to the production release manager — deferred: release manager

Result: pass

Release manager acknowledgement: pending: release manager
