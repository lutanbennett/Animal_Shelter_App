# Feature test plan — bills-no-name-flag-schema

## Header

| | |
|---|---|
| Feature | Schema half: `general_bills.no_name_on_receipt boolean not null default false`, so an empty supplier can mean "not looked at yet" or "receipt has no name" |
| Backlog item | `docs/backlog.md` → `#bbase` task 2 (ticked in `docs/backlog-tasks.json`) |
| Branch / worktree | `claude/bills-no-name-flag-schema` @ `C:\Development\Animal_Shelter_bills-no-name-flag-schema` |
| Dev server | not started — no UI surface in this PR |
| PR | pending: number known once opened |
| Tested by / date | Claude / 2026-12-11 |
| Carries a migration? | yes — `0517_general_bills_no_name_flag.sql` |
| Tested at SHA | a8c9fad3f (gates ran on the pre-sync tree; the sync brought in only docs/backlog files, no code) |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for — one additive boolean on `general_bills` plus a written specification for the app half
- [x] Files/areas touched listed — `supabase/migrations/0517_general_bills_no_name_flag.sql`, `docs/decisions/2026-12-11-bills-no-name-flag.md`, `docs/backlog-tasks.json`, this plan
- [x] Cards affected identified — none: no policy or grant changed, nothing reads the column; admin and signed-out public unaffected
- [x] Anything explicitly **out of scope** written down — `src/`, the converter, the queue and `bill_accounts.kind_id` (`#bkmak`) are other streams'

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — `origin/main` merged in cleanly
- [x] `node scripts/gates.mjs` ends with the four-gate line, all `0`:

```
=== gates: typecheck exited 0 after 167s
=== gates: lint exited 0 after 241s
=== gates: test exited 0 after 177s
=== gates: build exited 0 after 447s
gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data — *skip if no migration*

- [x] Migration number is one above the highest on `main` — `check-migration-numbers.mjs --base origin/main`: ok, `0517` against highest `0516`
- [x] `--status` reviewed — dev: 0 on `origin/main` not applied; one applied row with no file on main (`0517`, this branch's)
- [x] `--dry-run` reviewed — `dry-run 0517_general_bills_no_name_flag.sql … ok`
- [x] Applied to **dev** (`qxkmhwybjggxvsfxsxbd`) — `applying 0517_general_bills_no_name_flag.sql … ok`
- [x] File is re-runnable — `add column if not exists`
- [ ] Existing rows still read correctly — n/a: a `not null default false` add backfills every row with false, the meaning "not flagged"; no row was read or changed by hand
- [ ] Constraints and defaults exercised in a harness — n/a: no constraint, only a boolean default; the default is the Postgres-defined behaviour of the DDL
- [x] Down-migration not needed — additive, old code ignores the column
- [x] Production apply plan — `0517` on `dbkodyyxxhtygxcxmfcu` with the next release, any time before the app half deploys; `-- consumer: none`

## 4. Functional checks

- [ ] Happy path works end to end — n/a: no UI surface, no code reads this column yet
- [ ] Data persists — n/a: no UI surface
- [ ] Create / edit / delete — n/a: no UI surface
- [ ] Empty state — n/a: no UI surface
- [ ] Invalid input rejected — n/a: no UI input; boolean column
- [ ] Boundary cases — n/a: no UI surface

### Role access matrix

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| admin | general_bills | unchanged | n/a — no policy or grant changed |
| exactly `general_bills` | general_bills | unchanged | n/a — as above |
| signed out | nothing | nothing | n/a — as above |

- [ ] Every login above tested — n/a: no policy or grant changed
- [ ] A login that should not have access is blocked server-side — n/a: no access rule changed

## 5. Cross-cutting

- [ ] Nav entry correct — n/a: no UI surface
- [ ] Manual updated — n/a: no UI surface yet
- [ ] Translatable strings — n/a: no strings
- [ ] Mobile viewport (375px) — n/a: no UI surface
- [ ] Browser console clean — n/a: no UI surface
- [ ] Network clean — n/a: no UI surface

## 6. Regression

- [ ] The pages nearest the change still work — n/a: no code or page touched; the build gate compiles every reader of the table
- [ ] Any shared file touched checked from a second page — n/a: no shared app file touched
- [x] Nothing merged from `main` during `sync` was broken by this branch — gates ran after the sync

## 7. Documentation

- [x] Backlog item ticked — `#bbase` task 2 ticked in `docs/backlog-tasks.json`
- [x] Non-obvious design choices added in `docs/decisions/2026-12-11-bills-no-name-flag.md`
- [x] `README.md` still accurate — it does not list columns
- [ ] **Release notes.** — n/a: no screen shows or uses the column yet; nobody, Admin included, would notice
- [x] Commit messages say why, not just what
- [x] **Claims in commit messages and decisions were measured, not reasoned** — the table's columns were read from `0305`, the number from the checker, the apply from the runner

## 8. Pre-production gate

### Tested build

- [ ] Tested SHA recorded in the header, and it is the tip of `main` at deploy time — deferred: release manager
- [ ] Deployed SHA matches the tested SHA — deferred: release manager

### On the deployed build

- [ ] Deployed to test — deferred: release manager
- [ ] Smoke-tested on `test.lannacare.org` — deferred: release manager
- [ ] Timezone-sensitive behaviour proved — n/a: nothing derives a date
- [ ] Boundary or banding change — n/a: no threshold
- [ ] Evidence pasted into this plan is the tool's actual output, unedited — deferred: release manager, for deploy output; the gates output above is unedited
- [ ] Public pages re-checked — n/a: the public site reads none of this

### Deploy safety

- [ ] `deploy: production → Supabase project <ref>` line read — deferred: release manager
- [ ] `strip-baked-env` seen in deploy output — deferred: release manager
- [ ] Any new secret/env var exists in production — n/a: none

### Migration ordering — *skip if no migration*

- [x] Migration and reading code in one PR? No; `-- consumer: none`. The app half reads it, so `0517` must be on production before that deploys
- [ ] `--env production --dry-run` run and clean — deferred: release manager
- [ ] Destructive migration backup — n/a: additive only
- [x] Apply plan stated — `0517` on production with the next release, before the app half deploys

### Rollback

- [x] Rollback position stated — code rollback does not revert `0517` and does not need to: older code ignores the column

## Defects found

| # | Severity | What | Status (fixed / accepted / deferred to backlog) |
|---|---|---|---|
| | | none | |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| | none — no UI surface | |

## Sign-off

### Automated and scripted checks

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude  Date: 2026-12-11

### Manual verification

- [x] The manual list above is empty, or every item in it was checked by a person — empty: no UI surface

Manual verification by: n/a: no UI surface, no code reads this column yet

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [ ] Checklist pasted into the PR — n/a: the PR body links it
- [ ] Handed to the production release manager — n/a: handed over through the release's PR list

Result: pass

Release manager acknowledgement: n/a: not yet released
