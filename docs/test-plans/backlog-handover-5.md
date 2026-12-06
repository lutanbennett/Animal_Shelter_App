# Feature test plan — `backlog-handover-5`

## Header

| | |
|---|---|
| Feature | `docs/backlog-handover.md` rewritten as edition `5`: a delta over edition `4`, covering a round whose output was four public corrections, one large destructive action in a third party's Google account, and a hardware costing |
| Backlog item | `docs/backlog.md` → none. Asked for directly by Lutan in chat on 2026-12-06 (*"please write a handover so I can start a fresh chat"*). The handover is rewritten each round by the chat holding the job, so no item exists and none is ticked |
| Branch / worktree | `claude/backlog-handover` @ `C:\Development\Animal_Shelter_backlog-handover` |
| Dev server | not started — `n/a: documentation only, no runnable surface` |
| PR | #TBD |
| Tested by / date | Claude Opus 5 / 2026-12-06 |
| Carries a migration? | no |
| Tested at SHA | `7d9556050` plus this plan's own commit |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for — one existing
  documentation file, `docs/backlog-handover.md`, replaced with edition `5`; it matches what Lutan asked
  for in chat, there being no backlog item
- [x] Files/areas touched listed — `docs/backlog-handover.md` (rewritten) and
  `docs/test-plans/backlog-handover-5.md` (new). **No `src/`, no `worker/`, no `supabase/migrations/`,
  no shared libs, no scripts**
- [x] Roles affected identified — `n/a: no role is affected. The file is read by a Claude session, not served by the app, and grants nothing`
- [x] Anything explicitly **out of scope** written down — **three things, all deliberate.** (1) **Edition
  `4` is replaced, not appended to**, in the delta shape every edition prescribes for its successor; its
  rules on when the backlog session may build are not restated, and the file says where to read them.
  (2) **The correction owed in `docs/decisions/2026-12-06-drive-sharing-live-tree.md` is recorded, not
  made.** That sentence is wrong on `main` and the fix is a separate docs PR; making it here would mix a
  handover with a correction to another stream's decision file. (3) **No backlog item is created or
  ticked by this PR** — the six items filed this round went to the `backlog` branch, where they belong
- [x] **Claims in commit messages and decision files were measured, not reasoned** — every repository
  claim in the document was checked in this worktree rather than carried from the conversation:
  `check-backlog-ids.mjs`'s five-character `ITEM` regex, the absence of `ASSISTANT_LLM_*` from
  `.env.deploy.production`, `docs/self-hosted-model-runbook.md` having no vision model in its candidate
  table and twelve Windows-specific lines, and the wording of the revocation sentence in
  `2026-12-06-drive-sharing-live-tree.md` on `main`. **The figures the document quotes from outside the
  repo — Drive counts, prices, the 403 behaviour — were produced by commands run during the round and
  are quoted from their output, not recalled**

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — the worktree was cut from `origin/main` at the start of this
  round and `origin/main` has not moved under it; confirmed before the PR
- [x] `node scripts/gates.mjs` ends with the four-gate line — run in this worktree, output pasted
  exactly as printed:

```
=== gates: typecheck SKIPPED — only documents changed (CI's check job skips a docs-only diff too) (--all forces it)
=== gates: lint SKIPPED — only documents changed (CI's check job skips a docs-only diff too) (--all forces it)
=== gates: test SKIPPED — only documents changed (CI's check job skips a docs-only diff too) (--all forces it)
=== gates: build SKIPPED — only documents changed (CI's check job skips a docs-only diff too) (--all forces it)
gates: typecheck=skipped lint=skipped test=skipped build=skipped
```

**`skipped` is not `passed`, and this plan does not pretend otherwise.** All four gates declined to run
because the diff is documents only, which is the designed behaviour and is what CI's own check job does
with the same diff. **Nothing was verified by them**, and nothing needed to be: no TypeScript, no lint
target, no test and no bundle is touched by this change. Had any `src/` file been in the diff, these
lines would have been a failure to run the gates rather than a result.

## 3. Behaviour

- [ ] Happy path walked end to end — n/a: a repository document has no runtime path
- [ ] Create / edit / delete all exercised — n/a: nothing is created, edited or deleted at runtime
- [ ] Empty state renders sensibly — n/a: no state and no rendering
- [ ] Invalid input is rejected — n/a: no input
- [x] Boundary cases checked — the only thing in this document that can be wrong in a way nobody notices
  is a **claim about the repo**, so each was re-measured in this worktree rather than copied from the
  conversation that produced it. **One was found stale and corrected before commit**: the state section
  first listed five items filed this round, and `#adnav` was filed while this plan was being written, so
  the list now names six. A handover that undercounts its own round sends its successor looking for work
  that is already filed

### Role access matrix

The file is not served by the app. There is no URL, no card and no role in which it is reachable, so a
matrix would be rows of the same non-answer.

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| any | nothing — the file is not served | n/a | n/a: a repository document, reachable only by reading the repo |

- [ ] Every login above tested — n/a: the document has no surface in the app
- [ ] A login that should not have access is blocked server-side — n/a: there is no server route to block

## 4. Permissions

- [ ] Card-gated controls hidden when the card is absent — n/a: no control, no card, no screen
- [ ] Server action re-checks the same activity the control asks — n/a: no server action
- [x] No role is read by name anywhere in the change — checked: the document names Lutan and the
  Director as people, and names no `roles.key` and no role-keyed behaviour. Nothing in it is read by code

## 5. Cross-cutting

- [ ] Nav entry correct — n/a: no page added or removed
- [ ] Manual updated — n/a: the manual is for shelter users; this document is read by one chat
- [ ] Translatable strings — n/a: no user-facing string changed
- [ ] Mobile viewport — n/a: nothing rendered
- [ ] Browser console clean — n/a: nothing loaded in a browser
- [ ] Network clean — n/a: no request made

## 6. Regression

- [x] The pages nearest the change still work — n/a in the page sense, so the equivalent was done
  instead: the four backlog checks were run against the file this round also touched on the `backlog`
  branch (`check-backlog-sections`, `-ids`, `-titles`, `-waiting`), all ok at 58 open items
- [x] Any shared file touched checked from a second, unrelated page — `docs/backlog-handover.md` is read
  by no code. Confirmed rather than assumed: `grep -rn "backlog-handover" scripts/ src/ .github/` finds
  no reader, so nothing can break on its contents
- [x] Nothing merged from `main` during `sync` was broken by this branch — the only file this branch
  changes is one nothing reads

## 7. Documentation

- [ ] Backlog item ticked in `docs/backlog.md` **on this branch** — n/a: there is no backlog item for the
  handover; it is rewritten each round by the chat that holds the job
- [ ] Non-obvious design choices added as a new file in `docs/decisions/` — n/a: this PR *is* the document
  that records the round's findings, and a decision file restating it would be a second home nothing
  keeps in step
- [x] `README.md` still accurate — checked: it does not describe the handover's contents or editions
- [ ] **Release notes.** n/a: no shelter user, Admin or product administrator can see this file. Nothing
  appears, moves or disappears in any screen; it is a repository document read by one chat
- [x] Commit messages say why, not just what — the commit explains that the round's real output is the
  pattern behind its corrections rather than the work completed, and names the finding worth keeping
- [x] **Claims in commit messages and decision files were measured, not reasoned** — this is the subject
  of the document itself. Every repository claim was re-read in this worktree, and the one external claim
  the document leans on hardest (that 14 consecutive nightly backups disprove a 7-day Testing expiry) is
  derived from dump filenames listed during the round, not from recollection

## 8. Pre-production gate

### Tested build

- [ ] Tested SHA recorded in the header, and it is the tip of `main` at deploy time — n/a: nothing in this
  PR reaches a deployed build. The file is not bundled, not served and not read at runtime
- [ ] Deployed SHA matches the tested SHA — n/a: nothing to deploy

### On the deployed build

- [ ] Deployed to test — n/a: nothing to deploy
- [ ] Smoke-tested on `test.lannacare.org` — n/a: no behaviour reaches the deployed build
- [ ] **Timezone-sensitive behaviour proved** — n/a: no code here reads a clock. Where the document quotes
  a time it carries its offset, so it cannot be misread
- [ ] **Boundary or banding change covers both edges** — n/a: no threshold, band, rounding rule or cutoff
- [x] **Evidence pasted into this plan is the tool's actual output, unedited** — the gates block is copied
  from the run, including the four `SKIPPED` lines, which are reported as skipped rather than described
  as passes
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

- [x] Rollback position stated, including what it does not cover — the previous edition is one
  `git revert` away and is in git history regardless, which is where the document itself tells its reader
  to find editions `1` to `4`. Nothing is deployed, no row is written and no setting changes, so there is
  nothing a rollback would fail to cover

## Defects found

| # | Severity | What | Status (fixed / accepted / deferred to backlog) |
|---|---|---|---|
| 1 | low | The state section listed five items filed this round; `#adnav` was filed while this plan was being written, leaving the handover undercounting its own round | fixed before the PR: the list names six |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| | | |

Nothing. Every repository claim in the document was measured from this worktree, and the document is read
by a chat rather than looked at by a person.

## Sign-off

### Automated and scripted checks

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude  Date: 2026-12-06

### Manual verification

- [x] The manual list above is empty, or every item in it was checked by a person

Manual verification by: n/a: nothing to look at — a repository document with no surface in the app

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [x] Checklist pasted into the PR
- [x] Handed to the production release manager

Result: pass

Release manager acknowledgement: n/a: nothing in this PR reaches a release
