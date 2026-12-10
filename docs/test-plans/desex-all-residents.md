# Feature test plan — desex-all-residents

## Header

| | |
|---|---|
| Feature | `correct-resident.mjs --desex-all`: a bulk job, and its one production run recording 293 Lanna residents as desexed |
| Backlog item | `docs/backlog.md` → **#dsxal** (ticked) |
| Branch / worktree | `claude/desex-all-residents` @ `C:\Development\Animal_Shelter_desex-all-residents` |
| Dev server | not started — no UI surface |
| PR | see PR |
| Tested by / date | Claude / 2026-12-10 |
| Carries a migration? | no |
| Tested at SHA | ebc20d251 |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for — a third job in `scripts/correct-resident.mjs`, run once on production, setting `is_desexed` true on 293 blank rows of shelter `lanna` (Resident and Deceased), except R-0178 Moo Ping (Lek)
- [x] Files/areas touched listed — `scripts/correct-resident.mjs`, `src/lib/releases.ts` (one note), `docs/backlog.md`, `docs/backlog-tasks.json`, `docs/decisions/2026-12-10-desex-all-residents.md`, this plan; and a production data write
- [x] Cards affected identified — none: no page, action or permission changed. The data change shows on the public resident profile (a Desexed tick); signed-out visitors see it
- [x] Anything explicitly **out of scope** written down — the 5 rows already yes, R-0002 (Adopted), `trial-1`'s 8 rows and R-0178 were not written; no migration, deploy or secret

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — `origin/main` merged in (conflicts in releases.ts, backlog.md and backlog-tasks.json resolved by keeping both sides)
- [x] `node scripts/gates.mjs` ends with one line of the shape `gates: typecheck=<N> lint=<N> test=<N> build=<N>`, all four exit 0, pasted as printed:

```
=== gates: typecheck — npm run typecheck
=== gates: typecheck exited 0 after 86s
=== gates: lint — npm run lint
=== gates: lint exited 0 after 129s
=== gates: test — npm test
=== gates: test exited 0 after 59s
=== gates: build — npm run build
=== gates: build exited 0 after 177s
gates: typecheck=0 lint=0 test=0 build=0
```
- [ ] CI green on the PR (runs the same four gates, among its other checks) — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data — *skip if no migration*

- [ ] Migration number is one above the highest on `main`, and no other in-flight branch carries one — n/a: no migration; the data write itself is covered in section 4 and the decision file
- [ ] `node scripts/apply-migrations.mjs --status` reviewed before applying — n/a: no migration; the data write itself is covered in section 4 and the decision file
- [ ] `node scripts/apply-migrations.mjs --dry-run` reviewed — n/a: no migration; the data write itself is covered in section 4 and the decision file
- [ ] Applied to **dev** (`qxkmhwybjggxvsfxsxbd`) and recorded in `schema_migrations` — n/a: no migration; the data write itself is covered in section 4 and the decision file
- [ ] File is re-runnable (`if not exists` / `or replace` / `drop … if exists`) — n/a: no migration; the data write itself is covered in section 4 and the decision file
- [ ] Existing rows still read correctly after the change (checked against real dev data) — n/a: no migration; the data write itself is covered in section 4 and the decision file
- [ ] **Constraints and defaults exercised against real rows** in a `begin; … rollback;` harness — n/a: no migration; the data write itself is covered in section 4 and the decision file
- [ ] Down-migration written, or the reason one is not needed is stated — n/a: no migration; the data write itself is covered in section 4 and the decision file
- [ ] Production apply plan stated for the release manager (which file, which project, when) — n/a: no migration; the data write itself is covered in section 4 and the decision file

## 4. Functional checks

- [x] Happy path works end to end — production dry run read 293 rows (Deceased 13, Resident 280), then `--apply --confirm 293` reported 293 of 293 now yes, 0 blank
- [x] Data persists — read back by re-running the job's dry run on production with no exception: exactly 1 blank left (a Resident, R-0178 absent from the 298 set rows), R-0183 yes, `trial-1` still 6 yes and 2 no
- [x] Create / edit / delete all exercised — only the edit (null → true) exists; no create or delete
- [x] Empty state renders sensibly — a shelter or status with nothing to write prints "Nothing to write" and refuses (seen on the `trial-1` run)
- [x] Invalid input is rejected with a readable message — without `--siblings-checked` the run refused naming R-0183 as the other Moo Ping; a wrong `--confirm` refuses (code path; the live run used the right one); a missing `--shelter`/`--statuses` exits 2
- [x] Boundary cases checked — already-set rows skipped and listed, Adopted row skipped, other shelter's 8 rows listed and untouched; the in-transaction check asserts only `is_desexed` changed

### Role access matrix

No page or permission changed.

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| admin | n/a | no change | n/a |
| signed out | public resident profiles | now show the Desexed tick for the 4 public Lanna residents | pending: not looked at in a browser |

- [ ] Every login above tested — n/a: no access rule changed; the script runs from a developer machine with the Management API token
- [ ] A login that should not have access is blocked server-side — n/a: no access rule changed

## 5. Cross-cutting

- [ ] Nav entry correct (`src/app/NavLinks.tsx`) — n/a: no UI surface changed
- [ ] Manual updated (`src/lib/manual/en.ts`) — n/a: no UI surface changed
- [ ] Translatable strings go through the translation path — n/a: no UI surface changed
- [ ] Mobile viewport (375px) — n/a: no UI surface changed
- [ ] Browser console clean — n/a: no UI surface changed
- [ ] Network clean — n/a: no UI surface changed

## 6. Regression

- [x] The pages nearest the change still work — n/a in effect: no app code changed; `node --check` and the job's own dry runs against production and `trial-1` ran
- [ ] Any shared file touched checked from a second, unrelated page — n/a: no shared app file changed beyond one `unreleased` string
- [x] Nothing merged from `main` during `sync` was broken by this branch — conflicts were textual and resolved by keeping both sides; gates pass

## 7. Documentation

- [x] Backlog item ticked in `docs/backlog.md` **on this branch**, its tasks removed from `docs/backlog-tasks.json`
- [x] Non-obvious design choices added as a new file in `docs/decisions/` — `2026-12-10-desex-all-residents.md`
- [x] `README.md` still accurate
- [x] **Release notes.** Would a shelter user notice — yes: 293 residents now read Desexed: Yes and public profiles show the tick; `unreleased` has a line for it. The write is done, nothing is outstanding
- [x] Commit messages say why, not just what
- [x] **Claims in commit messages and `docs/decisions.md` were measured, not reasoned** — counts are from production reads by the job itself

## 8. Pre-production gate

### Tested build

- [ ] Tested SHA recorded in the header, and it is the tip of `main` at deploy time — deferred: release manager
- [ ] Deployed SHA matches the tested SHA — deferred: release manager

### On the deployed build

- [ ] Deployed to test: `npm run deploy:test` — n/a: no app code changed, nothing to deploy
- [ ] Smoke-tested on `test.lannacare.org` — n/a: no app code changed
- [ ] **Timezone-sensitive behaviour proved** — n/a: no date logic
- [ ] **For a boundary or banding change, the assertions cover both edges** — n/a: no threshold or band
- [ ] **Evidence pasted into this plan is the tool's actual output, unedited** — n/a: the gates block above is the pasted output; the production figures are in the decision file as the job printed them
- [ ] Public pages re-checked after a cache purge — n/a: no page code changed; the data change reaches profiles on their normal cache expiry

### Deploy safety

- [ ] `deploy: production → Supabase project <ref>` line read — n/a: no deploy
- [ ] `strip-baked-env` line seen — n/a: no deploy
- [ ] Any new secret/env var exists in the production Cloudflare environment — n/a: none added

### Migration ordering — *skip if no migration*

- [ ] Does this PR contain both a migration and code that reads it? — n/a: no migration
- [ ] `apply-migrations.mjs --env production --dry-run` — n/a: no migration
- [ ] Production backup fresh for a destructive migration — n/a: no migration; the write is reversible from its receipt in `.local/`
- [ ] Apply plan stated — n/a: no migration

### Rollback

- [ ] Rollback position stated — n/a: no deploy; the data write is undone by setting the 293 rows back to null from the receipt (`.local/production-RESIDENT-DATA-desex-all-lanna-before-2026-12-10.json`)

## Defects found

| # | Severity | What | Status (fixed / accepted / deferred to backlog) |
|---|---|---|---|
| 1 | low | First dry run exited because the remove/keep equality check ran in the new mode | fixed in the next commit before any write |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| 1 | One public Lanna resident profile shows the Desexed tick | `/r/<code>` or `/adopt/<id>` on the production site |

## Sign-off

### Automated and scripted checks

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude  Date: 2026-12-10

### Manual verification

- [ ] The manual list above is empty, or every item in it was checked by a person — pending: a person to look at one public profile

Manual verification by: pending: a person to look at one public profile

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [ ] Checklist pasted into the PR — pending: pasted when the PR is opened
- [ ] Handed to the production release manager — pending: release time

Result: pass

Release manager acknowledgement: pending
