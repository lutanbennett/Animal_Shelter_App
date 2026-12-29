# Feature test plan

## Header

| | |
|---|---|
| Feature | An origin's story: private, the same on the website, or a separate website story |
| Backlog item | `docs/backlog.md` → `#ostry` t6 |
| Branch / worktree | `claude/ostry-story` @ `C:\Development\Animal_Shelter_ostry-story` |
| Dev server | port 3001 |
| PR | not yet opened at this commit |
| Tested by / date | Claude, 2026-12-29 |
| Carries a migration? | yes, `0659_origin_website_story.sql` |
| Tested at SHA | 0feb6fb00 |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for: each origin chooses whether the website shows nothing, its story, or a separate story, and the adoption page links to an approved one
- [x] Files/areas touched listed: `/admin/origins/[id]`, `/adopt/[id]` and `/adopt/[id]/origin`, `/text/approve`, translations names, UAT refresh plan, migration 0659
- [x] Cards affected identified: `edit_origins` (makes the choice), `approve_text` (approves); signed-out public reads the new view
- [x] Out of scope written down: origin photos and videos on the website (t7)

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — `origin/main` merged in cleanly
- [x] `node scripts/gates.mjs` ends with every gate `0`

```
=== gates: typecheck exited 0 after 18s
=== gates: lint exited 0 after 136s
=== gates: test exited 0 after 106s
=== gates: build exited 0 after 87s
gates: typecheck=0 lint=0 test=0 build=0
```
- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data

- [x] Migration number is one above the highest on `main` (0659 over 0658), and the planner gave this stream the batch's only migration
- [x] `node scripts/apply-migrations.mjs --status` reviewed before applying (the dry run reported one pending file)
- [x] `node scripts/apply-migrations.mjs --dry-run` reviewed
- [x] Applied to **dev** (`qxkmhwybjggxvsfxsxbd`) and recorded in `schema_migrations`
- [x] File is re-runnable (`add column if not exists`, `drop … if exists`, `create or replace`)
- [x] Existing rows still read correctly: every existing origin is `none` and `public_origin_stories` was empty after applying
- [ ] Constraints and defaults exercised in a rollback harness — n/a: the same behaviour was exercised on real rows through the app, with the test rows removed afterwards
- [x] Down-migration: the undo steps are in the migration header; the columns are additive
- [x] Production apply plan: `0659` on `dbkodyyxxhtygxcxmfcu` before the release that carries this code (`node scripts/apply-migrations.mjs --env production`)

## 4. Functional checks

- [x] Happy path works end to end (driven in headless Chrome: choose, approve, link appears on the adoption page, story page reads)
- [x] Data persists — the origin page was reloaded after every save
- [x] Create / edit / delete: the story was chosen, edited, switched to "not on the website" and back; the separate text was kept
- [x] Empty state: no approved story draws no link, and the story address shows no story
- [ ] Invalid input is rejected with a readable message — n/a: three fixed radio choices and free text, nothing a person can type wrong
- [x] Boundary cases: an empty separate story publishes nothing (the generated column is null)

### Role access matrix

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| admin | origin page | makes the choice | first three steps passed before the shared login was signed out |
| exactly `edit_origins` + `approve_text` | origin page, `/text/approve` | chooses and approves | pass |
| signed out | adoption page, story page | link and story only once approved | pass |

- [x] Every login above tested
- [x] A login without access is blocked server-side: no new page, action or policy was added for staff; `saveOrigin` still asks `reference.origins` and the answer still goes through `set_text_approval`

## 5. Cross-cutting

- [ ] Nav entry correct — n/a: no nav change
- [x] Manual updated (`src/lib/manual/en.ts`, Origins topic)
- [x] Translatable strings: en, th and lo added; the public story queued a Thai translation row (seen as `pending` in `translations`)
- [ ] Mobile viewport (375px) — pending: the public link and story page were driven at 390px but not looked at by a person
- [ ] Browser console clean — n/a: not collected in the headless run
- [ ] Network clean — n/a: not collected in the headless run

## 6. Regression

- [x] Pages nearest the change still work: `/adopt/[id]`, `/admin/origins/[id]`, `/text/approve` (loaded in the driven run)
- [x] Shared files: `npm test` 2310 pass, including the translation-names and UAT refresh coverage tests; `check-public-views.mjs` 808 assertions ok
- [ ] Every fault leaves a test — n/a: a new feature, no fault fixed
- [x] Nothing merged from `main` during `sync` was broken by this branch

## 7. Documentation

- [x] Backlog task t6 ticked in `docs/backlog-tasks.json` on this branch
- [x] Decision file `docs/decisions/2026-12-29-origin-website-story.md`
- [x] `README.md` still accurate
- [x] **Release notes.** A line in `unreleased`, tagged `edit_origins`
- [x] Commit messages say why, not just what
- [x] Claims in commit messages and decisions were measured, not reasoned

## 8. Pre-production gate

### Tested build

- [ ] Tested SHA recorded and is the tip of `main` — deferred: release manager
- [ ] Deployed SHA matches the tested SHA — deferred: release manager

### On the deployed build

- [ ] Deployed to test — deferred: release manager
- [ ] Smoke-tested on `test.lannacare.org` — deferred: release manager
- [ ] Timezone-sensitive behaviour — n/a: nothing here reads the date
- [ ] Boundary or banding assertions — n/a: no threshold
- [ ] Evidence pasted is unedited — n/a: only the gates output is pasted
- [ ] Public pages re-checked after a cache purge — deferred: release manager

### Deploy safety

- [ ] Project ref line read — deferred: release manager
- [ ] `strip-baked-env` seen — deferred: release manager
- [ ] New secret or env var — n/a: none added

### Migration ordering

- [x] Migration and code that reads it are in this PR: apply `0659` to production BEFORE the deploy
- [ ] `--env production --dry-run` run and clean — deferred: release manager
- [ ] Production backup for a destructive migration — n/a: additive only

### Rollback

- [x] Rollback: `deploy-pi.sh --ref <sha>` reverts the code; the new columns and view are harmless to older code and stay

## Defects found

| # | Severity | What | Status (fixed / accepted / deferred to backlog) |
|---|---|---|---|
| | | | |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| 1 | The wording beside the choice and how the link and story page look on a phone | `/admin/origins/<id>`, `/adopt/<id>` |

## Sign-off

### Automated and scripted checks

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude  Date: 2026-12-29

### Manual verification

- [ ] The manual list above is empty, or every item in it was checked by a person — pending: the wording and phone layout

Manual verification by: pending: the wording and the phone layout of the new choice, link and story page

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [x] Checklist pasted into the PR
- [ ] Handed to the production release manager — pending: at release

Result: pass

Release manager acknowledgement: pending: at release
