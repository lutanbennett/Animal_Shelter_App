# Feature test plan: onelk-tiles

## Header

| | |
|---|---|
| Feature | What-is-waiting lists lose their menu tiles (#onelk t2) |
| Backlog item | `docs/backlog.md` → #onelk |
| Branch / worktree | `claude/onelk-tiles` @ `C:\Development\Animal_Shelter_onelk-tiles` |
| Dev server | `http://localhost:3011` |
| PR | opened after this plan is committed |
| Tested by / date | Claude, 2026-12-30 |
| Carries a migration? | no |
| Tested at SHA | fa36b1853 |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches the backlog task: a login that can open What is waiting no longer gets menu tiles for the lists it counts
- [x] Files touched: `routes.ts`, `hub-pages.ts`, `hub-tiles.ts`, `home/landing.ts`, their test, `manual/en.ts`, `releases.ts`
- [x] Cards affected: `review_hub` (its holders lose the duplicate tiles); Admin loses them too; the signed-out public is unaffected
- [x] Out of scope: Animal reports (t3), home screen card tiles, pages moved in Menu layout

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync`: `origin/main` merged in cleanly
- [x] `node scripts/gates.mjs`, run at 0424c6e4a, before a last clean merge of main (docs only, plus `docs/backlog-tasks.json`, re-checked with `check-backlog-tasks.mjs`); CI runs the gates on the head

```
=== gates: typecheck exited 0 after 9s
=== gates: lint exited 0 after 93s
=== gates: test exited 0 after 131s
=== gates: build exited 0 after 83s
gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data

- [ ] Migration checks — n/a: no migration

## 4. Functional checks

- [x] Happy path: each list opened by clicking its link on What is waiting (headless Chrome on dev)
- [ ] Data persists — n/a: nothing is written
- [ ] Create / edit / delete — n/a: tiles only
- [x] Empty state: Public text to approve and Files held sat in Nothing waiting; Admin opened both from there. The other lists had items on dev
- [ ] Invalid input — n/a: no input
- [ ] Boundary cases — n/a: no values

### Role access matrix

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| admin (aal2) | hubs, /operations, /management, /admin, /review | no tiles for the lists; all open from /review | pass |
| `review_hub`, `approve_photos`, `approve_text`, `adoption_news`, `bills`, `view_residents` | hubs, /operations, /management, /review | no tiles; lists open from /review | pass |
| exactly `approve_text` | publicFace hub, /management | Public text to approve tile stays | pass |
| exactly `approve_photos` | residents and publicFace hubs, /operations | Photos to approve and Awaiting a document tiles stay | pass |
| exactly `adoption_news` | residents and publicFace hubs, /operations | Updates from the website and Awaiting a document tiles stay | pass |
| exactly `view_residents` | residents hub, /operations | Awaiting a document tile stays | pass |
| exactly `bills` | residents hub, /operations | Awaiting a document and Documents not yet filed tiles stay | pass |
| signed out | nothing | unchanged, no guard touched | n/a |

- [x] Every signed-in login above tested
- [ ] A login that should not have access is blocked server-side — n/a: no page guard changed

## 5. Cross-cutting

- [ ] Nav entry — n/a: `NavLinks.tsx` not touched
- [x] Manual updated (`src/lib/manual/en.ts`); `no-menu-paths.test.mjs` passes
- [ ] Translatable strings — n/a: no interface string added
- [ ] Mobile viewport — n/a: tiles removed only, no layout change
- [ ] Browser console — n/a: server-rendered tile lists, no client code changed
- [ ] Network — n/a: no new requests

## 6. Regression

- [x] Pages nearest the change loaded: residents, publicFace and shelter hubs, /operations, /management, /admin, /review
- [ ] Shared file checked from a second page — n/a: the manual and release note are data, covered by tests and the build
- [ ] **Every fault leaves a test.** — n/a: fixes no fault; `nav-layout-hubs.test.mjs` covers the new rule
- [x] Nothing merged from `main` was broken by this branch: the last merge brought docs only

## 7. Documentation

- [x] Backlog task t2 ticked in `docs/backlog-tasks.json`, t3 unblocked (the item stays open for t3)
- [x] Decision file `docs/decisions/2026-12-30-onelk-waiting-tiles.md`
- [ ] `README.md` still accurate — n/a: it does not describe these tiles
- [x] **Release notes.** Added to `unreleased`, tagged `review_hub`
- [x] Commit messages say why
- [x] Claims were measured: the proof above is a driven run

## 8. Pre-production gate

- [ ] Tested SHA is the tip of main at deploy time — deferred: release manager
- [ ] Deployed SHA matches — deferred: release manager
- [ ] Deployed to test — deferred: release manager
- [ ] Smoke-tested on test — deferred: release manager
- [ ] Timezone behaviour — n/a: no dates
- [ ] Boundary or banding assertions — n/a: no threshold
- [ ] Evidence is unedited — n/a: no deployed-build evidence yet
- [ ] Public pages re-checked — n/a: no public page changed
- [ ] Production project ref read — deferred: release manager
- [ ] strip-baked-env line seen — deferred: release manager
- [ ] New secret or env var — n/a: none
- [ ] Migration ordering — n/a: no migration
- [ ] Production dry-run — n/a: no migration
- [ ] Production backup — n/a: no migration
- [ ] Apply plan — n/a: no migration
- [x] Rollback: redeploy the previous SHA on the Pi; no schema or data change

## Defects found

| # | Severity | What | Status (fixed / accepted / deferred to backlog) |
|---|---|---|---|
| | | | |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| | | |

## Sign-off

### Automated and scripted checks

- [x] Everything that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude  Date: 2026-12-30

### Manual verification

- [x] The manual list above is empty

Manual verification by: n/a: nothing for a person to look at beyond the driven run

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [ ] Checklist pasted into the PR — n/a: the PR links this file
- [ ] Handed to the production release manager — n/a: release picks it up from main

Result: pass

Release manager acknowledgement: pending: release time
