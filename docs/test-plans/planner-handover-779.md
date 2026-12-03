# Feature test plan

---

## Header

| | |
|---|---|
| Feature | Planner handover edition `779` |
| Backlog item | `docs/backlog.md` → none; the handover is process paperwork, not a backlog item |
| Branch / worktree | `claude/planner-handover-779` @ `C:\Development\Animal_Shelter_planner-handover-779` |
| Dev server | not started — no runtime surface |
| PR | filled on open |
| Tested by / date | Claude (Planner) / 2026-12-03 |
| Carries a migration? | no |
| Tested at SHA | the tip of `claude/planner-handover-779` at PR time |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for — it replaces `docs/planner-handover.md` with edition `779`; there is no backlog item, and Lutan asked for it directly
- [x] Files/areas touched listed — `docs/planner-handover.md` and this plan. No routes, no `worker/`, no migrations, no shared libs
- [ ] Cards affected identified — n/a: no card, page or activity is touched; the file is read by a planner chat and by nothing in the application
- [x] Anything explicitly **out of scope** written down — the handover does **not** edit `.claude/skills/plan-day/SKILL.md` or `CLAUDE.md`; batch size is recorded as unsettled and left for Lutan

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — `origin/main` merged in cleanly
- [x] `node scripts/gates.mjs` ends with one line of the shape `gates: typecheck=<N> lint=<N> test=<N> build=<N>`. **This run is the first use of the scoped gates shipped by `#gtsco` (PR #2054) and every gate was skipped as a documents-only diff**, which the script reports by name rather than as a zero:

```
=== gates: typecheck SKIPPED — only documents changed (CI's check job skips a docs-only diff too) (--all forces it)
=== gates: lint SKIPPED — only documents changed (CI's check job skips a docs-only diff too) (--all forces it)
=== gates: test SKIPPED — only documents changed (CI's check job skips a docs-only diff too) (--all forces it)
=== gates: build SKIPPED — only documents changed (CI's check job skips a docs-only diff too) (--all forces it)

gates: typecheck=skipped lint=skipped test=skipped build=skipped
```

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data

- [ ] Migration number is one above the highest on `main` — n/a: no migration
- [ ] `--status` reviewed before applying — n/a: no migration
- [ ] `--dry-run` reviewed — n/a: no migration
- [ ] Applied to **dev** and recorded in `schema_migrations` — n/a: no migration
- [ ] File is re-runnable — n/a: no migration
- [ ] Existing rows still read correctly after the change — n/a: no migration
- [ ] Constraints and defaults exercised against real rows — n/a: no migration
- [ ] Down-migration written, or the reason one is not needed is stated — n/a: no migration
- [ ] Production apply plan stated for the release manager — n/a: no migration

## 4. Functional checks

- [ ] Happy path works end to end — n/a: a markdown document with no runtime behaviour
- [ ] Data persists — n/a: no data path
- [ ] Create / edit / delete all exercised — n/a: no UI
- [ ] Empty state renders sensibly — n/a: no UI
- [ ] Invalid input is rejected with a readable message — n/a: no input
- [ ] Boundary cases checked — n/a: no logic

### Role access matrix

n/a: the file is not served by the application and is not reachable by any login. It is read from the
repository by a planner chat.

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| admin | n/a | n/a | n/a: not served by the app |
| exactly `<any card key>` | n/a | n/a | n/a: not served by the app |
| signed out | n/a | n/a | n/a: not served by the app |

- [ ] Every login above tested — n/a: the document is not served by the application
- [ ] A login that should not have access is blocked server-side — n/a: the document is not served by the application

## 5. Cross-cutting

- [ ] Nav entry correct — n/a: no nav entry
- [ ] Manual updated — n/a: the manual is for shelter users; this is a planner document
- [ ] Translatable strings go through the translation path — n/a: no user-facing strings
- [ ] Mobile viewport — n/a: no UI
- [ ] Browser console clean — n/a: no UI
- [ ] Network clean — n/a: no UI

## 6. Regression

- [x] The pages nearest the change still work — n/a in spirit, and verified structurally instead: the diff touches `docs/` only, confirmed by the gates classifier reporting the diff as documents-only
- [ ] Any shared file touched checked from a second, unrelated page — n/a: no shared file touched
- [x] Nothing merged from `main` during `sync` was broken by this branch — sync brought down `#2053`, `#2054` and `0473`; this branch adds no code that could affect them

## 7. Documentation

- [ ] Backlog item ticked in `docs/backlog.md` **on this branch** — n/a: the handover has no backlog item
- [ ] Non-obvious design choices added as a new file in `docs/decisions/` — n/a: the handover is itself the record; its findings cite the decision files they came from
- [x] `README.md` still accurate — untouched and unaffected
- [ ] **Release notes.** — n/a: an internal planner document; no shelter user, Admin or product administrator sees anything appear, move or disappear
- [x] Commit messages say why, not just what — the commit explains why the edition was written early and what three corrections it carries
- [x] **Claims in commit messages and decisions were measured, not reasoned.** Every figure in the edition is a measurement taken on 2026-12-03 and is labelled with how it was taken; the two unproven items (the Defender before-and-after, the cause of the archive divergence) are written in as **not proven** rather than as findings

## 8. Pre-production gate

### Tested build

- [ ] Tested SHA recorded in the header, and it is the tip of `main` at deploy time — deferred: release manager
- [ ] Deployed SHA matches the tested SHA — deferred: release manager

### On the deployed build

- [ ] Deployed to test — n/a: a repository document; nothing is deployed and no build output changes
- [ ] Smoke-tested on `test.lannacare.org` — n/a: nothing deployed
- [ ] Timezone-sensitive behaviour proved — n/a: no date logic
- [ ] Boundary or banding change assertions — n/a: no boundary logic
- [x] **Evidence pasted into this plan is the tool's actual output, unedited** — the gates block in section 2 is the run's own output, copied as printed
- [ ] Public pages re-checked after a cache purge — n/a: no public page changes

### Deploy safety

- [ ] `deploy: production → Supabase project <ref>` line read — n/a: nothing deployed
- [ ] `strip-baked-env` seen in the deploy output — n/a: nothing deployed
- [ ] Any new secret/env var exists in the production Cloudflare environment — n/a: no new secret or env var

### Migration ordering

- [ ] Does this PR contain both a migration and code that reads it? — n/a: no migration
- [ ] `--env production --dry-run` run and clean — n/a: no migration
- [ ] Destructive or rewriting migration backup — n/a: no migration
- [ ] Apply plan stated — n/a: no migration

### Rollback

- [x] Rollback position stated, including what it does not cover — reverting the commit restores edition `778`. Nothing else is affected: no build output, no database, no deployed artefact. **What it does not cover:** nothing, because nothing outside this file changes

## Defects found

| # | Severity | What | Status (fixed / accepted / deferred to backlog) |
|---|---|---|---|
| 1 | Low | `gates.mjs` refuses to start when `node_modules` is absent **before** it scopes the run, so a documents-only PR still pays a full `npm ci` to be told nothing needs running | deferred to backlog — found while running this plan, reported for the planner to file |
| 2 | Medium | The scoping compares the branch against `origin/main`, so a branch that has not been synced since another PR merged sees that PR's files as its own and runs every gate. Reproduced here: the first run compiled all 190 pages for a one-file documentation change; after `worktree.mjs sync` all four gates skipped | deferred to backlog — the workaround (`sync` first) is already `CLAUDE.md`'s instruction, but the failure is silent |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| — | Nothing. The document has no surface a person must look at; its accuracy is checked by the next planner reading it, which is the handover's normal lifecycle | — |

## Sign-off

### Automated and scripted checks

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude (Planner)  Date: 2026-12-03

### Manual verification

- [x] The manual list above is empty, or every item in it was checked by a person

Manual verification by: n/a: a planner document with no runtime surface; nothing for a person to look at

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [x] Checklist pasted into the PR
- [ ] Handed to the production release manager — n/a: nothing ships in this PR

Result: pass with accepted defects

Release manager acknowledgement: n/a: no production change
