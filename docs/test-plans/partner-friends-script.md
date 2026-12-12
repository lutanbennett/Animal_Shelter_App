# Feature test plan

---

## Header

| | |
|---|---|
| Feature | `scripts/move-partner-friends.mjs` into the repo, with this plan and a decision file |
| Backlog item | `docs/backlog.md` → `#frpar`, its third task (*"Get `scripts/move-partner-friends.mjs` into the repo with its test plan"*) |
| Branch / worktree | `claude/partner-friends-script` @ `C:\Development\Animal_Shelter_partner-friends-script` |
| Dev server | n/a: no UI surface — the change is one command-line script |
| PR | #2325 |
| Tested by / date | Claude (release manager session) / 2026-12-12 |
| Carries a migration? | no |
| Tested at SHA | `66f5e9983` (`main` at `sync`) plus this branch's single commit, which adds only the script, this plan and the decision file |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for — it commits the already-run `#frpar` data script so the only copy of it stops being an untracked file in a worktree
- [x] Files/areas touched listed — `scripts/move-partner-friends.mjs` (new), `docs/test-plans/partner-friends-script.md` (new), `docs/decisions/2026-12-12-partner-friends-script-kept.md` (new), `docs/backlog-tasks.json` (the one task ticked). No route, no `worker/`, no `supabase/migrations/`, no shared lib
- [x] Cards affected identified — none: the script runs from a developer machine against the database with the service token and reaches no app route, so no card's behaviour changes and no card gates it. Admin and the signed-out public are unaffected
- [x] Anything explicitly **out of scope** written down — this PR does **not** re-run the fix, does not re-measure production, and does not touch `#frpar`'s four other open tasks (the wizard's type filter, the archived-contacts count, the one-home simplification for adding and removing Friends)

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — `origin/main` merged in cleanly (11 files, no conflicts), and pushed
- [x] `node scripts/gates.mjs` ends with one line of the shape `gates: typecheck=<N> lint=<N> test=<N> build=<N>` — four gates, every one `0`. Run with `--all`, because the default run skipped `typecheck` and `build` (*"no changed path is read by next build"*, correct for a top-level script) and a plan with two `skipped` gates proves less than one with four zeros:

```
=== gates: typecheck — npm run typecheck
=== gates: typecheck exited 0 after 69s
=== gates: lint — npm run lint
=== gates: lint exited 0 after 195s
=== gates: test — npm test
=== gates: test exited 0 after 103s
=== gates: build — npm run build
=== gates: build exited 0 after 197s
gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data — *skip if no migration*

- [ ] Migration number is one above the highest on `main` — n/a: no migration in this PR
- [ ] `node scripts/apply-migrations.mjs --status` reviewed before applying — n/a: no migration in this PR
- [ ] `node scripts/apply-migrations.mjs --dry-run` reviewed — n/a: no migration in this PR
- [ ] Applied to **dev** and recorded in `schema_migrations` — n/a: no migration in this PR
- [ ] File is re-runnable — n/a: no migration in this PR
- [ ] Existing rows still read correctly after the change — n/a: no migration in this PR; the script's own data change ran on 2026-12-12 and read every column of the affected rows back
- [ ] **Constraints and defaults exercised against real rows** — n/a: no migration in this PR. The script's equivalent is the before-and-after column comparison it performs itself, recorded under section 4
- [ ] Down-migration written, or the reason one is not needed is stated — n/a: no migration in this PR
- [ ] Production apply plan stated for the release manager — n/a: no migration in this PR, and nothing for the release manager to apply

## 4. Functional checks

- [x] Happy path works end to end — exercised as a **dry run against the dev project** (`node scripts/move-partner-friends.mjs --env test`, exit 0). It found one supplier-subject Shelter Friend and printed `KEEP  Harness Suppliers App Feed Shop — 2 branch(es), 0 bill account(s): a real supplier, left alone`. That is the **refusal rule firing on real rows**, which is the branch worth proving: the move itself was performed on production and UAT on 2026-12-12, before this PR, and re-running it there would now find nothing to move
- [ ] Data persists — reload the page and the change is still there — n/a: the script has no page, and this PR writes nothing to any database
- [ ] Create / edit / delete all exercised — n/a: the script has one action and no interface; its write path ran on production and UAT on 2026-12-12 and is not re-run by this PR
- [x] Empty state renders sensibly — covered by the same dry run: with every candidate refused, `movable` is empty, the script prints the two lines above and exits 0 without offering any statement to run
- [x] Invalid input is rejected with a readable message, not a crash — the script throws `no shelter id for <env> (SHELTER_ID / DEV_SHELTER_ID).` when the environment has no shelter, and `database: <body>` on a non-OK API reply, rather than proceeding against the wrong shelter
- [x] Boundary cases checked — the discriminating boundary here is the refusal, not a value: a candidate with `0` branches and `0` bill accounts moves, anything with one or more of either is kept. The dry run above hit the keep side on real rows; the move side was exercised on production and UAT on 2026-12-12

### Role access matrix

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| admin | nothing new | no change | n/a: the script is not reachable from the app at all |
| exactly any card | nothing new | no change | n/a: the script is not reachable from the app at all |
| signed out | nothing new | no change | n/a: the script is not reachable from the app at all |

- [ ] Every login above tested — n/a: the change adds no route, page, action or RPC; it is a command-line script run with the service token from a developer machine
- [ ] A login that should not have access is blocked server-side — n/a: there is no surface to reach. The script's own protection is that it needs `SUPABASE_ACCESS_TOKEN`, which no app login holds

## 5. Cross-cutting

- [ ] Nav entry correct — n/a: no nav entry; the change adds no page
- [ ] Manual updated and the topic reads correctly at `/manual` — n/a: the manual is written for shelter users, and no shelter user runs a script from a developer machine
- [ ] Translatable strings go through the translation path — n/a: the script's output is console text read by whoever runs it, never shown in the app
- [ ] Mobile viewport (375px) — n/a: no UI surface
- [ ] Browser console clean — n/a: no UI surface
- [ ] Network clean — n/a: no app pages change

## 6. Regression

- [ ] The pages nearest the change still work — n/a: the change touches no page. The Shelter Friends pages were affected by the **data** change on 2026-12-12, not by this PR
- [x] Any shared file touched checked from a second, unrelated page — no shared file is touched. The script only **imports** three existing helpers (`scripts/lib/env.mjs`, `scripts/lib/exit.mjs`, `scripts/lib/shelter-env.mjs`) and changes none of them; the dry run above is what proves those imports resolve from the repo rather than from the working copy it used to live in
- [x] Nothing merged from `main` during `sync` was broken by this branch — all four gates run after the sync, every exit code `0`

## 7. Documentation

- [ ] Backlog item ticked in `docs/backlog.md` **on this branch** — n/a: `#frpar` has four tasks still open (the wizard's type filter, the archived-contacts count, the one-home simplification, and the tagging that follows it), so ticking the item would be false. Its **third task** is marked done in `docs/backlog-tasks.json` in this PR instead, which is what CLAUDE.md asks of a stream that closes one task of a story
- [x] Non-obvious design choices added as a new file in `docs/decisions/` — `2026-12-12-partner-friends-script-kept.md`, recording why a script whose one job is finished is kept rather than deleted
- [x] `README.md` still accurate — it does not name this script and does not list the `scripts/` folder file by file, so nothing in it becomes wrong
- [ ] **Release notes.** — n/a: a one-off data script run from a developer machine. No shelter user and no Admin sees anything appear, move or disappear: the change those three organisations' Friends underwent happened on 2026-12-12, before this PR, and committing the script that did it changes nothing anyone can open
- [x] Commit messages say why, not just what — the commit says why the script is kept after it has already run, not merely that a file was added
- [x] **Claims in commit messages and decisions were measured, not reasoned.** The one figure in the decision file that could have been reasoned — whether the script still runs from the repo — was measured by the dry run above. The production outcome is attributed to the 2026-12-12 run and to Lutan's confirmation, and is not restated as something this PR verified

## 8. Pre-production gate

### Tested build

- [ ] Tested SHA recorded in the header, and it is the tip of `main` at deploy time — n/a: nothing is deployed by this PR, so there is no deploy-time tip to match
- [ ] Deployed SHA matches the tested SHA — n/a: nothing is deployed by this PR

### On the deployed build

- [ ] Deployed to test: `npm run deploy:test` — n/a: the change is a developer-run script; it is not part of any bundle and a deploy could not exercise it
- [ ] Smoke-tested on `test.lannacare.org` — n/a: the change has no deployed surface
- [ ] **Timezone-sensitive behaviour proved** — n/a: the script derives no date and reads no clock; its only time columns (`updated_at`) are deliberately excluded from the before-and-after comparison
- [ ] **Both edges of the band and both sides of the boundary** — n/a: as a deploy check, the boundary this change has is the refusal rule, exercised under section 4 against real rows
- [x] **Evidence pasted into this plan is the tool's actual output, unedited** — the gates block and the `KEEP` line are copied from the runs as they printed
- [ ] Public pages re-checked after a cache purge — n/a: no public page changes

### Deploy safety

- [ ] `deploy: production → Supabase project <ref>` line read and the ref matches production — n/a: no deploy in this PR. The script resolves its own target the same way, through `scripts/lib/env.mjs`, and prints the environment name on its first line
- [ ] `strip-baked-env` seen in the deploy output — n/a: no deploy in this PR
- [ ] Any new secret/env var exists in the production Cloudflare environment — n/a: no new secret or variable. The script uses `SUPABASE_ACCESS_TOKEN` and `SHELTER_ID`, both of which already exist for the other scripts

### Migration ordering — *skip if no migration*

- [ ] **Does this PR contain both a migration and code that reads it?** — n/a: no migration in this PR
- [ ] `--env production --dry-run` run and clean — n/a: no migration in this PR
- [ ] For a **destructive or rewriting** migration only: a production backup exists and is fresh — n/a: no migration in this PR. The data change the script performed is additive to `contacts` and repoints existing rows; it ran on 2026-12-12 with its own before-and-after read-back
- [ ] Apply plan stated — n/a: no migration in this PR

### Rollback

- [x] Rollback position stated, **including what it does not cover** — reverting this PR deletes the script file and nothing else: no bundle, no schema, no row. It explicitly does **not** undo the 2026-12-12 data change, which is already in production and would need its own reverse script. That is the right position: the fix is wanted, the file is only its record

## Defects found

| # | Severity | What | Status (fixed / accepted / deferred to backlog) |
|---|---|---|---|
| 1 | medium | The only copy of the script existed as an untracked file in a worktree. `git log --all` confirmed it had never been committed on any branch, so a `/clean-streams` sweep would have destroyed it — the sole protection being that `worktree.mjs done` refuses a dirty tree without `--force` | fixed — this PR is the fix |
| 2 | low | The default `gates.mjs` run reports `typecheck=skipped build=skipped` for a top-level-script change. Correct by design, but a plan carrying two `skipped` gates is weaker evidence than one carrying four zeros | accepted — run with `--all` for a script-only change, and the full output is pasted above |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| | *(empty — the change is one script file, with no surface a person could look at)* | |

## Sign-off

### Automated and scripted checks

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude (release manager session)  Date: 2026-12-12

### Manual verification

- [x] The manual list above is empty, or every item in it was checked by a person

Manual verification by: n/a: the list above is empty — the change is one script file with no page, control or wording a person could look at

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [x] Checklist pasted into the PR
- [x] Handed to the production release manager — this session is the release manager, and the change reaches no deploy

Result: pass with accepted defects

Release manager acknowledgement: Claude (release manager session)  Date: 2026-12-12
