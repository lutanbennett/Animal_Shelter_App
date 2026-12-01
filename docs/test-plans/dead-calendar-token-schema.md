# Feature test plan — dead-calendar-token-schema

## Header

| | |
|---|---|
| Feature | Schema half of #9mln7: `calendar_sync_state.dead_alerted_at`, the calendar poll's "already told them" stamp |
| Backlog item | `docs/backlog.md` → `#9mln7` (left open: the app half, `claude/dead-calendar-token`, ticks it) |
| Branch / worktree | `claude/dead-calendar-token-schema` @ `C:\Development\Animal_Shelter_dead-calendar-token-schema` |
| Dev server | not started — no UI surface in this PR |
| PR | opened from this commit |
| Tested by / date | Claude / 2026-12-01 |
| Carries a migration? | yes — `0459_calendar_poll_dead_alerted_at.sql` |
| Tested at SHA | `d57bf7bd0` |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for — one nullable timestamp on the poll's own row, so the app half can mail once when a calendar sign-in dies, as Drive does with `dead_alerted_at` (0404)
- [x] Files/areas touched listed — `supabase/migrations/0459_calendar_poll_dead_alerted_at.sql`, this plan
- [x] Cards affected identified — none: the table is service-role only (0232) and no grant or policy changes; admin and the signed-out public see nothing new
- [x] Anything explicitly **out of scope** written down — the mail, the check and the decision file are the app half (`claude/dead-calendar-token`)

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — branched from `origin/main` `408d6ec55` minutes before the gates ran; nothing new on `main` to merge
- [x] `node scripts/gates.mjs` ends with the four-gate line, every code `0`:

```
=== gates: typecheck exited 0 after 104s
=== gates: lint exited 0 after 380s
=== gates: test exited 0 after 95s
=== gates: build exited 0 after 334s

gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data — *skip if no migration*

- [x] Migration number is one above the highest on `main`, and no other in-flight branch carries one — `check-migration-numbers.mjs`: ok, `0459` against highest `0458`; no open PR carried a migration
- [x] `node scripts/apply-migrations.mjs --status` reviewed before applying — 0 pending, no drift against `origin/main`
- [x] `node scripts/apply-migrations.mjs --dry-run` reviewed — `dry-run 0459_calendar_poll_dead_alerted_at.sql … ok`
- [x] Applied to **dev** (`qxkmhwybjggxvsfxsxbd`) and recorded in `schema_migrations` — `applying 0459_calendar_poll_dead_alerted_at.sql … ok`
- [x] File is re-runnable — `add column if not exists`; the harness re-ran the `alter` after the column existed
- [x] Existing rows still read correctly after the change — `check-production.mjs calendar-cron --env test` still reads dev's three poll rows
- [x] **Constraints and defaults exercised against real rows** in a `begin; … rollback;` harness on dev. Asserted: no row was back-filled (non-null `dead_alerted_at` count is 0 across dev's 3 rows); the column is `timestamp with time zone`; a timestamp and null both write to every row; the `alter … if not exists` re-runs cleanly. Result: `ALL PASSED (rolled back)`
- [x] Down-migration written, or the reason one is not needed is stated — not needed: one additive nullable column that older code never names. The undo line is in the file's header
- [x] Production apply plan stated for the release manager — `0459` on `dbkodyyxxhtygxcxmfcu` with the next release, **before** the Worker deploy that carries the app half, which selects this column on every poll

## 4. Functional checks

- [ ] Happy path works end to end — n/a: no UI surface, no code reads this column yet
- [ ] Data persists — n/a: no UI surface; writes asserted in the section 3 harness
- [ ] Create / edit / delete all exercised — n/a: no UI surface; writes asserted in the section 3 harness
- [ ] Empty state renders sensibly — n/a: no UI surface
- [ ] Invalid input is rejected with a readable message, not a crash — n/a: no input; a nullable timestamp has nothing to refuse
- [ ] Boundary cases checked — n/a: no UI surface; null and a timestamp both asserted in section 3

### Role access matrix

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| admin | nothing new | unchanged | n/a — service-role table, no grant changed |
| signed out | nothing | nothing | n/a — no grant changed |

- [ ] Every login above tested — n/a: no grant, policy or card changed; the table is service-role only since 0232
- [ ] A login that should not have access is blocked server-side — n/a: no access rule changed

## 5. Cross-cutting

- [ ] Nav entry correct — n/a: no UI surface
- [ ] Manual updated — n/a: no UI surface
- [ ] Translatable strings go through the translation path — n/a: no strings
- [ ] Mobile viewport (375px) — n/a: no UI surface
- [ ] Browser console clean — n/a: no UI surface
- [ ] Network clean — n/a: no UI surface

## 6. Regression

- [x] The pages nearest the change still work — the build gate compiles every reader of `calendar_sync_state`; none selects `*`
- [ ] Any shared file touched checked from a second, unrelated page — n/a: no shared app file touched
- [x] Nothing merged from `main` during `sync` was broken by this branch — nothing was merged; gates ran on this tree

## 7. Documentation

- [ ] Backlog item ticked in `docs/backlog.md` **on this branch** — n/a: left open on purpose; the app half ticks `#9mln7`
- [ ] Non-obvious design choices added as a new file in `docs/decisions/` — n/a: why the poll row and not `shelter_calendar_credentials` is in the migration's header; the app half's decision file covers the rest
- [x] `README.md` still accurate — it does not list this table's columns
- [ ] **Release notes.** — n/a: nothing a user could notice; no code reads the column yet
- [x] Commit messages say why, not just what
- [x] **Claims in commit messages and `docs/decisions.md` were measured, not reasoned** — the environment calendar failing on test was read with `check-production.mjs calendar-cron --env test` on 2026-12-01

## 8. Pre-production gate

### Tested build

- [ ] Tested SHA recorded in the header, and it is the tip of `main` at deploy time — deferred: release manager
- [ ] Deployed SHA matches the tested SHA — deferred: release manager

### On the deployed build

- [ ] Deployed to test: `npm run deploy:test` — deferred: release manager
- [ ] Smoke-tested on `test.lannacare.org` — deferred: release manager
- [ ] **Timezone-sensitive behaviour proved** — n/a: nothing here derives a date
- [ ] **Boundary or banding change** — n/a: no threshold
- [ ] **Evidence pasted into this plan is the tool's actual output, unedited** — deferred: release manager
- [ ] Public pages re-checked after a cache purge — n/a: the public site reads none of this

### Deploy safety

- [ ] `deploy: production → Supabase project <ref>` line read — deferred: release manager
- [ ] `strip-baked-env` seen in the deploy output — deferred: release manager
- [ ] Any new secret/env var exists in production — n/a: none

### Migration ordering — *skip if no migration*

- [x] **Does this PR contain both a migration and code that reads it?** — no; the app half reads it, so `0459` must be on production before that Worker deploy
- [ ] `node scripts/apply-migrations.mjs --env production --dry-run` run and clean — deferred: release manager
- [ ] For a **destructive or rewriting** migration only: a production backup exists — n/a: additive only
- [x] Apply plan stated — `0459` on production with the next release, before the deploy carrying the app half

### Rollback

- [x] Rollback position stated — a code rollback does not revert `0459` and does not need to: older code never names the column

## Defects found

| # | Severity | What | Status (fixed / accepted / deferred to backlog) |
|---|---|---|---|
| — | — | none | — |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| — | none — no UI surface | — |

## Sign-off

### Automated and scripted checks

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude  Date: 2026-12-01

### Manual verification

- [x] The manual list above is empty, or every item in it was checked by a person — empty: no UI surface

Manual verification by: n/a: no UI surface, no code reads this column yet

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [ ] Checklist pasted into the PR — n/a: the PR body links it and summarises section 3
- [ ] Handed to the production release manager — n/a: handed over through the release's PR list, as every schema PR is

Result: pass

Release manager acknowledgement: n/a: not yet released
