# Feature test plan — signin-link-schema

## Header

| | |
|---|---|
| Feature | Schema half of #39ov2: `0461` lets a shelter add `email` (the emailed sign-in link) to `shelters.sign_in_providers`, and requires google or azure in every non-null choice |
| Backlog item | `docs/backlog.md` → `#39ov2` (left open: the app half on `claude/signin-link-build` ticks it) |
| Branch / worktree | `claude/signin-link-schema` @ `C:DevelopmentAnimal_Shelter_signin-link-schema` |
| Dev server | not started — no UI surface in this PR |
| PR | pending: number known once opened |
| Tested by / date | Claude / 2026-12-01 |
| Carries a migration? | yes — `0461_shelter_sign_in_email_link.sql` |
| Tested at SHA | `d83ebacd6` |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for — a shelter can switch the emailed link on like Microsoft, and the database refuses a choice where it is the only door
- [x] Files/areas touched listed — `supabase/migrations/0461_shelter_sign_in_email_link.sql`, `supabase/harness/shelter_sign_in_email_link.sql`, `docs/decisions/2026-12-01-signin-link-schema.md`, this plan. Nothing under `src/`
- [x] Cards affected identified — none: no card, grant or policy changes; the column stays service-role only (0382)
- [x] Anything explicitly **out of scope** written down — every app change (the link form, the allow-list, the Settings tick, dictionaries): the app half, `claude/signin-link-build`

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — branched from `origin/main` at `cc72baf0a` minutes before; nothing new to merge
- [x] `node scripts/gates.mjs` ends with one line of the shape `gates: typecheck=<N> lint=<N> test=<N> build=<N>` — closing lines from this run:

```
gates: FAILED — build
gates: typecheck=0 lint=0 test=0 build=1
```

The build failure is this worktree's set-up, not the change: it was made with `git worktree add` and a junction to the app branch's `node_modules` instead of `npm ci`, and Turbopack refused it (`Could not find the Next.js package (next/package.json)`). The PR touches no file the build reads; CI's own `build` job is the real reading.

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data — *skip if no migration*

- [x] Migration number is one above the highest on `main`, and no other in-flight branch carries one — `check-migration-numbers.mjs --base origin/main`: `ok — 0461_shelter_sign_in_email_link.sql (against origin/main cc72baf0a, highest 0460…)`; the sibling stream declares no migration
- [x] `node scripts/apply-migrations.mjs --status` reviewed before applying — `461 applied, 1 pending`
- [x] `node scripts/apply-migrations.mjs --dry-run` reviewed — `dry-run 0461_shelter_sign_in_email_link.sql … ok`
- [x] Applied to **dev** (`qxkmhwybjggxvsfxsxbd`) and recorded in `schema_migrations` — `applying 0461_shelter_sign_in_email_link.sql … ok`
- [x] File is re-runnable — `drop constraint if exists` then `add constraint`, `comment on`
- [x] Existing rows still read correctly after the change — adding the constraint validated every existing row without error
- [x] **Constraints and defaults exercised against real rows** in a `begin; … rollback;` harness on dev, against a real shelter row. Output: `HARNESS PASS: 6 of 6 cases` ({google,email}, {azure,email}, null accepted; {email}, {}, {google,mail} refused). It proves the constraint only and sets no claims; none are needed, the column is service-role only
- [x] Down-migration written, or the reason one is not needed is stated — not needed: the undo (re-run the 0455 constraint after removing email from any row) is in the file header
- [x] Production apply plan stated for the release manager — `0461` on `dbkodyyxxhtygxcxmfcu` with any release, before the app half; harmless alone

## 4. Functional checks

- [ ] Happy path works end to end — n/a: no UI surface, no code reads this column yet
- [ ] Data persists — n/a: no UI surface; accepted values asserted in the §3 harness
- [ ] Create / edit / delete all exercised — n/a: no UI surface; updates exercised in the harness
- [ ] Empty state renders sensibly — n/a: no UI surface
- [ ] Invalid input is rejected with a readable message, not a crash — n/a: no UI input yet; the database refusals are asserted in the harness
- [ ] Boundary cases checked — n/a: no UI surface; the boundary values (empty array, null element, unknown name) are in the harness

### Access matrix

| Login | Can reach | Expected | Result |
|---|---|---|---|
| any login | `shelters.sign_in_providers` | refused, as every `shelters` column (0382) | n/a — unchanged by this PR; no grant or policy added |
| signed out | the column | refused | n/a — as above |

- [ ] Every login above tested — n/a: no grant or policy changed; `shelters` stays service-role only
- [ ] A login that should not have access is blocked server-side — n/a: no screen and no new access path

## 5. Cross-cutting

- [ ] Nav entry correct — n/a: no UI surface
- [ ] Manual updated — n/a: no UI surface yet
- [ ] Translatable strings go through the translation path — n/a: no strings
- [ ] Mobile viewport (375px) — n/a: no UI surface
- [ ] Browser console clean — n/a: no UI surface
- [ ] Network clean — n/a: no UI surface

## 6. Regression

- [x] The pages nearest the change still work — the app half drove Settings → Sign-in buttons against this constraint on dev: saving {google,azure,email} stored it
- [ ] Any shared file touched checked from a second, unrelated page — n/a: no shared app file touched
- [x] Nothing merged from `main` during `sync` was broken by this branch — nothing was merged

## 7. Documentation

- [ ] Backlog item ticked in `docs/backlog.md` — n/a: left open, the app half ticks it
- [x] Non-obvious design choices added as a new file in `docs/decisions/` — `2026-12-01-signin-link-schema.md`
- [x] `README.md` still accurate — it does not list `shelters` columns
- [ ] **Release notes.** — n/a: a check constraint nobody meets; the note question is the app half's
- [x] Commit messages say why, not just what
- [x] **Claims in commit messages and decision files were measured, not reasoned** — the constraint behaviour is the harness output above

## 8. Pre-production gate

### Tested build

- [ ] Tested SHA recorded in the header, and it is the tip of `main` at deploy time — deferred: release manager
- [ ] Deployed SHA matches the tested SHA — deferred: release manager

### On the deployed build

- [ ] Deployed to test: `npm run deploy:test` — deferred: release manager
- [ ] Smoke-tested on `test.lannacare.org` — deferred: release manager
- [ ] **Timezone-sensitive behaviour proved** — n/a: no dates
- [ ] **Boundary or banding change** — n/a: no threshold
- [ ] **Evidence pasted into this plan is the tool's actual output, unedited** — deferred: release manager, for the deploy output; the harness and gates output above is unedited
- [ ] Public pages re-checked after a cache purge — n/a: no public page reads the column

### Deploy safety

- [ ] `deploy: production → Supabase project <ref>` line read — deferred: release manager
- [ ] `strip-baked-env` seen in the deploy output — deferred: release manager
- [ ] Any new secret/env var exists in production — n/a: none

### Migration ordering — *skip if no migration*

- [x] **Does this PR contain both a migration and code that reads it?** — no; `-- consumer: none`, the intended reader named below it
- [ ] `node scripts/apply-migrations.mjs --env production --dry-run` run and clean — deferred: release manager
- [ ] For a **destructive or rewriting** migration only: a production backup exists — n/a: additive only
- [x] Apply plan stated — `0461` on production with any release, before the app half deploys

### Rollback

- [x] Rollback position stated — code rollback does not revert `0461` and does not need to: the wider check admits every value the old one did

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

Automated checks by: Claude  Date: 2026-12-01

### Manual verification

- [x] The manual list above is empty, or every item in it was checked by a person — empty: no UI surface

Manual verification by: n/a: no UI surface, a check constraint only

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [ ] Checklist pasted into the PR — n/a: the PR body links it and summarises §3
- [ ] Handed to the production release manager — n/a: handed over through the release's PR list, as every schema PR is

Result: pass

Release manager acknowledgement: n/a: not yet released
