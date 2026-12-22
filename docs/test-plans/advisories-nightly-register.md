# Feature test plan — advisories-nightly-register

## Header

| | |
|---|---|
| Feature | Point the `Advisories` nightly at `npm run audit:register` instead of `npm run audit:prod`, so it fails on something **new** rather than on a registered, assessed-unreachable advisory |
| Backlog item | `docs/backlog.md` → none — a finding from the `0.59.2` release, raised to Lutan and answered by him in chat on 2026-12-22 (*"Move it to audit:register"*). **No backlog item was written: he has not been asked for one** |
| Branch / worktree | `claude/advisories-nightly-register` @ `C:\Development\Animal_Shelter_advisories-nightly-register` |
| Dev server | not started — a workflow file, two comments and a decision file; nothing in the app changes |
| PR | opened from this branch |
| Tested by / date | Claude (release manager session) / 2026-12-22 |
| Carries a migration? | no |
| Tested at SHA | `8c0b68df3` + this branch's commits |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for — one line of `.github/workflows/advisories.yml` changes the command; the rest is the comment that misled two months of readers, the same stale claim in `scripts/audit-register.mjs`'s header, and a decision file
- [x] Files/areas touched listed — `.github/workflows/advisories.yml`, `scripts/audit-register.mjs` (header comment only, **no logic**), `docs/decisions/2026-12-22-advisories-nightly-asks-the-register.md`, this plan. **No `src/`, no `worker/`, no migration, no `package.json`**
- [x] Cards affected identified — **none.** A scheduled workflow grants nobody anything and draws no tile
- [x] Anything explicitly **out of scope** written down — (a) the `glob` dependency itself: an `overrides` entry was one of the three options and **he chose this one instead**, so `glob 10.3.3` still arrives through `@node-minify/core`; (b) `npm run audit:prod`, unchanged, still used by the release step; (c) CI's PR `audit` job, untouched, `continue-on-error` and all; (d) the register's own contents

**Why this is not the thing `CLAUDE.md` forbids, which is the only real risk here.** The rule is *"Do not change `advisories.yml` … to make the red go away."* **The red is not going away — the question is changing.** `audit-register.mjs` still exits 1 on any unregistered high or critical, on a registered entry whose `mustStayAbsent` reason has started matching again, and on an expired `reviewBy`; it exits 2 when npm gives no readable answer, because a guard that cannot check must not pass. Nothing was made `continue-on-error`, no timeout or retry was added, and no advisory was silenced. **Lutan was shown three options and chose this one in writing.**

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — run before the first commit: branch is `8c0b68df3`, `main` as of the `0.59.2` record merge
- [ ] `node scripts/gates.mjs` — n/a: no TypeScript, no app code. The change is one YAML line, two comments and a document; `check-docs-only.mjs` is what gates the heavy jobs, and paperwork rule 1 says not to touch code to make a check run
- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit
- [x] **The changed workflow was RUN, not reasoned about** — see §4. `advisories.yml` carries `workflow_dispatch`, so it was dispatched **on this branch before the PR was opened**
- [x] YAML still well-formed after the edit — the `- run:` step reads `npm run audit:register`, 36 comment lines, **no tab characters**; and the dispatched run parsed and executed it, which is the stronger proof
- [x] **Line endings preserved** — both files are `i/lf w/crlf`; the edit script normalised to `\n`, edited, and wrote back `\r\n`, and `git ls-files --eol` still reads `i/lf w/crlf` for both. `git diff --stat` is 23 insertions and 5 deletions across the two, not a whole-file rewrite

## 3. Schema and data — *skip if no migration*

- [ ] Migration number is one above the highest on `main` — n/a: no migration in this PR
- [ ] `--status` reviewed — n/a: this PR reads no database
- [ ] Applied to dev — n/a: no migration
- [ ] File is re-runnable — n/a: no migration
- [ ] Existing rows still read correctly — n/a: this PR reads no database
- [ ] Constraints exercised against real rows — n/a: no migration
- [ ] Down-migration written, or why not — n/a: no migration. **Reverting this PR is reverting one YAML line**

## 4. Functional checks

- [x] **Happy path works end to end — proved by a real run, not by reading the imports.** `gh workflow run advisories.yml --ref claude/advisories-nightly-register` → **run `50981902304`, `completed success`**. Its log, verbatim:

```
> lanna-animal-care@0.59.2 audit:register
> node scripts/audit-register.mjs

note: GHSA-5j98-mcp5-4vw2: no build present, so "the built Worker bundle (checked only when a build is
present; reported as not checked otherwise)" was not checked.
registered: GHSA-5j98-mcp5-4vw2 (glob, high) glob CLI: Command injection via -c/--cmd executes matches
with shell:true
audit-register: 1 high/critical advisory, all registered and still unreachable.
```

- [x] **The thing that actually needed proving: the job does no `npm ci` and no build, so does the script run without `node_modules`?** Yes — it imports only node builtins (`node:child_process`, `node:fs`, `node:path`), its `walk()` skips `node_modules`, and `npm audit` answers from the lockfile. **The dispatched run is the evidence; the import list is only why it was expected to work**
- [x] **The one limitation, found by that run and written down rather than left** — the `note:` line. One `mustStayAbsent` pattern reads the built Worker bundle, which needs a build the job does not do, so the script reports it as **not checked** instead of passing it silently. **CI's own `audit` job also does checkout and `setup-node` with no `npm ci` and no build**, so it has always printed the same note: the nightly is now exactly as strong as the PR job, which is what "asks the same question" means. The pattern that matters most — anything invoking the `glob` binary — is read from the repository and **was** checked
- [ ] Data persists — n/a: no data
- [ ] Create / edit / delete all exercised — n/a: no CRUD surface
- [ ] Empty state renders sensibly — n/a: no screen
- [ ] Invalid input is rejected with a readable message — n/a: no input. The script's own refusals are its exit codes, listed in §1
- [x] Boundary cases checked — **the failure direction is the one that matters and it is argued rather than demonstrated**, and that is stated as a gap in *Defects found*: no unregistered high advisory exists today to make it go red on, so the exit-1 path was not exercised on this branch. It is the same code path CI's PR job has used since 2026-10-28

### Role access matrix

A scheduled GitHub workflow. No login reaches it and no card governs it.

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| any app login | nothing here | a CI workflow is not an app surface | n/a: no app surface in this PR |

- [ ] Every login above tested — n/a: no app surface
- [ ] A login that should not have access is blocked server-side — n/a: no app surface

## 5. Cross-cutting

- [ ] Nav entry correct — n/a: no nav change
- [ ] Manual updated — n/a: the manual describes the app, not CI
- [ ] Translatable strings go through the translation path — n/a: no user-facing string
- [ ] Mobile viewport (375px) — n/a: no screen
- [ ] Browser console clean — n/a: no screen
- [ ] Network clean — n/a: no screen

## 6. Regression

- [x] The pages nearest the change still work — n/a by shape; the nearest *thing* is CI's own `audit` job, read in full and **unchanged**: still `continue-on-error: true`, still the 90-second timeout with one retry, still gated on `deps-changed`
- [x] Any shared file touched checked from a second place — `scripts/audit-register.mjs` is now invoked from **two** workflows. Its header comment was the only edit, and `npm run audit:register` was run locally (exit 0, same one registered advisory) as well as in the dispatched job
- [x] Nothing merged from `main` during `sync` was broken by this branch — `sync` fast-forwarded cleanly to `8c0b68df3` and the dispatched run was made from this branch's own tip

## 7. Documentation

- [x] Backlog item ticked in `docs/backlog.md` **on this branch** — n/a: this closes no backlog item, because none was ever filed. **Nothing was written to the backlog**: `CLAUDE.md` forbids it without his yes, and he has not been asked
- [x] Non-obvious design choices added as a new file in `docs/decisions/` — `2026-12-22-advisories-nightly-asks-the-register.md`, which records the measurement, why this is not the forbidden change, how it was proved, and what to watch
- [x] `README.md` still accurate — unchanged; it does not describe the nightly
- [ ] **Release notes.** — n/a: nobody using the app would notice. No file under `src/app/`, `src/components/`, `src/lib/manual/`, `src/lib/i18n/` or `worker/` is touched; this changes what a scheduled job asks
- [x] Commit messages say why, not just what
- [x] **Claims in commit messages and decision files were measured, not reasoned** — the last green nightly (`2026-10-23`) and the run count come from `gh run list`; the four `glob` advisories and their individual severities from `npm audit --json`, **not** from the text report's grouped heading; the installed versions (`10.3.3` under `@node-minify/core`, `13.0.6` top level) from the two `package.json` files on disk; and the change itself from a dispatched run

## 8. Pre-production gate

### Tested build

- [ ] Tested SHA recorded in the header, and it is the tip of `main` at deploy time — n/a: **nothing deploys.** A workflow file changes what GitHub runs, not what any environment serves
- [ ] Deployed SHA matches the tested SHA — n/a: as above

### On the deployed build

- [ ] Deployed to test — n/a: not deployable. The equivalent was done and is better: the workflow was **dispatched on the branch** and its output read
- [ ] Smoke-tested on `test.lannacare.org` — n/a: no app surface
- [ ] **Timezone-sensitive behaviour proved** — n/a: no app behaviour is touched, and one line anyway because the subject is a scheduled job: the cron is `17 6 * * *` **UTC** and is unchanged by this PR
- [ ] **For a boundary or banding change, the assertions cover both edges** — n/a: no band or boundary
- [x] **Evidence pasted into this plan is the tool's actual output, unedited** — the §4 block is the dispatched run's log
- [ ] Public pages re-checked after a cache purge — n/a: no public page

### Deploy safety

- [ ] `deploy: production → Supabase project <ref>` line read — n/a: no deploy
- [ ] `strip-baked-env` seen in the deploy output — n/a: no deploy
- [ ] Any new secret/env var exists in the production Cloudflare environment — n/a: **no secret, no env var, no `wrangler.jsonc` change.** The workflow's `permissions: contents: read` is unchanged

### Migration ordering — *skip if no migration*

- [ ] Does this PR contain both a migration and code that reads it? — n/a: no migration
- [ ] `--env production --dry-run` run and clean — n/a: no migration
- [ ] For a destructive migration: a production backup exists — n/a: no migration
- [ ] Apply plan stated — n/a: no migration

### Rollback

- [x] Rollback position stated, **including what it does not cover** — revert the one `- run:` line and the nightly fails on any high again, immediately, with no other consequence. **What it does not cover:** the two months of red are history and reverting does not un-send those emails; and a revert without reading the decision file would look like a fix rather than the reversal of his decision, which is why the file says so in as many words

## Defects found

| # | Severity | What | Status (fixed / accepted / deferred to backlog) |
|---|---|---|---|
| 1 | medium | **The nightly asked a different question from the PR gate for two months and nobody noticed**, because the workflow's own comment said they ran the same command. Last green run `2026-10-23`; about 58 failures | **fixed in this PR** — the command now matches, and both stale comments (the workflow's and `audit-register.mjs`'s header) are corrected so the next reader is not misled the same way |
| 2 | low | **The exit-1 path was not exercised on this branch.** There is no unregistered high advisory today to make it go red on, so "it still fails on something new" is argued from the code and from CI's use of the same path since 2026-10-28, **not demonstrated here** | accepted and stated rather than glossed. A fixture that fakes an advisory would test the fixture; the honest position is that the green was proved and the red was not |
| 3 | low | **One `mustStayAbsent` pattern cannot be checked without a build** and the run says so (`no build present … was not checked`) | accepted — **not a regression**: CI's `audit` job never built either, so this has always been the case on both paths. Recorded in the decision file, with the reason not to add a build to close it |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| 1 | **The first scheduled run after this merges is green** — 06:17 UTC daily. The dispatched run proves the command works; the scheduled trigger is the same workflow on the same ref, so this is confirmation rather than a new risk | `gh run list --workflow advisories.yml`, by anyone, the morning after |
| 2 | **That the next genuinely new high advisory does turn it red.** Nothing can check this until one is published; `GHSA-5j98-mcp5-4vw2`'s entry expires `2027-01-28`, which will do it if nothing else does first | whoever is next in the repository when that happens |

## Sign-off

### Automated and scripted checks

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude (release manager session)  Date: 2026-12-22

### Manual verification

- [x] The manual list above is empty, or every item in it was checked by a person — n/a: neither row can be checked by a person today. Row 1 needs tomorrow's 06:17 UTC run; row 2 needs an advisory nobody has published. **Both are stated rather than signed**

Manual verification by: n/a: nothing for a person to look at. The change was proved by dispatching the workflow and reading its log (§4); the two outstanding rows are future events, not unchecked work

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [x] Checklist pasted into the PR
- [ ] Handed to the production release manager — n/a: this session is the production release manager

Result: pass with accepted defects
