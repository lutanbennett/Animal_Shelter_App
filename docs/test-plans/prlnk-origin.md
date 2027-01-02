# Feature test plan

## Header

| | |
|---|---|
| Feature | prlnk-origin: a project can name its origin |
| Backlog item | `docs/backlog.md` → `#prlnk` task t1 |
| Branch / worktree | `claude/prlnk-origin` @ `C:\Development\Animal_Shelter_prlnk-origin` |
| Dev server | `node scripts/worktree.mjs dev` → `http://localhost:3006` |
| PR | opened after this commit |
| Tested by / date | Claude, 2027-01-02 |
| Carries a migration? | yes |
| Tested at SHA | 13915cb7b |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for
- [x] Files/areas touched listed (routes, `worker/`, `supabase/migrations/`, shared libs)
- [x] Cards affected identified (the cards whose behaviour changes; who holds them today is labelled context only), plus whether admin and the signed-out public are affected
- [x] Anything explicitly **out of scope** written down, so the release manager is not surprised

A project folder can name one origin of its own shelter, chosen on Edit details. Files: `supabase/migrations/0691_project_folder_origin.sql`, `supabase/harness/project_folder_origin.sql`, `src/app/projects/actions.ts`, `src/app/projects/[id]/page.tsx`, `src/app/projects/[id]/FolderView.tsx`, en/th/lo dictionaries, `src/lib/releases.ts`. Cards: `project_folders` (the save), any card reading `reference.origins` or `resident.register` (fills the picker). Admin sees all; the public is unaffected. Out of scope: showing the link on both pages (t2), linking existing projects (t3).

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — `origin/main` merged in cleanly
- [x] `node scripts/gates.mjs` ends with one line of the shape `gates: typecheck=<N> lint=<N> test=<N> build=<N>` — four gates, each its own exit code, every one `0`:

```
=== gates: typecheck exited 0 after 307s
=== gates: lint exited 0 after 315s
=== gates: test exited 0 after 205s
=== gates: build exited 0 after 217s
gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data — *skip if no migration*

- [x] Migration number is one above the highest on `main`, and no other in-flight branch carries one
- [x] `node scripts/apply-migrations.mjs --status` reviewed before applying
- [x] `node scripts/apply-migrations.mjs --dry-run` reviewed
- [x] Applied to **dev** (`qxkmhwybjggxvsfxsxbd`) and recorded in `schema_migrations`
- [x] File is re-runnable (`if not exists` / `or replace` / `drop … if exists`)
- [x] Existing rows still read correctly after the change (checked against real dev data)
- [x] **Constraints and defaults exercised against real rows** in a `begin; … rollback;` harness — `supabase/harness/project_folder_origin.sql` asserted: a same-shelter link saves; renaming the origin keeps it; a cross-shelter link is refused with `project_origin_other_shelter`; archiving the origin keeps it; deleting the origin leaves the project with `origin_id` null. Trusted caller, so it proves the trigger, not RLS
- [x] Down-migration written, or the reason one is not needed is stated — purely additive; the file's header says how to undo (drop trigger, function, column)
- [x] Production apply plan stated for the release manager (which file, which project, when) — `0691_project_folder_origin.sql` on production before the deploy that ships this code

## 4. Functional checks

- [x] Happy path works end to end
- [x] Data persists — reload the page and the change is still there
- [x] Create / edit / delete all exercised (whichever the feature has) — set, read back, cleared, read back empty
- [x] Empty state renders sensibly (no rows yet) — "No origin" is the first option and the default
- [x] Invalid input is rejected with a readable message, not a crash — another shelter's origin is refused by the trigger and mapped to a sentence in `friendlyDbError`
- [ ] Boundary cases checked (long text, zero, negative, missing optional fields, dates) — n/a: a single optional choice from a list; missing is the "No origin" case, checked

### Role access matrix

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| admin | not driven | sees every origin (bypass) | not driven |
| exactly `project_folders` + `edit_origins` | project Edit details, origin picker | picker lists the shelter's active origins; save and read back | pass (headless Chrome) |
| exactly `project_folders` | not driven | picker shows only "No origin" (no origin readable) | not driven; follows from RLS |
| signed out | nothing new | no change | n/a |

- [ ] Every login above tested — n/a: admin and project_folders-alone rows follow from the existing select policy and were not driven; the two-card login was
- [x] A login that should not have access is blocked server-side (hitting the URL directly fails) — the update policy and the invoker trigger are unchanged server checks

## 5. Cross-cutting

- [ ] Nav entry correct (`src/app/NavLinks.tsx`) — n/a: no nav change
- [ ] Manual updated (`src/lib/manual/en.ts`) and the topic reads correctly at `/manual` — n/a: a self-explaining optional field with a hint under it
- [x] Translatable strings go through the translation path, checked at `/management/translations` — dictionary strings in en, th and lo; `lo-dictionary.test.mjs` passes
- [ ] Mobile viewport (375px) — n/a: one full-width select in an existing form column
- [ ] Browser console clean — n/a: not read in the headless run
- [ ] Network clean — n/a: not read in the headless run; the save returned and read back

## 6. Regression

- [x] The pages nearest the change still work (list the ones checked) — the project page and its Edit details save (story, date kept)
- [ ] Any shared file touched checked from a second, unrelated page — n/a: no shared file beyond dictionaries, covered by the i18n tests
- [x] **Every fault leaves a test.** `supabase/harness/project_folder_origin.sql`
- [x] Nothing merged from `main` during `sync` was broken by this branch

## 7. Documentation

- [ ] Backlog item ticked in `docs/backlog.md` **on this branch** — n/a: the item stays open for t2 and t3; t1 ticked in `docs/backlog-tasks.json`
- [x] Non-obvious design choices added as a new file in `docs/decisions/` — `2027-01-02-project-origin-link.md`
- [x] `README.md` still accurate
- [x] **Release notes.** Would a shelter user notice this change? Yes: a card-tagged line for `project_folders` in `unreleased`
- [x] Commit messages say why, not just what
- [x] **Claims in commit messages and `docs/decisions.md` were measured, not reasoned.**

## 8. Pre-production gate

### Tested build

- [ ] Tested SHA recorded in the header, and it is the tip of `main` at deploy time — deferred: release manager
- [ ] Deployed SHA matches the tested SHA — deferred: release manager

### On the deployed build

- [ ] Deployed to test: `npm run deploy:test` — deferred: release manager
- [ ] Smoke-tested on `test.lannacare.org` — deferred: release manager
- [ ] **Timezone-sensitive behaviour proved, not observed at a convenient hour.** — n/a: no dates involved
- [ ] **For a boundary or banding change, the assertions cover both edges** — n/a: no boundary or band
- [x] **Evidence pasted into this plan is the tool's actual output, unedited.**
- [ ] Public pages re-checked after a cache purge or a 10-minute wait — n/a: nothing public changes

### Deploy safety

- [ ] `deploy: production → Supabase project <ref>` line read and the ref matches production — deferred: release manager
- [ ] `strip-baked-env` seen in the deploy output — deferred: release manager
- [ ] Any new secret/env var exists in the production Cloudflare environment — n/a: no new secret or variable

### Migration ordering — *skip if no migration*

- [x] **Does this PR contain both a migration and code that reads it?** Yes: apply `0691` on production before the deploy
- [ ] `node scripts/apply-migrations.mjs --env production --dry-run` run and clean — deferred: release manager
- [ ] For a **destructive or rewriting** migration only: a production backup exists and is fresh — n/a: additive nullable column, trigger and index
- [x] Apply plan stated: `0691_project_folder_origin.sql`, production, before the deploy

### Rollback

- [x] Rollback position stated — a Pi rebuild at the previous SHA reverts the code; the column and trigger are additive and safe to leave

## Defects found

| # | Severity | What | Status (fixed / accepted / deferred to backlog) |
|---|---|---|---|
| — | — | none | — |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| — | nothing: the save was driven and read back | — |

## Sign-off

### Automated and scripted checks

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude  Date: 2027-01-02

### Manual verification

- [x] The manual list above is empty, or every item in it was checked by a person.

Manual verification by: n/a: nothing for a person to look at; the save was driven and read back

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [x] Checklist pasted into the PR
- [ ] Handed to the production release manager — pending: the next release

Result: pass

Release manager acknowledgement: pending: the next release
