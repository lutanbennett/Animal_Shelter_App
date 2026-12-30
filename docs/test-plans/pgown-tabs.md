# pgown-tabs: load a tab only when it is opened (#pgown t3)

## Header

| | |
|---|---|
| Feature | Photos to approve and Settings, Website load a tab when first opened |
| Backlog item | `docs/backlog.md` → #pgown, task t3 |
| Branch / worktree | `claude/pgown-tabs` @ `C:\Development\Animal_Shelter_pgown-tabs` |
| Dev server | `http://localhost:3007` |
| PR | https://github.com/lutanbennett/Animal_Shelter_App/pull/2987 |
| Tested by / date | Claude, 2026-12-31 |
| Carries a migration? | no |
| Tested at SHA | d2552c7a6 |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for: only the open tab is loaded, opened tabs are kept, counts still show
- [x] Files/areas touched listed: `src/app/photos/approve`, `src/app/admin/website`, `src/lib/use-kept-tabs.ts`, `src/lib/photos/approval.ts`, `src/lib/releases.ts`
- [x] Cards affected identified: approve_photos, approve_website, website, website_photos; admin too; signed-out public not affected
- [x] Anything explicitly **out of scope** written down: the other #pgown tasks; no card, server action or database change

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — `origin/main` merged in cleanly
- [x] `node scripts/gates.mjs` — every gate 0:

```
gates: this branch is 5 commit(s) behind origin/main; scoping uses the merge-base, but run "node scripts/worktree.mjs sync" first if the answer surprises you
=== gates: typecheck exited 0 after 17s
=== gates: lint exited 0 after 208s
=== gates: test exited 0 after 155s
=== gates: build exited 0 after 90s
gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data

- [ ] Migration checks — n/a: no migration

## 4. Functional checks

- [x] Happy path works end to end: each tab opened on both pages, headless Chrome, admin
- [x] Data persists: approved one event photo, the count went 4 to 3 and the list refreshed on the same tab
- [ ] Create / edit / delete all exercised — n/a: no action changed; the approve press above covers the re-read path
- [ ] Empty state renders sensibly — n/a: the queue components are unchanged; the empty Page changes tab was seen
- [ ] Invalid input is rejected — n/a: no input handling changed
- [ ] Boundary cases checked — n/a: no new input or data shape

### Role access matrix

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| admin | both pages, every tab | as before | pass |
| exactly `website_photos` | Settings, Website, Gallery tab only | as before | pass |
| signed out | neither | unchanged guards | not driven, guards untouched |

- [ ] Every login above tested — n/a: admin and the one-card login driven; signed out not driven because no guard changed
- [ ] A login that should not have access is blocked server-side — n/a: the same page guards run before any tab is chosen; no guard changed

## 5. Cross-cutting

- [ ] Nav entry correct — n/a: no nav change
- [ ] Manual updated — n/a: the manual does not describe how tabs load
- [ ] Translatable strings — n/a: only the existing Loading word is used
- [ ] Mobile viewport (375px) — n/a: tab strip markup unchanged
- [x] Browser console clean apart from 404 and 502 image loads on dev, also present on the unchanged code (404s)
- [ ] Network clean — n/a: only the dev image 404/502s noted above

## 6. Regression

- [x] Nearest pages checked: a `#foster` link to Settings, Website still ends on the Foster edit page
- [x] Shared file `approval.ts`: the home count now uses the shared counting; covered by the test run and gates
- [x] **Every fault leaves a test.** The one fault met while building (tab list read from a client module) is held by `src/app/admin/website/tabs-load-on-open.test.mjs`
- [x] Nothing merged from `main` during `sync` was broken by this branch

## 7. Documentation

- [x] Task t3 ticked in `docs/backlog-tasks.json` on this branch; #pgown stays open
- [x] Design choices in `docs/decisions/2026-12-31-tabs-load-on-first-open.md`
- [x] `README.md` still accurate: it does not describe tab loading
- [x] **Release notes.** One line added, tagged by card
- [x] Commit messages say why, not just what
- [x] Claims were measured: request counts and times are in the decision file, including that no time difference could be read

## 8. Pre-production gate

- [ ] Tested SHA is the tip of main at deploy time — deferred: release manager
- [ ] Deployed SHA matches — deferred: release manager
- [ ] Deployed to test — deferred: release manager
- [ ] Smoke-tested on test.lannacare.org — deferred: release manager
- [ ] Timezone-sensitive behaviour — n/a: nothing date-related
- [ ] Boundary or banding assertions — n/a: no threshold changed
- [x] Evidence pasted is the tool's own output
- [ ] Public pages re-checked — n/a: no public page changed
- [ ] Deploy target ref read — deferred: release manager
- [ ] strip-baked-env line seen — deferred: release manager
- [ ] New secrets — n/a: none
- [ ] Migration ordering — n/a: no migration
- [ ] Production dry-run — n/a: no migration
- [ ] Backup — n/a: no migration
- [ ] Apply plan — n/a: no migration
- [x] Rollback position stated: redeploy the previous commit; there is no data or schema to revert

## Defects found

| # | Severity | What | Status |
|---|---|---|---|
| 1 | high | Settings, Website failed to load while the tab list sat in a client module | fixed, with a test |
| 2 | low | CI control-activity: the featured-resident picker was no longer visibly gated | fixed; `node scripts/check-control-activity.mjs` reports 0 findings |

## Left for manual verification

None.

## Sign-off

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude  Date: 2026-12-31

- [x] The manual list above is empty
Manual verification by: n/a: nothing for a person to look at beyond the driven checks

- [x] Open defects are either fixed or explicitly accepted above
- [ ] Checklist pasted into the PR — n/a: the PR links this file
- [ ] Handed to the production release manager — n/a: not a release

Result: pass

Release manager acknowledgement: pending: release time
