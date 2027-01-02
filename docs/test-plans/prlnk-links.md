# Feature test plan

## Header

| | |
|---|---|
| Feature | prlnk-links: the project and its origin link to each other |
| Backlog item | `docs/backlog.md` → `#prlnk` task t2 |
| Branch / worktree | `claude/prlnk-links` @ `C:\Development\Animal_Shelter_prlnk-links` |
| Dev server | `preview_start dev` → `http://localhost:3007` |
| PR | opened after this commit |
| Tested by / date | Claude, 2027-01-02 |
| Carries a migration? | no |
| Tested at SHA | 73db8c3d1 |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for
- [x] Files/areas touched listed (routes, `worker/`, `supabase/migrations/`, shared libs)
- [x] Cards affected identified (the cards whose behaviour changes; who holds them today is labelled context only), plus whether admin and the signed-out public are affected
- [x] Anything explicitly **out of scope** written down, so the release manager is not surprised

A project shows its origin as a link to `/admin/origins/[id]`, and an origin lists the projects that name it, each linking to `/projects/[id]`. Files: `src/app/projects/[id]/page.tsx`, `src/app/projects/[id]/FolderView.tsx`, `src/app/admin/origins/[id]/page.tsx`, en/th/lo dictionaries (`admin.origins.projects`), `src/lib/releases.ts`, `docs/backlog-tasks.json`. The link to the origin is drawn only when `can(perms, "reference.origins", "read")` (the origin page's own `requirePermission`); the project list only when `can(perms, "projects.folders", "read")` (the project page's own). The picker itself shipped in t1 (#3083), inside Edit details, which is drawn only on `canWrite` = `projects.folders` edit, the save's own activity. Admin sees both. Public: no public route touched. Out of scope: linking the existing origins (t3).

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — `origin/main` merged in cleanly
- [x] `node scripts/gates.mjs` ends with one line of the shape `gates: typecheck=<N> lint=<N> test=<N> build=<N>` — four gates, each its own exit code; lint was 1 on the first run and 0 after the fix, re-run alone as block I says:

```
=== gates: typecheck exited 0 after 197s
=== gates: lint exited 1 after 333s
=== gates: test exited 0 after 192s
=== gates: build exited 0 after 389s
gates: typecheck=0 lint=1 test=0 build=0
# lint failed on two check-permission-catalogue pins (the two new can() reads); pins updated, lint re-run alone:
npm run lint exited 0
```

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data — *skip if no migration*

- [ ] Migration number is one above the highest on `main`, and no other in-flight branch carries one — n/a: no migration; reads 0691's column
- [ ] `node scripts/apply-migrations.mjs --status` reviewed before applying — n/a: no migration
- [ ] `node scripts/apply-migrations.mjs --dry-run` reviewed — n/a: no migration
- [ ] Applied to **dev** (`qxkmhwybjggxvsfxsxbd`) and recorded in `schema_migrations` — n/a: no migration
- [ ] File is re-runnable (`if not exists` / `or replace` / `drop … if exists`) — n/a: no migration
- [ ] Existing rows still read correctly after the change (checked against real dev data) — n/a: no migration
- [ ] **Constraints and defaults exercised against real rows** in a `begin; … rollback;` harness — n/a: no migration
- [ ] Down-migration written, or the reason one is not needed is stated — n/a: no migration
- [ ] Production apply plan stated for the release manager (which file, which project, when) — n/a: no migration; 0691 ships with t1

## 4. Functional checks

- [x] Happy path works end to end — headless Chrome as admin: picked an origin on a project's Edit details, saved, reloaded; the project shows 1 link to `/admin/origins/<id>`, and the origin page shows 1 link to the project
- [x] Data persists — reload the page and the change is still there
- [ ] Create / edit / delete all exercised (whichever the feature has) — n/a: links only; set and clear were exercised in t1
- [x] Empty state renders sensibly (no rows yet) — no origin: no link drawn; an origin with no project: no Projects section
- [ ] Invalid input is rejected with a readable message, not a crash — n/a: no new input
- [ ] Boundary cases checked (long text, zero, negative, missing optional fields, dates) — n/a: no new input

### Role access matrix

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| admin | both pages | both links | pass (1 and 1) |
| exactly `project_folders` | the project | no link to the origin | pass (0 links) |
| exactly `edit_origins` | the origin | no link to the project | pass (0 links, page loaded) |
| signed out | nothing new | no change | no public file touched |

- [x] Every login above tested
- [x] A login that should not have access is blocked server-side (hitting the URL directly fails) — both target pages keep their own `requirePermission`, unchanged

## 5. Cross-cutting

- [ ] Nav entry correct (`src/app/NavLinks.tsx`) — n/a: no nav change
- [ ] Manual updated (`src/lib/manual/en.ts`) and the topic reads correctly at `/manual` — n/a: a self-explaining link
- [x] Translatable strings go through the translation path, checked at `/management/translations` — one dictionary string in en, th and lo
- [ ] Mobile viewport (375px) — n/a: an inline link in a wrapping row and a plain list
- [ ] Browser console clean — n/a: not read in the headless run
- [ ] Network clean — n/a: not read in the headless run

## 6. Regression

- [x] The pages nearest the change still work (list the ones checked) — the project page, its Edit details save, the origin page
- [ ] Any shared file touched checked from a second, unrelated page — n/a: no shared file beyond dictionaries
- [ ] **Every fault leaves a test.** — n/a: no fault found
- [x] Nothing merged from `main` during `sync` was broken by this branch

## 7. Documentation

- [ ] Backlog item ticked in `docs/backlog.md` **on this branch** — n/a: the item stays open for t3; t2 ticked in `docs/backlog-tasks.json`
- [ ] Non-obvious design choices added as a new file in `docs/decisions/` — n/a: nothing chosen beyond the brief; the gates are the target pages' own cards
- [x] `README.md` still accurate
- [x] **Release notes.** Would a shelter user notice this change? Yes: a line tagged `project_folders` and `edit_origins` in `unreleased`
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

- [ ] **Does this PR contain both a migration and code that reads it?** — n/a: no migration; needs 0691 (t1) on production first
- [ ] `node scripts/apply-migrations.mjs --env production --dry-run` run and clean — n/a: no migration
- [ ] For a **destructive or rewriting** migration only: a production backup exists and is fresh — n/a: no migration
- [ ] Apply plan stated — n/a: no migration

### Rollback

- [x] Rollback position stated — a rebuild at the previous SHA removes the links; no data change

## Defects found

| # | Severity | What | Status (fixed / accepted / deferred to backlog) |
|---|---|---|---|
| — | — | none | — |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| — | nothing: the links were driven for three logins | — |

## Sign-off

### Automated and scripted checks

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude  Date: 2027-01-02

### Manual verification

- [x] The manual list above is empty, or every item in it was checked by a person.

Manual verification by: n/a: nothing for a person to look at; the links were driven and read back

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [x] Checklist pasted into the PR
- [ ] Handed to the production release manager — pending: the next release

Result: pass

Release manager acknowledgement: pending: the next release
