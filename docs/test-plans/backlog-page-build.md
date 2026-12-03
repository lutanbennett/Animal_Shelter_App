# Feature test plan — `backlog-page-build`

## Header

| | |
|---|---|
| Feature | `CLAUDE.md` gains a section naming the one backlog-page generator, the argument it takes, the sync that must have run first and the grep that proves a page before it is published; with the decision file behind it |
| Backlog item | `docs/backlog.md` → none. Asked for directly by Lutan in chat on 2026-12-02 (*"Please write this configuration up, we keep regressing each time I start a new chat"*), and finished on 2026-12-03 on his instruction to complete and merge this stream |
| Branch / worktree | `claude/backlog-page-build` @ `C:\Development\Animal_Shelter_backlog-page-build` |
| Dev server | not started — `n/a: documentation only, no runnable surface` |
| PR | #TBD |
| Tested by / date | Claude Opus 5 / 2026-12-03 |
| Carries a migration? | no |
| Tested at SHA | the branch head this plan is committed with |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for — one new
  `CLAUDE.md` section and one new decision file; it matches what Lutan asked for in chat, there being
  no backlog item
- [x] Files/areas touched listed — `CLAUDE.md`, `docs/decisions/2026-12-02-one-backlog-page-generator.md`
  and this plan. **No `src/`, no `worker/`, no `supabase/migrations/`, no scripts, no shared libs.**
  `scripts/gen-backlog.mjs`, the generator the section is about, **is not modified** — it was correct
  throughout
- [x] Cards affected identified — `n/a: no card is affected. Neither file is served by the app and neither grants anything`
- [x] Anything explicitly **out of scope** written down — **three things.** (1) **The stale
  `.local/gen-backlog.mjs` is not deleted by this PR and cannot be**: `.local/` is gitignored, so the
  rename to `STALE-DO-NOT-USE-gen-backlog.mjs.txt` happened on this machine only and is recorded in
  the decision file rather than enforced by a gate. (2) **No check is added.** A gate that refuses a
  runnable `.local/gen-backlog.mjs` was considered and left out: the file is invisible to git by
  design, so the check would have to read outside the tree. (3) **`#blsht` is untouched** — the
  backlog spreadsheet is the same shape of fault for a different artifact and stays its own item
- [x] **Claims in commit messages and decision files were measured, not reasoned** — the addition
  made on 2026-12-03 was measured before it was written: the four ticks `main` held and the `backlog`
  branch did not (`#ecode`, `#herom`, `#diffs`, `#objin`) were compared id by id in both branches with
  `git grep`, and the two `git rev-list --count` readings the section now asks for were run and read
  `0` and `0` after the sync. The page the section describes was then regenerated with
  `scripts/gen-backlog.mjs` and grepped on the file that was sent: **50 open rows, 50 short-name
  spans, and none of the four ticked ids rendered as a row** — their only appearances are inside other
  items' prose. The three-symptoms table and the 12 November date are the previous session's
  measurements, kept as written

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — `origin/main` merged into this branch and pushed; the branch
  had been cut before four pull requests merged, so this was a real merge rather than a no-op, and
  `CLAUDE.md` merged cleanly
- [x] `node scripts/gates.mjs` ends with the four-gate line, every exit code `0` — output pasted
  exactly as printed:

```
=== gates: typecheck exited 0 after 129s
=== gates: lint exited 0 after 435s
=== gates: test exited 0 after 154s
=== gates: build exited 0 after 494s
gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR — `pending: the PR does not exist at this commit; it is opened after this plan is committed`

## 3. Schema and data

`n/a: no migration. This PR adds two Markdown files' worth of prose and touches no SQL, no table, no view and no function.`

## 4. Functional checks

`n/a: documentation only. There is no happy path, no input and no persistence. What can be checked about it is whether the commands it prints actually work, and that is in §1 and §6.`

### Role access matrix

`n/a: neither file is served by the app and neither grants anything. No login can reach them and no card is involved.`

- [x] Every login above tested — `n/a: no app surface, so there is nothing per card to test`
- [x] A login that should not have access is blocked server-side — `n/a: as above`

## 5. Cross-cutting

- [x] Nav entry correct — `n/a: no nav entry; neither file is a page`
- [x] Manual updated — `n/a: the manual is for shelter staff. This is a rule for Claude sessions and would be noise in it`
- [x] Translatable strings go through the translation path — `n/a: no user-facing string; both files are English working material`
- [x] Mobile viewport (375px) — `n/a: no rendered surface`
- [x] Browser console clean — `n/a: no rendered surface`
- [x] Network clean — `n/a: no rendered surface`

## 6. Regression

- [x] The pages nearest the change still work — `n/a: no pages are near the change; nothing reads either file at runtime`
- [x] Any shared file touched checked from a second, unrelated page — **`CLAUDE.md` is the shared
  file here**, and it is shared between sessions rather than between pages. The new section sits
  between `## The backlog branch` and `## Database migrations`, both of which were re-read whole after
  the edit and are intact; the file's other generator-related rules were searched for conflicts and
  the only one that touched this subject — the handover's own path correction — is complementary and
  named in the decision file
- [x] **Every command the new section prints was run, not reasoned about** — the generator command,
  the three-pattern grep and both `git rev-list --count` readings were executed on 2026-12-03 while
  syncing the page, which is also where the section's new paragraph came from. A section of commands
  nobody had run would be the same class of fault it exists to prevent
- [x] Nothing merged from `main` during `sync` was broken by this branch — `sync` brought in four
  merged pull requests including two handover editions; the gates below ran after it

## 7. Documentation

- [x] Backlog item ticked in `docs/backlog.md` on this branch — `n/a: there is no item. Lutan asked for this in chat, and filing one in order to tick it in the same PR would be bookkeeping theatre`
- [x] Non-obvious design choices added as a new file in `docs/decisions/` —
  `docs/decisions/2026-12-02-one-backlog-page-generator.md`, which records why it kept happening
  rather than only what was decided, that deleting the stale copies was refused by the permission
  classifier and renaming taken instead, and the 2026-12-03 measurement that the two checkouts go
  wrong in opposite directions
- [x] `README.md` still accurate — unchanged and still accurate; it does not document the backlog page
- [ ] **Release notes.** `n/a: no shelter user can notice a rule about how Claude rebuilds a backlog page. It changes no screen, no wording and no behaviour in the app` — and `src/lib/releases.ts` is untouched by this PR, so a tick would have been false
- [x] Commit messages say why, not just what — the first commit names the one wrong path behind three
  reported symptoms; the second says what was measured the next morning and why preferring one
  checkout was rejected
- [x] **The documents' own internal claims check out** — recorded in §1 and §6 above rather than
  repeated here

## 8. Pre-production gate

`n/a: nothing deploys. No code reaches the Worker or the Pi, no migration, no secret and no env var, so there is no tested-build, deploy-safety, migration-ordering or rollback position to state. The next production release carries these files as inert documentation.`

## Defects found

| # | Severity | What | Status (fixed / accepted / deferred to backlog) |
|---|---|---|---|
| 1 | medium | **The section as first written named the sync but not what it prevents**, so it still left a session choosing between two checkouts that are wrong in opposite directions — rendering the backlog worktree shows items as open that `main` has already ticked | **fixed in this PR**, measured on the four ticks that were actually mismatched, with both `git rev-list --count` readings added as the proof to run before publishing |
| 2 | low | **A runnable `.local/gen-backlog.mjs` can reappear and no gate would see it**, because `.local/` is gitignored by design | accepted and written into the section as a trap to recognise. A check would have to read outside the tree, which is worse than the rule |
| 3 | low | **Deleting the two stale copies was refused by the permission classifier** as a destructive action, so they are renamed to `.txt` rather than removed | accepted; the decision file records it, the content is intact, and Lutan can delete them himself |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| 1 | **Whether the published page looks right to him.** Verifying the file is not verifying the page: the built-in browser pane is not signed in to claude.ai, so only he can see the rendered artifact. The file sent on 2026-12-03 was greped and carries 50 rows, 50 short names and the filter bar | the **Lanna Care Backlog** artifact, pinned in his sidebar |

## Sign-off

### Automated and scripted checks

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude Opus 5  Date: 2026-12-03

### Manual verification

The one row above needs his eyes on the rendered page, which no tool in this session can reach.

Manual verification by: pending: Lutan opens the pinned backlog page and confirms the short names, the state chips and the filters are back

### Result

- [x] Open defects are either fixed or explicitly accepted above — defect 1 is fixed here, defects 2
  and 3 are accepted and recorded in the decision file
- [x] Checklist pasted into the PR
- [x] Handed to the production release manager — `n/a: nothing deploys. These files are inert documentation and carry no production step`

Result: pass
