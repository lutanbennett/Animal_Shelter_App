# Feature test plan

---

## Header

| | |
|---|---|
| Feature | Manual, release notes, PDF fonts and two unused libraries out of the Worker |
| Backlog item | `docs/backlog.md` → #cfsiz t5 |
| Branch / worktree | `claude/cfsiz-manual-out` @ `C:\Development\Animal_Shelter_cfsiz-manual-out` |
| Dev server | port 3005 (`next start`, then `wrangler dev`) |
| PR | this one |
| Tested by / date | Claude, 2026-12-27 |
| Carries a migration? | no |
| Tested at SHA | e84006dbd |

## 1. Scope and risk

- [x] Change is described in one sentence: the manual, release notes and PDF fonts are data files loaded when used, and fontkit's WOFF2 dictionary and next/og are left out of the Worker
- [x] Files/areas touched: `next.config.ts`, `wrangler.jsonc`, `worker/`, `src/lib/content/`, manual and releases pages, three PDF renderers, tag and meme pages, `scripts/build-content.mjs`, `locked-opennext-build.mjs`
- [x] Cards affected: none; no access rule changes. Signed-out visitors are refused `/_content/`
- [x] Out of scope: the wording dictionaries (#cfsiz t4), `scripts/deploy.mjs`, the seal image

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — `origin/main` merged in cleanly
- [x] `node scripts/gates.mjs` ends with four zeros, pasted from the run:

```
=== gates: typecheck exited 0 after 12s
=== gates: lint exited 0 after 107s
=== gates: test exited 0 after 83s
=== gates: build exited 0 after 75s
gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data

- [ ] Migration checks — n/a: no migration

## 4. Functional checks

- [x] Happy path, driven headless Chrome on `next start` and on the local Worker: `/manual` (17 headings, 15 with icons), manual PDF, `/releases` (137 releases), kennel tag sheet download, receipt PDF
- [x] Meme maker loads the Thai font after choosing a photo (`next start`; the face reports loaded)
- [ ] Data persists after reload — n/a: nothing is written
- [ ] Create / edit / delete — n/a: read-only pages
- [ ] Empty state — n/a: the content is built in, never empty
- [ ] Invalid input — n/a: no inputs added
- [x] Boundary: all three languages' full manual PDFs build (`scripts/build-manual-pdf.mjs`)

### Role access matrix

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| admin | manual, releases, tags, memes, receipt | works | pass |
| signed out | `/_content/latest-release.json` on the Worker | 404 | pass |

- [x] Every login above tested
- [x] A login that should not have access is blocked server-side (`/_content/` answered 404)

## 5. Cross-cutting

- [ ] Nav entry — n/a: none added
- [ ] Manual updated — n/a: no behaviour changed
- [ ] Translatable strings — n/a: none added
- [ ] Mobile viewport — n/a: no layout changed
- [x] Browser console: only 502 photo/logo responses (no Drive on localhost) and the expected 503 for the full manual PDF, which is built on the Pi
- [x] Network: as above

## 6. Regression

- [x] Pages nearest the change still work: listed in section 4
- [x] Shared files checked by loading: `/api/releases/current` and `/api/version` on the local Worker both answered 0.61.1
- [x] Every fault leaves a test — the change fixes no fault; new test `src/lib/content/manual-icons.test.mjs` guards the icon names
- [x] Nothing merged from `main` during `sync` was broken (gates run after the merge)

## 7. Documentation

- [x] Backlog task #cfsiz t5 ticked
- [x] Decision file `docs/decisions/2026-12-27-manual-releases-fonts-out-of-worker.md`
- [x] `README.md` still accurate
- [ ] **Release notes.** — n/a: no user sees a difference; the same pages and files, loaded another way
- [x] Commit messages say why
- [x] Claims measured: sizes from wrangler dry runs

## 8. Pre-production gate

- [ ] Tested SHA is the tip of `main` at deploy time — deferred: release manager
- [ ] Deployed SHA matches — deferred: release manager
- [ ] Deployed to test — deferred: release manager
- [ ] Smoke-tested on test: `/manual`, `/releases`, a receipt PDF, `/api/releases/current` — deferred: release manager
- [ ] Timezone behaviour — n/a: no date logic
- [ ] Banding change — n/a: none
- [x] Evidence is unedited tool output
- [ ] Public pages re-checked — deferred: release manager
- [ ] Deploy lines read — deferred: release manager
- [ ] Migration ordering — n/a: no migration
- [ ] Rollback — deferred: release manager (the usual Pi and Worker rollback; no schema)

## Defects found

| # | Severity | What | Status |
|---|---|---|---|
| 1 | high | First cut of the font files was truncated to 75 bytes; caught by the tag tests | fixed |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| | | |

## Sign-off

### Automated and scripted checks

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude  Date: 2026-12-27

### Manual verification

- [x] The manual list above is empty — n/a: nothing for a person to look at

Manual verification by: n/a: no visible change to look at

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [x] Checklist pasted into the PR
- [ ] Handed to the production release manager — pending: the release pass reads it

Result: pass
