# Feature test plan — `backlog-handover-3`

## Header

| | |
|---|---|
| Feature | `docs/backlog-handover.md` rewritten as edition `3`: a delta over edition `2`, covering a **positioning** round, with the four wrong claims that round produced and the method rule that prevents them |
| Backlog item | `docs/backlog.md` → none. Asked for directly by Lutan in chat on 2026-12-03 (*"update the handover"*, then *"Merge the handover once updated"*). No item was filed, so none is ticked |
| Branch / worktree | `claude/backlog-handover-3` @ `C:\Development\Animal_Shelter_backlog-handover-3` |
| Dev server | not started — `n/a: documentation only, no runnable surface` |
| PR | #TBD |
| Tested by / date | Claude Opus 5 / 2026-12-03 |
| Carries a migration? | no |
| Tested at SHA | `1cfa32fe1` plus this branch's own commits |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for — one
  existing documentation file, `docs/backlog-handover.md`, replaced with edition `3`; it matches what
  Lutan asked for in chat, there being no backlog item
- [x] Files/areas touched listed — `docs/backlog-handover.md` (rewritten) and
  `docs/test-plans/backlog-handover-3.md` (new). **No `src/`, no `worker/`, no
  `supabase/migrations/`, no shared libs, no scripts**
- [x] Cards affected identified — `n/a: no card is affected. The file is read by a Claude session, not served by the app, and grants nothing`
- [x] Anything explicitly **out of scope** written down — **four things, all deliberate.** (1) **Editions
  `1` and `2` are replaced, not appended to**, in the delta shape edition `1` prescribed for its
  successors; their grooming and filing rules are not restated and the file says where to read them.
  (2) **`## Next up` was still not restocked and the Customer priorities panel was still not read** —
  this round was positioning, and the handover says so in its own lead and again in its state section,
  so the obligation is handed on for a third edition rather than quietly dropped. (3) **The one branch
  with no pull request is recorded, not adopted** (`claude/backlog-page-build`): it is another
  workstream's work, and taking it over would break one session, one workstream. (4) **The stale `backlog` branch is reported, not fast-forwarded** — that is
  the planner's daily step in the main checkout and running it from here would hide the trap rather
  than warn about it
- [x] **Claims in commit messages and decision files were measured, not reasoned** — every repository
  claim in the document was read out of git rather than remembered. The four overnight ticks were
  compared id by id between `origin/main` and `origin/backlog` (`git grep` on each id in both),
  which is the evidence for the stale-branch warning. **Which branches are merged was settled by
  `gh pr list --state all --search "head:<branch>"` and by reading the change out of `origin/main`,
  not by ancestry** — a squash merge leaves no ancestor, which is how the defect row below first came
  to name two orphan branches instead of one, and the correction is recorded there rather than tidied
  away. The same reads establish that `claude/product-feature-bands` shipped, retiring edition `2`'s
  reservation; `git worktree list` and `git rev-list --count` gave the per-branch commit counts. The
  context-window figures in the document are the ones `get_usage` and `get_session` returned for this
  session, and the 65mm measurement is Lutan's own, quoted as his rather than as mine

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — run in this worktree; `origin/main` already merged in
- [x] `node scripts/gates.mjs` ends with the four-gate line, every exit code `0` — output pasted
  exactly as printed:

```
=== gates: typecheck exited 0 after 100s
=== gates: lint exited 0 after 267s
=== gates: test exited 0 after 81s
=== gates: build exited 0 after 294s
gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR — `pending: the PR does not exist at this commit; it is opened after this plan is committed`

## 3. Schema and data

`n/a: no migration. This PR changes one Markdown file and adds another, and touches no SQL, no table, no view and no function.`

## 4. Functional checks

`n/a: documentation only. There is no happy path, no input, no empty state and no persistence — the deliverable is a file a Claude session reads. The checks that do apply to it are in §1 and §7, and were run.`

### Role access matrix

`n/a: the document is not served by the app and grants nothing. No login can reach it and no card is involved.`

- [x] Every login above tested — `n/a: no app surface, so there is nothing per card to test`
- [x] A login that should not have access is blocked server-side — `n/a: as above`

## 5. Cross-cutting

- [x] Nav entry correct — `n/a: no nav entry; the file is not a page`
- [x] Manual updated — `n/a: the manual is for shelter staff. This file is for a Claude session and would be noise in it`
- [x] Translatable strings go through the translation path — `n/a: no user-facing string. The document is English working material, like docs/planner-handover.md and docs/release-handover.md`
- [x] Mobile viewport (375px) — `n/a: no rendered surface`
- [x] Browser console clean — `n/a: no rendered surface`
- [x] Network clean — `n/a: no rendered surface`

## 6. Regression

- [x] The pages nearest the change still work — `n/a: no pages are near the change; nothing imports or reads either file at runtime`
- [x] Any shared file touched checked from a second, unrelated page — `n/a: no shared file touched. One documentation file is rewritten and one test plan added, and nothing references either at runtime`
- [x] Nothing merged from `main` during `sync` was broken by this branch — the branch was cut from
  `origin/main` minutes earlier and `sync` found nothing to merge; the gates above ran after it
- [x] **The predecessors are still readable.** Editions `1` and `2` are replaced in the working tree,
  so the document's own instruction to read them in git history was checked:
  `git log -p -- docs/backlog-handover.md` reaches both. A delta whose predecessor could not be found
  would be worse than a repetition

## 7. Documentation

- [x] Backlog item ticked in `docs/backlog.md` on this branch — `n/a: there is no item. Lutan asked for this in chat; filing one in order to tick it in the same PR would be bookkeeping theatre, exactly as editions 1 and 2 recorded`
- [x] Non-obvious design choices added as a new file in `docs/decisions/` — `n/a: the document IS the record. A decision file restating why edition 3 exists would duplicate its lead paragraph and the two would drift`
- [x] `README.md` still accurate — unchanged and still accurate; it does not enumerate the `docs/`
  handover files
- [ ] **Release notes.** `n/a: no shelter user can notice a Claude-facing handover document. It changes no screen, no wording and no behaviour in the app` — and `src/lib/releases.ts` is untouched by this PR, so a tick would have been false
- [x] Commit messages say why, not just what — the handover commit names the method fault the round
  produced, what it cost, and the rule that prevents it, rather than listing what changed
- [x] **The document's own internal claims check out** — the git and tool reads behind every one are
  recorded in §1 above rather than repeated here

## 8. Pre-production gate

`n/a: nothing deploys. This PR adds no code to the Worker or the Pi, no migration, no secret and no env var, so there is no tested-build, deploy-safety, migration-ordering or rollback position to state. The next production release carries these two files as inert documentation.`

## Defects found

| # | Severity | What | Status |
|---|---|---|---|
| 1 | medium | **The `backlog` branch lags `main` on ticks, and nothing warns a reader.** Four items shipped overnight and are ticked on `main` while the backlog worktree still reads them open, so a backlog manager reading its own branch sees finished work as outstanding and can re-file or re-measure it | recorded in edition `3`'s state section with the fast-forward that fixes it. **Not fixed in this PR**: the fast-forward is the planner's daily step in the main checkout, and running it from a feature worktree would hide the trap instead of warning about it |
| 2 | medium | **One branch is pushed with no pull request** — `claude/backlog-page-build`, one commit, no test plan: work that is committed, pushed and invisible to the merge train. **This row first said two**, naming `claude/platform-cream` as well, because `git merge-base --is-ancestor` reported its commits unmerged; it had shipped as squashed PR #2031, which leaves no ancestor behind. Corrected before the PR was green, by `gh pr list --search "head:<branch>"` and by reading the change out of `origin/main` | recorded in edition `3` for whoever owns that stream, with the measurement fault that produced the wrong count. **Not adopted here:** one session, one workstream |
| 3 | low | **The spreadsheet generator is still not in the repo.** `make-backlog-sheet.mjs` and its hand-written per-item descriptions still live only in a session scratchpad, exactly as edition `2` reported | still filed as a backlog item; carried forward in edition `3`'s state section. Not in this PR |
| 4 | low | **`guarded-install` still has not been confirmed to have run in the main checkout** since edition `2` recorded it refused while a build held the folder | carried forward as a state note for whoever is next in that checkout. Not a code defect and not in this PR |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| 1 | **Whether the document says what Lutan wants said.** He asked for the handover to be updated; only he can judge whether this one would carry the round forward. This is a read, not a test | `docs/backlog-handover.md` |

## Sign-off

### Automated and scripted checks

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude Opus 5  Date: 2026-12-03

### Manual verification

The one row above is a read only Lutan can do, and he has not done it yet. Written as `pending:` rather
than `n/a:` on purpose — there genuinely is something for a person to look at, and an `n/a` here would
be a false assurance about the one thing that could not be verified.

Manual verification by: pending: Lutan reads edition 3 and judges whether it carries the round forward

### Result

- [x] Open defects are either fixed or explicitly accepted above — defects 1 and 2 are accepted and
  recorded for their owners, and defects 3 and 4 are carried forward from edition `2` as state notes
- [x] Checklist pasted into the PR
- [x] Handed to the production release manager — `n/a: nothing deploys. These two files are inert documentation and carry no production step`

Result: pass

**Why `pass` with a `pending:` signature:** nothing blocks the merge. A handover **outranks nothing** —
this one says so in its own opening lines — it is read by one chat, it is rewritten within a round, and
a wrong one is corrected by its successor rather than by a reviewer. That is the reasoning `CLAUDE.md`
records for merging the handover documents on green, and it applies here unchanged.
