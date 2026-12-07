# Feature test plan

## Header

| | |
|---|---|
| Feature | Planner handover edition `783` — a delta against `782` covering the nine planned streams merged on 2026-12-07 |
| Backlog item | `docs/backlog.md` → none. A handover is process bookkeeping and carries no backlog item, by the same reasoning as every previous edition |
| Branch / worktree | `claude/planner-handover-783` @ `C:\Development\Animal_Shelter_planner-handover-783` |
| Dev server | `node scripts/worktree.mjs dev` → `http://localhost:3001` — not started; this PR changes one documentation file |
| PR | see below |
| Tested by / date | Claude (planner session) / 2026-12-07 |
| Carries a migration? | no |
| Tested at SHA | `7a87abb28` (the commit this plan is filled in against; the plan commit itself follows) |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for — rewrites `docs/planner-handover.md` as edition `783`; no backlog item, as above
- [x] Files/areas touched listed — `docs/planner-handover.md` and `docs/test-plans/planner-handover-783.md`. No route, no `worker/`, no migration, no shared lib
- [x] Cards affected identified — **none.** The file is read by a planner chat and by nobody through the app, so no card's behaviour changes, and admin and the signed-out public are unaffected
- [x] Anything explicitly **out of scope** written down — the two mechanism changes the edition *recommends* are not made here: the `plan-day` skill's two short band rows are not edited, and `docs/decisions/2026-11-17-usage-comment-check-before-clearing.md` is not corrected. Both are named in the edition so the next planner can act on them; doing either in this PR would put a skill edit inside a bookkeeping change

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — `origin/main` merged in cleanly. It brought in `0497_uses_platform_storage.sql` and `docs/test-plans/storage-flag.md` from the `storage-flag` branch, which merged while this edition was being drafted; that changed a measured figure in the edition and the edition was corrected before this plan was filled in
- [x] `node scripts/gates.mjs` ends with one line of the shape `gates: typecheck=<N> lint=<N> test=<N> build=<N>`

```
=== gates: typecheck — npm run typecheck
=== gates: typecheck exited 0 after 111s
=== gates: lint — npm run lint
=== gates: lint exited 0 after 120s
=== gates: test — npm test
=== gates: test exited 0 after 42s
=== gates: build — npm run build
=== gates: build exited 0 after 131s
gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data — *skip if no migration*

- [ ] Migration number is one above the highest on `main` — n/a: no migration in this PR
- [ ] `node scripts/apply-migrations.mjs --status` reviewed before applying — n/a: no migration in this PR. The production status *was* read, twice, as evidence for the edition's first bullet; it applied nothing
- [ ] `node scripts/apply-migrations.mjs --dry-run` reviewed — n/a: no migration in this PR
- [ ] Applied to **dev** — n/a: no migration in this PR
- [ ] File is re-runnable — n/a: no migration in this PR
- [ ] Existing rows still read correctly after the change — n/a: no migration and no table is read by this change
- [ ] **Constraints and defaults exercised against real rows** — n/a: no migration in this PR
- [ ] Down-migration written, or the reason one is not needed is stated — n/a: no migration in this PR
- [ ] Production apply plan stated for the release manager — n/a: no migration in this PR. The edition does record that production is two files behind (`0496`, `0497`), which is a figure for the next planner, not an apply plan belonging to this PR

## 4. Functional checks

- [ ] Happy path works end to end — n/a: no runtime surface; the file is read by a chat, not served
- [ ] Data persists — n/a: no runtime surface
- [ ] Create / edit / delete all exercised — n/a: no runtime surface
- [ ] Empty state renders sensibly — n/a: no runtime surface
- [ ] Invalid input is rejected with a readable message — n/a: no input
- [ ] Boundary cases checked — n/a: no input

### Role access matrix

n/a for this change: the file is not served to any login, so there is nothing to
analyse by card. The table is left as the template's, deliberately unfilled,
rather than invented.

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| admin | — | — | n/a: not served to any login |
| exactly `<card key>` | — | — | n/a: not served to any login |
| signed out | — | — | n/a: not served to any login |

- [ ] Every login above tested — n/a: the file is not reachable through the app by any login
- [ ] A login that should not have access is blocked server-side — n/a: there is no route to hit

## 5. Cross-cutting

- [ ] Nav entry correct (`src/app/NavLinks.tsx`) — n/a: not touched, and the file has no nav entry
- [ ] Manual updated (`src/lib/manual/en.ts`) — n/a: the manual is for shelter users; a planner handover is not a product feature
- [ ] Translatable strings go through the translation path — n/a: no user-facing string added
- [ ] Mobile viewport (375px) — n/a: no rendered surface
- [ ] Browser console clean — n/a: no rendered surface
- [ ] Network clean — n/a: no rendered surface

## 6. Regression

- [x] The pages nearest the change still work — none: nothing imports or reads `docs/planner-handover.md` at runtime. Verified rather than assumed: `grep -rn "planner-handover" src/ worker/ scripts/` returns **nothing at all** — no code anywhere reads this file. (My first draft of this line claimed it returned `check-release-handover.mjs`; running it showed that script does not reference this file either, so the line was corrected before the plan was committed.)
- [ ] Any shared file touched checked from a second, unrelated page — n/a: no shared file touched; the only other file in this PR is this plan
- [x] Nothing merged from `main` during `sync` was broken by this branch — the sync brought a migration and a test plan from `storage-flag`; this branch touches neither, and the gates ran after the merge

## 7. Documentation

- [ ] Backlog item ticked in `docs/backlog.md` **on this branch** — n/a: a handover has no backlog item. Three findings from today's merged PRs were filed on the `backlog` branch instead, which is where they belong (`#stgpr`, `#stdrf`, `#bkprn`)
- [ ] Non-obvious design choices added as a new file in `docs/decisions/` — n/a: no design choice. The edition *recommends* two mechanism changes and makes neither, so there is nothing decided here to record
- [x] `README.md` still accurate — unchanged by this PR and it does not describe the handover
- [ ] **Release notes.** — n/a: nothing a shelter user, an Admin or a product administrator could notice. The file is read by a planner chat only, is not served by any route, and nothing appears, moves or disappears in the app
- [x] Commit messages say why, not just what
- [x] **Claims in commit messages and `docs/decisions.md` were measured, not reasoned.** Every figure in the edition came from a command run today: the nine actuals from `gh pr view <n> --json comments`, the seven floors from those comments' own `tokens` and `messages`, the production status from `apply-migrations.mjs --status --env production` run twice, the open-item count from `check-backlog-waiting`, and `776`'s carry-over read from `6156113ca` and each line checked against the live backlog. **The two streams whose `messages` were not captured are named as such rather than estimated**, and the three identical floor readings are recorded with no cause offered, as the skill requires

## 8. Pre-production gate

### Tested build

- [ ] Tested SHA recorded in the header, and it is the tip of `main` at deploy time — deferred: production release manager. This PR ships no code, so it has no tested build of its own
- [ ] Deployed SHA matches the tested SHA — deferred: production release manager

### On the deployed build

- [ ] Deployed to test: `npm run deploy:test` — deferred: production release manager. Nothing in this PR reaches a deployed build
- [ ] Smoke-tested on `test.lannacare.org` — deferred: production release manager
- [ ] **Timezone-sensitive behaviour proved** — deferred: production release manager. This PR contains no logic and derives no date; the dates in the edition are prose
- [ ] **For a boundary or banding change, the assertions cover both edges** — deferred: production release manager. The band *rows* discussed in the edition are a planning instrument, not code, and this PR does not change them
- [x] **Evidence pasted into this plan is the tool's actual output, unedited** — the gates block above is the closing lines of the run as printed, including its per-gate timings
- [ ] Public pages re-checked after a cache purge — deferred: production release manager

### Deploy safety

- [ ] `deploy: production → Supabase project <ref>` line read — deferred: production release manager
- [ ] `strip-baked-env` seen in the deploy output — deferred: production release manager
- [ ] Any new secret/env var exists in the production Cloudflare environment — n/a: this PR adds no secret and no environment variable

### Migration ordering — *skip if no migration*

- [ ] **Does this PR contain both a migration and code that reads it?** — n/a: no migration and no code
- [ ] `--env production --dry-run` run and clean — n/a: no migration in this PR
- [ ] For a **destructive or rewriting** migration only: a production backup exists and is fresh — n/a: no migration in this PR
- [ ] Apply plan stated — n/a: no migration in this PR

### Rollback

- [x] Rollback position stated, **including what it does not cover** — `git revert` of this commit restores edition `782`. **What that does not cover:** nothing, in the app. No migration, no deployed artefact and no user-visible behaviour is involved. **What it would cost:** a planner chat reading `782` would act on its production migration figure, which is now two files out of date — so reverting is safe for the repository and misleading for the next planner, which is the only risk worth stating

## Defects found

| # | Severity | What | Status (fixed / accepted / deferred to backlog) |
|---|---|---|---|
| 1 | low | The edition is **221 lines against the ~150-line target** set on 2026-10-20 | accepted — every section is delta against `782` and names something actionable; no content was cut to meet a line count, and the overrun is stated here rather than left for the next reader to notice |
| 2 | low | My first draft of the edition's lead bullet said production was **one** migration behind. `0497` merged from the `storage-flag` branch minutes later and made it two | fixed before the PR was opened — re-measured, the bullet rewritten to two files, and the near-miss written into the edition itself, because it is the same fault `782` was created to correct |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| — | Nothing. This PR changes one documentation file that is served by no route and read by no login, so there is no surface a person has to go and look at separately from the merge | — |

## Sign-off

### Automated and scripted checks

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude (planner session)  Date: 2026-12-07

### Manual verification

- [x] The manual list above is empty, or every item in it was checked by a person

Manual verification by: n/a: a documentation-only change with no rendered surface and no route; nothing for a person to look at

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [x] Checklist pasted into the PR
- [ ] Handed to the production release manager — n/a: a planner handover ships no code and is not part of a release; `docs/release-handover.md` is the release manager's file and is untouched

Result: pass with accepted defects

Release manager acknowledgement: n/a: this PR ships no code and is not part of a release
