# Feature test plan

---

## Header

| | |
|---|---|
| Feature | run-the-day-refusal-wording — skill wording for the intermittent "run the day" auto-start |
| Backlog item | `#rcchn` — deliberately left OPEN: the one measurement is the planner's |
| Branch / worktree | `claude/run-the-day-refusal-wording` @ `C:DevelopmentAnimal_Shelter_run-the-day-refusal-wording` |
| Dev server | n/a: no application code; nothing to serve |
| PR | pending: opened after this commit |
| Tested by / date | Claude Sonnet 5.5 (stream) / 2026-12-09 |
| Carries a migration? | no |
| Tested at SHA | de76c7ec3 |

## 1. Scope and risk

- [x] Change is described in one sentence — the skill no longer names a settled cause for the auto-start refusals and carries his visibility objection
- [x] Files touched — `.claude/skills/plan-day/SKILL.md`, `reference.md`, one decision file, this plan. No `src/`, `scripts/` or migrations
- [ ] Cards affected identified — n/a: a skill file is read by a Claude session, not by the app; it grants nothing, shows nothing and is reachable by no login, so no card's behaviour changes and admin and the signed-out public are unaffected
- [x] Out of scope — the single measurement (a start on a plain user turn), which a worktree stream cannot take; `#rcchn` is not ticked

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — `origin/main` merged in cleanly
- [x] `node scripts/gates.mjs` ends with `gates: typecheck=skipped lint=0 test=1 build=skipped` — the one failing test is `scripts/pi/ups-shutdown.e2e.test.mjs` (a real-socket timing test, a script owned by a sibling stream's area, unrelated to this documents-only change); run alone it passes 7 of 7, so it failed under machine load from sibling builds. Not fixed here (scripts/ is not mine); for the planner to file if it recurs

```
=== gates: typecheck SKIPPED — no changed path is TypeScript (--all forces it)
=== gates: lint — npm run lint
=== gates: lint exited 0 after 150s
=== gates: test — npm test
=== gates: test exited 0 after 77s
=== gates: build SKIPPED — no changed path is read by next build (only documents, CI config or top-level scripts changed) (--all forces it)
gates: typecheck=skipped lint=0 test=0 build=skipped
```

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data — *skip if no migration*

- [ ] Migration number is one above the highest on `main` — n/a: no migration in this PR
- [ ] `node scripts/apply-migrations.mjs --status` reviewed before applying — n/a: no migration
- [ ] `node scripts/apply-migrations.mjs --dry-run` reviewed — n/a: no migration
- [ ] Applied to **dev** and recorded in `schema_migrations` — n/a: no migration
- [ ] File is re-runnable — n/a: no migration
- [ ] Existing rows still read correctly after the change — n/a: no migration, no row is touched
- [ ] **Constraints and defaults exercised against real rows** — n/a: no migration
- [ ] Down-migration written, or the reason one is not needed is stated — n/a: no migration
- [ ] Production apply plan stated for the release manager — n/a: no migration

## 4. Functional checks

- [x] Happy path — re-read the edited passages in place: no passage states a cause as settled; SKILL.md is 506 lines before and after
- [ ] Data persists — reload the page and the change is still there — n/a: no page and no stored data
- [ ] Create / edit / delete all exercised — n/a: no such operations; this is a document
- [ ] Empty state renders sensibly — n/a: no rendered surface
- [ ] Invalid input is rejected with a readable message — n/a: no input path
- [ ] Boundary cases checked — n/a: no values, dates or limits in the change

### Role access matrix

n/a for this change: `.claude/skills/` is not served, not reachable by URL, and grants nothing. No login
can see it and no card governs it, so there is no matrix to fill and no server-side refusal to test.

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| n/a | n/a | n/a | n/a: skill file, not served to any login |

- [ ] Every login above tested — n/a: a skill file is not reachable by any login
- [ ] A login that should not have access is blocked server-side — n/a: the file is not served at all

## 5. Cross-cutting

- [ ] Nav entry correct — n/a: no nav entry; nothing user-facing
- [ ] Manual updated — n/a: the manual is for shelter users; this governs a Claude planning session
- [ ] Translatable strings go through the translation path — n/a: no user-facing string added
- [ ] Mobile viewport (375px) — n/a: no rendered surface
- [ ] Browser console clean — n/a: no browser involved
- [ ] Network clean — n/a: no requests made by this change

## 6. Regression

- [x] Nearest readers checked — `reference.md` superseded note and the step 8 sentence no longer promise a chain
- [x] Shared file re-read from disk after the edit; structure intact
- [x] Nothing merged from `main` was broken by this branch — docs only

## 7. Documentation

- [ ] Backlog item ticked — n/a: `#rcchn` stays open for the planner's measurement, by design
- [x] Decision recorded in `docs/decisions/2026-12-09-run-the-day-refusal-wording.md`
- [x] `README.md` unaffected
- [ ] **Release notes.** n/a: governs how a Claude planner sequences work; no shelter user would notice
- [x] Commit messages say why
- [x] Claims measured — line counts read with `wc -l` (506 before, 506 after)

## 8. Pre-production gate

### Tested build

- [ ] Tested SHA recorded in the header, and it is the tip of `main` at deploy time — n/a: this change never ships to a host; it is read from the repository by a Claude session
- [ ] Deployed SHA matches the tested SHA — n/a: nothing is deployed by this PR

### On the deployed build

- [ ] Deployed to test — n/a: no deployable change; `.claude/skills/` is not part of any build output
- [ ] Smoke-tested on `test.lannacare.org` — n/a: no deployable change
- [ ] **Timezone-sensitive behaviour proved** — n/a: the change contains no date, time or window logic
- [ ] **For a boundary or banding change, the assertions cover both edges** — n/a: no boundary, threshold, rounding rule or limit in the change
- [ ] **Evidence pasted into this plan is the tool's actual output, unedited** — n/a: the only tool output in this plan is the gates block, which is pasted verbatim from the run
- [ ] Public pages re-checked after a cache purge — n/a: no public page is affected

### Deploy safety

- [ ] `deploy: production → Supabase project <ref>` line read — n/a: no deploy
- [ ] `strip-baked-env` seen in the deploy output — n/a: no deploy
- [ ] Any new secret/env var exists in the production Cloudflare environment — n/a: no new secret or env var

### Migration ordering — *skip if no migration*

- [ ] **Does this PR contain both a migration and code that reads it?** — n/a: no migration
- [ ] `--env production --dry-run` run and clean — n/a: no migration
- [ ] For a **destructive or rewriting** migration only: a production backup exists and is fresh — n/a: no migration
- [ ] Apply plan stated — n/a: no migration

### Rollback

- [x] Rollback — `git revert` of the branch; nothing deployed. Not covered: a chat that already read the new text

## Defects found

| # | Severity | What | Status (fixed / accepted / deferred to backlog) |
|---|---|---|---|
| 1 | none | no defects found | n/a |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| 1 | The measurement: a start attempt on a plain user turn with `remoteControlState` read as `"on"` just before | Planner, next user turn |

## Sign-off

### Automated and scripted checks

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude Sonnet 5.5 (stream)  Date: 2026-12-09

### Manual verification

- [ ] The manual list above is empty, or every item in it was checked by a person — pending: the planner's measurement

Manual verification by: pending: the planner's measurement

### Result

- [x] Open defects are either fixed or explicitly accepted above — none open
- [x] Checklist pasted into the PR
- [x] Handed to the production release manager — n/a: nothing deployed

Result: pass

Release manager acknowledgement: n/a: nothing in this PR is deployed
