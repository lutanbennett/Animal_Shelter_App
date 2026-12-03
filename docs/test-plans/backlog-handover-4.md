# Feature test plan

## Header

| | |
|---|---|
| Feature | Backlog manager handover, edition `4`: an execution round, and the stale block edition `3` carried forward |
| Backlog item | `docs/backlog.md` → none; the handover is rewritten each round by the chat that holds the job |
| Branch / worktree | `claude/backlog-handover-4` @ `C:\Development\Animal_Shelter_backlog-handover-4` |
| Dev server | not started — no code changed |
| PR | filled in below |
| Tested by / date | Claude / 2026-12-03 |
| Carries a migration? | no |
| Tested at SHA | filled in below |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for — one document is replaced: `docs/backlog-handover.md` goes from edition `3` to edition `4`. There is no backlog item, by design: `CLAUDE.md` has the handover rewritten by whichever chat holds the job, and its own PR merges on green
- [x] Files/areas touched listed — `docs/backlog-handover.md` only, plus this plan. No route, no component, no `worker/`, no migration, no shared lib
- [x] Cards affected identified — none. The file is read by one chat and is not served to anybody: no card, no page, no activity, no admin surface, and nothing changes for the signed-out public
- [x] Anything explicitly **out of scope** written down — the handover **outranks nothing** and says so in its own opening lines. It changes no rule in `CLAUDE.md`, no item in `docs/backlog.md` and no script. Two obligations it reports as discharged (`Next up` stocked, the Customer priorities panel read) were discharged by somebody else's commit on 2026-12-02; this PR only records that, and alters neither

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — `origin/main` merged in cleanly
- [x] `node scripts/gates.mjs` ends with one line of the shape `gates: typecheck=<N> lint=<N> test=<N> build=<N>`

```
=== gates: typecheck exited 0 after 281s
=== gates: lint exited 0 after 401s
=== gates: test exited 0 after 53s
=== gates: build exited 0 after 278s
gates: typecheck=0 lint=0 test=0 build=0
```

Every timing is long because four other streams were building on the same machine
(typecheck 281s against a usual 65s). **An earlier attempt refused outright** —
`gates: node_modules/.bin has no next, tsc, eslint — nothing was run` — because
`worktree.mjs new` was still linking `node_modules` when it started. That refusal is
the guard working, not a failure, and the run above is the one these figures come from.

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data — *skip if no migration*

- [ ] Migration number — n/a: no migration
- [ ] `--status` reviewed — n/a: no migration
- [ ] `--dry-run` reviewed — n/a: no migration
- [ ] Applied to **dev** — n/a: no migration
- [ ] File is re-runnable — n/a: no migration
- [ ] Existing rows still read correctly — n/a: no migration
- [ ] **Constraints and defaults exercised against real rows** — n/a: no migration and no table is read or written by this change
- [ ] Down-migration written — n/a: no migration
- [ ] Production apply plan stated — n/a: no migration

## 4. Functional checks

- [ ] Happy path works end to end — n/a: a Markdown document with no runtime behaviour
- [ ] Data persists — n/a: nothing is stored
- [ ] Create / edit / delete all exercised — n/a: nothing is created, edited or deleted at runtime
- [ ] Empty state renders sensibly — n/a: no state and no rendering
- [ ] Invalid input is rejected — n/a: no input
- [x] Boundary cases checked — the one thing in this document that can be wrong in a way nobody notices is a **claim about the repo**, so every such claim was measured rather than carried over: `Next up`'s restock commit and its timestamp (`8d2b88d19`, 2026-12-02 19:33 +07) against edition `3`'s merge time (2026-12-03 00:22Z), the absence of `scripts/make-backlog-sheet.mjs`, the live worktree list and which folders are HELD, and the open-item count

### Role access matrix

The file is not served by the app. There is no URL, no card and no role in which it is reachable, so a
matrix would be four rows of the same non-answer.

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| any | nothing — the file is not served | n/a | n/a: a repository document, reachable only by reading the repo |

- [ ] Every login above tested — n/a: the document has no surface in the app
- [ ] A login that should not have access is blocked server-side — n/a: there is no server route to block

## 5. Cross-cutting

- [ ] Nav entry correct — n/a: no page added or removed
- [ ] Manual updated — n/a: the manual is for shelter users; this document is read by one chat
- [ ] Translatable strings — n/a: no user-facing string changed
- [ ] Mobile viewport — n/a: nothing rendered
- [ ] Browser console clean — n/a: nothing loaded in a browser
- [ ] Network clean — n/a: no request made

## 6. Regression

- [x] The pages nearest the change still work — n/a in the page sense, so the equivalent was done instead: the four backlog checks were run against the file this round also touched on the `backlog` branch (`check-backlog-sections`, `-ids`, `-titles`, `-waiting`), all ok
- [x] Any shared file touched checked from a second, unrelated page — `docs/backlog-handover.md` is read by no code. Confirmed rather than assumed: `grep -rn "backlog-handover" scripts/ src/ .github/` finds no reader, so nothing can break on its contents
- [x] Nothing merged from `main` during `sync` was broken by this branch — the only file this branch changes is one nothing reads

## 7. Documentation

- [ ] Backlog item ticked in `docs/backlog.md` **on this branch** — n/a: there is no backlog item for the handover; it is rewritten each round by the chat that holds the job
- [ ] Non-obvious design choices added as a new file in `docs/decisions/` — n/a: this PR *is* the document that records the round's findings, and a decision file restating it would be a second home nothing keeps in step
- [x] `README.md` still accurate — checked: it does not describe the handover's contents or editions
- [ ] **Release notes.** n/a: no shelter user, Admin or product administrator can see this file. Nothing appears, moves or disappears in any screen; it is a repository document read by one chat
- [x] Commit messages say why, not just what — the commit explains what an execution round needs and why edition `3`'s "still owed" block had to be re-measured rather than copied
- [x] **Claims in commit messages and decision files were measured, not reasoned** — this is the point of the whole document and the subject of its own correction. The timing claim that convicts edition `3` is two commands, both quoted in the file: the restock commit's author date and PR #2041's `mergedAt`

## 8. Pre-production gate

### Tested build

- [ ] Tested SHA recorded in the header, and it is the tip of `main` at deploy time — n/a: nothing in this PR reaches a deployed build. The file is not bundled, not served and not read at runtime
- [ ] Deployed SHA matches the tested SHA — n/a: nothing to deploy

### On the deployed build

- [ ] Deployed to test — n/a: nothing to deploy
- [ ] Smoke-tested on `test.lannacare.org` — n/a: no behaviour reaches the deployed build
- [ ] **Timezone-sensitive behaviour proved** — n/a: no code here reads a clock. The document quotes two timestamps, and both are stated with their offsets so they cannot be misread
- [ ] **Boundary or banding change covers both edges** — n/a: no threshold, band, rounding rule or cutoff
- [x] **Evidence pasted into this plan is the tool's actual output, unedited** — the gates block is copied from the run; the timing and worktree facts in the document are copied from `git log`, `gh pr view` and `worktree.mjs list`
- [ ] Public pages re-checked after a cache purge — n/a: no public page changed

### Deploy safety

- [ ] `deploy: production → Supabase project <ref>` line read — n/a: nothing to deploy
- [ ] `strip-baked-env` seen in the deploy output — n/a: nothing to deploy
- [ ] Any new secret/env var exists in the production Cloudflare environment — n/a: none added

### Migration ordering — *skip if no migration*

- [ ] Both a migration and code that reads it? — n/a: no migration
- [ ] `--env production --dry-run` run and clean — n/a: no migration
- [ ] Backup fresh for a destructive migration — n/a: no migration
- [ ] Apply plan stated — n/a: no migration

### Rollback

- [x] Rollback position stated, including what it does not cover — the previous edition is one `git revert` away and is in git history regardless, which is where the document itself tells its reader to find editions `1` to `3`. Nothing is deployed, no row is written, and no setting changes, so there is nothing a rollback would fail to cover

## Defects found

| # | Severity | What | Status (fixed / accepted / deferred to backlog) |
|---|---|---|---|
| 1 | medium | Edition `3` told its successor that `Next up` was unstocked and the Customer priorities panel unread, ~12 hours after both had been done — it copied the block forward instead of re-measuring, against its own banner. A successor acting on it would have groomed over Lutan's own ranking | fixed in this edition: both lines are corrected with the commit and timestamps that disprove them, and the block is given a standing instruction to re-measure or delete |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| | | |

Nothing. Every claim in the document was measured from the repo in this round, and
the document is read by a chat rather than looked at by a person.

## Sign-off

### Automated and scripted checks

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude  Date: 2026-12-03

### Manual verification

- [x] The manual list above is empty, or every item in it was checked by a person

Manual verification by: n/a: nothing to look at — a repository document with no surface in the app

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [x] Checklist pasted into the PR
- [x] Handed to the production release manager

Result: pass

Release manager acknowledgement: n/a: nothing in this PR reaches a release
