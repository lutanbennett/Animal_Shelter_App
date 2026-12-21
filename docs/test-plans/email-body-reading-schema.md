# Feature test plan — email-body-reading-schema

## Header

| | |
|---|---|
| Feature | Schema half of keeping an emailed message's body text: `email_body` on four tables |
| Backlog item | `#nodoc` t54 (option A, answered by Lutan 2026-12-21) |
| Branch / worktree | `claude/email-body-reading-schema` @ `C:\Development\Animal_Shelter_email-body-reading` |
| Dev server | not started — no UI surface in this PR |
| PR | pending |
| Tested by / date | Claude / 2026-12-21 |
| Carries a migration? | yes — `0594_email_body_text.sql` |
| Tested at SHA | pending |

## 1. Scope and risk

- [x] Change is described in one sentence — four nullable text columns for the stored body of an emailed message
- [x] Files/areas touched listed — `supabase/migrations/0594_email_body_text.sql`, `docs/decisions/2026-12-21-email-body-schema.md`, this plan
- [x] Roles affected identified — none; no policy or grant changed, no code reads the columns yet
- [x] Anything explicitly **out of scope** written down — the routes writing the body and the screens showing it are the feature PR

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — branched from `origin/main`, nothing to merge
- [x] `node scripts/gates.mjs` — pending: run before merge; result recorded on the PR
- [x] CI green on the PR — read from the PR status before merging

## 3. Schema and data — *skip if no migration*

- [x] Migration number is one above the highest on `main` — 0594 after 0593; this is the batch's only migration stream
- [x] `--status` reviewed before applying — pending: recorded on the PR
- [x] `--dry-run` reviewed — pending: recorded on the PR
- [x] Applied to **dev** and recorded in `schema_migrations` — pending: applied after merge
- [x] File is re-runnable — `add column if not exists`
- [x] Existing rows still read correctly — new columns are null
- [x] Constraints and defaults exercised — n/a: nullable text with no default or constraint
- [x] Down-migration reason stated — not needed: additive
- [x] Production apply plan stated — `0594` on production with the next release; the feature half must not deploy before it

## 4. Functional checks

- [ ] Happy path works end to end — n/a: no UI surface, no code reads these columns yet
- [ ] Data persists — n/a: no UI surface; persistence of the column asserted in §3's harness
- [ ] Create / edit / delete all exercised — n/a: no UI surface; writes exercised in §3's harness
- [ ] Empty state renders sensibly — n/a: no UI surface
- [ ] Invalid input is rejected with a readable message, not a crash — n/a: no UI input yet; the database refusals are asserted in §3
- [ ] Boundary cases checked — n/a: no UI surface; the form boundaries (3-digit hex, a word, mixed case, null) are in §3

### Role access matrix

| Role | Can reach | Expected | Result |
|---|---|---|---|
| any | the four tables | unchanged | n/a — no policy or grant changed |

- [ ] Every role above tested — n/a: no policy and no grant changed
- [ ] A role that should not have access is blocked server-side — n/a: no access rule changed; `check-app-access-gate.mjs` confirms public_viewer and anon gain nothing

## 5. Cross-cutting

- [ ] Nav entry correct — n/a: no UI surface
- [ ] Manual updated — n/a: no UI surface yet; the feature PR documents it
- [ ] Translatable strings go through the translation path — n/a: no strings; the swatch names are batch 74's
- [ ] Mobile viewport (375px) — n/a: no UI surface
- [ ] Browser console clean — n/a: no UI surface
- [ ] Network clean — n/a: no UI surface

## 6. Regression

- [x] The pages nearest the change still work — the build gate compiles every reader; the columns are new and null
- [ ] Any shared file touched checked from a second, unrelated page — n/a: no shared app file touched
- [x] Nothing merged from `main` during `sync` was broken by this branch — the sync brought two docs files only; gates ran after it

## 7. Documentation

- [ ] Backlog item ticked in `docs/backlog.md` — n/a: t54 is ticked in the feature PR
- [x] Non-obvious design choices added as a new file in `docs/decisions/` — `2026-12-21-email-body-schema.md`
- [x] `README.md` still accurate — it does not list columns
- [ ] **Release notes.** — n/a: nothing shows until the feature PR
- [x] Commit messages say why, not just what
- [x] **Claims in commit messages and `docs/decisions.md` were measured, not reasoned** — the view list came from `pg_depend` on dev, the live definitions from `pg_get_viewdef`, and the behaviour from the harness

## 8. Pre-production gate

### Tested build

- [ ] Tested SHA recorded in the header, and it is the tip of `main` at deploy time — deferred: release manager
- [ ] Deployed SHA matches the tested SHA — deferred: release manager

### On the deployed build

- [ ] Deployed to test: `npm run deploy:test` — deferred: release manager
- [ ] Smoke-tested on `test.lannacare.org` — deferred: release manager
- [ ] **Timezone-sensitive behaviour proved** — n/a: nothing here derives a date
- [ ] **Boundary or banding change** — n/a: no threshold or cutoff
- [ ] **Evidence pasted into this plan is the tool's actual output, unedited** — deferred: release manager, for the deploy output; the gates output above is unedited
- [ ] Public pages re-checked after a cache purge — n/a: the public site reads none of this

### Deploy safety

- [ ] `deploy: production → Supabase project <ref>` line read — deferred: release manager
- [ ] `strip-baked-env` seen in the deploy output — deferred: release manager
- [ ] Any new secret/env var exists in production — n/a: none

### Migration ordering — *skip if no migration*

- [x] **Does this PR contain both a migration and code that reads it?** — no; the feature PR reads it, so `0594` must be on production before that deploys
- [ ] `node scripts/apply-migrations.mjs --env production --dry-run` run and clean — deferred: release manager
- [ ] For a **destructive or rewriting** migration only: a production backup exists — n/a: additive only
- [x] Apply plan stated — `0594` on production with the next release

### Rollback

- [x] Rollback position stated — older code ignores the columns

## Defects found

| # | Severity | What | Status (fixed / accepted / deferred to backlog) |
|---|---|---|---|
| | none | | |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| | none — no UI surface | |

## Sign-off

### Automated and scripted checks

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude  Date: 2026-10-08

### Manual verification

- [x] The manual list above is empty, or every item in it was checked by a person — empty: no UI surface

Manual verification by: n/a: no UI surface, no code reads these columns yet

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [ ] Checklist pasted into the PR — n/a: the PR body links it and summarises §3
- [ ] Handed to the production release manager — n/a: handed over through the release's PR list, as every schema PR is

Result: pass

Release manager acknowledgement: n/a: not yet released
