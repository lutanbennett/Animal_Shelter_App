# Feature test plan

## Header

| | |
|---|---|
| Feature | /upload-blood-work reads local copies; the boundary check reads skills |
| Backlog item | `docs/backlog.md` → `#wsadd`, part 2 |
| Branch / worktree | `claude/blood-work-local-inbox` @ `C:\Development\Animal_Shelter_blood-work-local-inbox` |
| Dev server | not started: no page changed |
| PR | opened with this plan |
| Tested by / date | Claude, 2026-12-09 |
| Carries a migration? | no |
| Tested at SHA | a97bb77d6 |

## 1. Scope and risk

- [x] One sentence: the script copies lab reports down from Drive and the session reads only those copies, with a CI rule so no skill can send a session to Drive again
- [x] Touched: the `upload-blood-work` skill and script, `check-drive-ai-boundary.mjs` and its test, README, backlog, one decision file
- [x] Cards affected: none; no app code. Admin and the public are unaffected
- [x] Out of scope: where reports arrive (Lutan's, in the decision file), app uploads, invoices already in Drive

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — `origin/main` merged in cleanly
- [x] `node scripts/gates.mjs` (run with `--all`), every gate 0:

```
=== gates: typecheck exited 0 after 80s
=== gates: lint exited 0 after 216s
=== gates: test exited 0 after 110s
=== gates: build exited 0 after 304s
gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data

- [ ] Migration checks — n/a: no migration

## 4. Functional checks

- [x] Happy path of `stage` against a faked Drive (fetch replaced): the PDF was written byte for byte, unsafe characters in its name replaced, a Google Doc reported as not downloadable
- [x] Empty state: `stage` against the real inbox returned no files and wrote nothing
- [ ] A real report staged, read and loaded — pending: the real inbox is empty; the next /upload-blood-work run is the first
- [ ] Data persists after reload — n/a: no page and no change to what is written to the database
- [ ] Create / edit / delete — n/a: no database write changed
- [ ] Removal of the local copy after load or park — pending: needs a real report; read in the code, not run
- [x] Invalid input: the check fails on four bad skill fixtures and passes a good one (10 of 10 tests)
- [ ] Boundary cases — n/a: no form or date logic changed

### Role access matrix

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| none | nothing changed in the app | n/a | n/a |

- [ ] Every login above tested — n/a: no app surface
- [ ] Server-side block — n/a: no route changed

## 5. Cross-cutting

- [ ] Nav entry — n/a: no page
- [ ] Manual — n/a: the skill is not part of the app
- [ ] Translations — n/a: no strings
- [ ] Mobile viewport — n/a: no page
- [ ] Browser console — n/a: no page
- [ ] Network — n/a: no page

## 6. Regression

- [x] `check-drive-ai-boundary.mjs` exits 0 on this branch, covering all three skills
- [ ] Shared files from a second page — n/a: none touched
- [x] Nothing merged from `main` during `sync` was broken (it was backlog files only; gates ran after)

## 7. Documentation

- [ ] Backlog item ticked — n/a: `#wsadd` stays open for what is left; its text and tag are updated
- [x] Decision file `docs/decisions/2026-12-08-blood-work-local-staging.md`
- [x] `README.md` updated
- [ ] **Release notes.** — n/a: a developer-run skill and a CI check; nobody using the app sees either
- [x] Commit messages say why
- [x] Claims were measured (the 404s, the tests, the staging runs)

## 8. Pre-production gate

- [ ] Tested build and deployed build — n/a: nothing here is part of the deployed app
- [ ] Deploy safety — n/a: nothing to deploy
- [ ] Migration ordering — n/a: no migration
- [ ] Rollback — n/a: reverting the commit is the whole rollback

## Defects found

| # | Severity | What | Status |
|---|---|---|---|
| — | — | none | — |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| 1 | The next real report is staged, read, loaded and its local copy removed | `/upload-blood-work` |

## Sign-off

### Automated and scripted checks

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude  Date: 2026-12-09

### Manual verification

- [ ] Manual list checked by a person — pending: the first real report

Manual verification by: pending: the first real report through /upload-blood-work

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [ ] Checklist pasted into the PR — n/a: the file is in the PR diff
- [ ] Handed to the production release manager — n/a: nothing to deploy

Result: pass

Release manager acknowledgement: n/a: nothing to deploy
