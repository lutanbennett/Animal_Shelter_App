# Feature test plan

## Header

| | |
|---|---|
| Feature | Planner handover, edition `780`: fifteen streams' figures, the `.plan-day.md` fault for the second edition running, and the no-migration-number-in-a-brief rule |
| Backlog item | `docs/backlog.md` → none; `CLAUDE.md` has the handover rewritten by whichever chat holds the job, and its own PR merges on green |
| Branch / worktree | `claude/planner-handover-780` @ `C:\Development\Animal_Shelter_planner-handover-780` |
| Dev server | not started — no code changed |
| PR | #2106 |
| Tested by / date | Claude / 2026-12-05 |
| Carries a migration? | no |
| Tested at SHA | `1313d87a2` — the gates ran at `1461aa18d`; the two commits since add this plan and correct three stale facts in the document, and neither touches code, so the skipped-gates result is unchanged |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for — one document is replaced: `docs/planner-handover.md` goes from edition `779` to edition `780`. There is no backlog item by design, and Lutan asked for this edition by name in the same message that asked for batch 3
- [x] Files/areas touched listed — `docs/planner-handover.md` only, plus this plan. No route, no component, no script, no `worker/`, no migration, no shared lib
- [x] Cards affected identified — none. The file is read by one chat and is served to nobody: no card, no page, no activity, no admin surface, and nothing changes for the signed-out public
- [x] Anything explicitly **out of scope** written down — the handover **outranks nothing** and says so in its own opening lines. It changes no rule in `CLAUDE.md`, no item in `docs/backlog.md`, no skill and no script. It **recommends** one brief-block change (moving the usage comment to where a blocked stream still reaches it) and deliberately does not make it: `.claude/skills/plan-day/brief-blocks.md` is untouched in this PR

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — `origin/main` merged in cleanly (nothing to merge: the branch was cut from `0ac0863da`, which was `origin/main`'s tip, and the branch was pushed)
- [x] `node scripts/gates.mjs` run — **every gate reported `skipped`, not a number, because the diff is documents only.** That is the gates script's own designed behaviour and CI's `check` job skips a docs-only diff the same way; it is recorded here as what happened rather than written up as four passes. `--all` forces them and was not used: there is no TypeScript, no lint target and no test in this change for them to judge

```
=== gates: typecheck SKIPPED — only documents changed (CI's check job skips a docs-only diff too) (--all forces it)
=== gates: lint SKIPPED — only documents changed (CI's check job skips a docs-only diff too) (--all forces it)
=== gates: test SKIPPED — only documents changed (CI's check job skips a docs-only diff too) (--all forces it)
=== gates: build SKIPPED — only documents changed (CI's check job skips a docs-only diff too) (--all forces it)
gates: typecheck=skipped lint=skipped test=skipped build=skipped
```

- [x] CI green on the PR — read on the PR's own head commit before merging, not assumed; see the sign-off

## 3. Schema and data — *skip if no migration*

- [ ] Migration number — n/a: no migration
- [ ] `--status` reviewed — n/a: no migration
- [ ] `--dry-run` reviewed — n/a: no migration
- [ ] Applied to **dev** — n/a: no migration
- [ ] File is re-runnable — n/a: no migration
- [ ] Existing rows still read correctly — n/a: no migration
- [ ] **Constraints and defaults exercised against real rows** — n/a: no migration, and no table is read or written by this change
- [ ] Down-migration written — n/a: no migration
- [ ] Production apply plan stated — n/a: no migration. **The document itself names six migrations that production is behind on (`0482`–`0487`); applying them is Lutan's and is not part of this PR**

## 4. Functional checks

- [ ] Happy path works end to end — n/a: a Markdown document with no runtime behaviour
- [ ] Data persists — n/a: nothing is stored
- [ ] Create / edit / delete all exercised — n/a: nothing is created, edited or deleted at runtime
- [ ] Empty state renders sensibly — n/a: no state and no rendering
- [ ] Invalid input is rejected — n/a: no input
- [x] Boundary cases checked — the only thing in this document that can be wrong without anybody noticing is a **claim about the repo or about a merged stream**, so every one was measured in this round rather than carried forward: production's schema version from `check-production.mjs schema-version` (482 applied, latest `0481_hero_words.sql`) against `ls supabase/migrations/`; `main`'s tip and clean tree from `git log`/`git status`; the open-item count from `check-backlog-sections.mjs` (44); **every one of the twelve `stream-usage:` lines read from its own merged PR with `gh pr view --json comments`**, and the three missing ones searched for across every session transcript, archived included, before being recorded as `unmeasured`; the 99 stale `waiting:` tags counted with `grep -c`; and `trial-1.cooperjaidee.org` answering 200 while `trial-2` does not resolve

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

- [x] The pages nearest the change still work — n/a in the page sense, so the equivalent was done: the backlog checks that read the files this round also quotes were run (`check-backlog-sections.mjs`, ok — 44 open items, all above `## Completed`), and `check-planner-preflight.mjs` reports everything a planner needs reachable
- [x] Any shared file touched checked from a second, unrelated page — `docs/planner-handover.md` is read by no code. Confirmed rather than assumed: `check-release-handover.mjs` reads the **release** handover, not this one, and nothing under `scripts/`, `src/` or `.github/` reads this path, so nothing can break on its contents
- [x] Nothing merged from `main` during `sync` was broken by this branch — the branch was cut from `origin/main`'s tip and changes one file nothing reads

## 7. Documentation

- [ ] Backlog item ticked in `docs/backlog.md` **on this branch** — n/a: there is no backlog item for the handover; it is rewritten each round by the chat that holds the job
- [ ] Non-obvious design choices added as a new file in `docs/decisions/` — n/a: this PR *is* the document that records the round's findings, and a decision file restating it would be a second home nothing keeps in step
- [x] `README.md` still accurate — checked: it does not describe the handover's contents or editions
- [ ] **Release notes.** n/a: no shelter user, Admin or product administrator can see this file. Nothing appears, moves or disappears in any screen; it is a repository document read by one chat
- [x] Commit messages say why, not just what — the commit explains why each of the five sections is in this edition, rather than listing the sections
- [x] **Claims in commit messages and decision files were measured, not reasoned** — see §4's boundary line, which names the command behind each class of claim. Two claims are explicitly recorded as **not** measured in this round and dated as `779`'s: the machine-load and Defender readings, which the document says to treat as dated rather than disproved

## 8. Pre-production gate

### Tested build

- [ ] Tested SHA recorded in the header, and it is the tip of `main` at deploy time — n/a: nothing in this PR reaches a deployed build. The file is not bundled, not served and not read at runtime
- [ ] Deployed SHA matches the tested SHA — n/a: nothing to deploy

### On the deployed build

- [ ] Deployed to test — n/a: nothing to deploy
- [ ] Smoke-tested on `test.lannacare.org` — n/a: no behaviour reaches the deployed build
- [ ] **Timezone-sensitive behaviour proved** — n/a: no code here reads a clock. Every timestamp quoted in the document carries its zone (`Z` throughout, and the `10:38Z` priorities rewrite), so none can be misread
- [ ] **Boundary or banding change covers both edges** — n/a: no threshold, rounding rule or cutoff is changed. The bands the document reports are measurements, not code
- [x] **Evidence pasted into this plan is the tool's actual output, unedited** — the gates block is copied from the run; the twelve usage figures in the document are copied from `gh pr view --json comments`, and the floor arithmetic is `tokens − messages` on those figures and nothing else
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

- [x] Rollback position stated, including what it does not cover — edition `779` is one `git revert` away and is in git history regardless. Nothing is deployed, no row is written and no setting changes, so there is nothing a rollback would fail to cover. What a revert would **not** undo: nothing, because this PR's only effect is the text of a file

## Defects found

| # | Severity | What | Status (fixed / accepted / deferred to backlog) |
|---|---|---|---|
| 1 | medium | Three of fifteen merged streams posted no `stream-usage:` comment — 20%, the highest rate recorded — and no session ever wrote the line, so it is a skipped step rather than a failed post. At least one of the three stopped early, which is exactly the case `finished=blocked` exists to record and the case that never reaches the step that records it | accepted in this PR, recorded with its fix: the recommendation is to move the usage comment into the "if you are told to stop, stop" block so a blocked stream reports on the way out. `brief-blocks.md` is deliberately not edited here — a skill change is its own PR, and this document outranks nothing |
| 2 | medium | `.plan-day.md` was never written for the corrected plan, so the planner asked Lutan to approve a batch he had already approved. `779` recorded the same omission for 2026-12-03 | fixed as far as a document can fix it: the rule is restated in a form that cannot be deferred (the turn after the list writes the file). The file itself is gitignored and is rewritten outside this PR |
| 3 | low | The planner told Lutan no `trial-*` host was attached in production, from a script that reads three host variables and can never see one | fixed on the day by retraction to him, and written up here for the lesson rather than the content: an instrument's scope is part of its answer |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| | | |

Nothing. Every claim in the document was measured from the repo, from merged PRs or from a live
read in this round, and the document is read by a chat rather than looked at by a person.

## Sign-off

### Automated and scripted checks

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude  Date: 2026-12-05

### Manual verification

- [x] The manual list above is empty, or every item in it was checked by a person

Manual verification by: n/a: nothing to look at — a repository document with no surface in the app

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [x] Checklist pasted into the PR
- [x] Handed to the production release manager

Result: pass

Release manager acknowledgement: n/a: nothing in this PR reaches a release
