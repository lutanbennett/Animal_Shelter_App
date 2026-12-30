# Feature test plan

## Header

| | |
|---|---|
| Feature | Page check of /my and /no-access, and what Lutan agreed |
| Backlog item | `docs/backlog.md` → #pgchk t9 |
| Branch / worktree | `claude/pgchk-t9` @ `C:\Development\Animal_Shelter_pgchk-t9` |
| Dev server | `node scripts/worktree.mjs dev` → `http://localhost:3006` |
| PR | to be opened |
| Tested by / date | Claude, 2026-12-30 |
| Carries a migration? | no |
| Tested at SHA | c79ac726d |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for: phone-size buttons on touch screens, Coming up folded on phone and iPad, a Sign out button for a login with no cards, recurring buttons drawn only for a login that may record.
- [x] Files listed: `src/app/my/MyTaskList.tsx`, `src/app/no-access/page.tsx`, `src/components/ActionButton.tsx`, `src/components/ActionLink.tsx`, manual, release notes, page-check results. The two shared components change every page on touch screens.
- [x] Cards affected identified: `my_tasks`, `do_maintenance` (/my); any login (buttons); a login with no cards (/no-access). Signed-out public unaffected.
- [x] Out of scope written down: marking a recurring job Done before its date (needs a database change; offered as a task, Lutan said yes).

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — `origin/main` merged in cleanly
- [x] `node scripts/gates.mjs` exits 0 on all four gates

```
=== gates: typecheck exited 0 after 111s
=== gates: lint exited 0 after 134s
=== gates: test exited 0 after 180s
=== gates: build exited 0 after 307s
gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data

- [ ] Migration checks — n/a: no migration

## 4. Functional checks

- [x] Happy path works end to end: Coming up opens on a press at 375 and 1024 touch; Sign out on /no-access lands on /login.
- [ ] Data persists — n/a: nothing new is saved
- [ ] Create / edit / delete all exercised — n/a: no record type added or changed
- [ ] Empty state renders sensibly — n/a: the empty state of /my is unchanged
- [ ] Invalid input is rejected — n/a: no new input
- [ ] Boundary cases checked — n/a: no new field or threshold

### Role access matrix

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| exactly `my_tasks` + `do_maintenance` | /my, /no-access | own jobs with buttons; Home on /no-access | as expected |
| exactly no cards (public site off) | /no-access | message and Sign out | as expected |
| admin | /my | unchanged, Admin passes every check | n/a: `can()` short-circuit untouched |
| signed out | neither | sent to sign in | n/a: proxy and guards untouched |

- [x] Every login above tested, except where the row says why not
- [ ] A login that should not have access is blocked server-side — n/a: no page or action's server check changed

## 5. Cross-cutting

- [ ] Nav entry correct — n/a: no nav change
- [x] Manual updated (`src/lib/manual/en.ts`, My tasks topic)
- [ ] Translatable strings — n/a: no new interface string; Sign out reuses the header's
- [x] Mobile viewport (375px) — no overflow, controls reachable
- [ ] Browser console clean — n/a: driven headless, console not captured
- [ ] Network clean — n/a: no request added or changed

## 6. Regression

- [x] The pages nearest the change still work: /my and /no-access at touch 375, touch 1024 and mouse 1440 (mouse sizes unchanged).
- [ ] Shared file touched checked from a second page — pending: a look at any other page with these buttons on an iPad
- [x] **Every fault leaves a test.** `src/app/my/recurring-buttons-follow-cards.test.mjs`
- [x] Nothing merged from `main` during `sync` was broken by this branch (gates ran after the sync)

## 7. Documentation

- [x] Task t9 ticked in `docs/backlog-tasks.json` on this branch; the item stays open for its other tasks
- [ ] Non-obvious design choices in `docs/decisions/` — n/a: Lutan's answers are recorded in `docs/page-checks/my.md` and `no-access.md`
- [x] `README.md` still accurate
- [x] **Release notes.** Two lines added to `unreleased`
- [x] Commit messages say why, not just what
- [x] Claims in commit messages were measured, not reasoned

## 8. Pre-production gate

- [ ] Tested SHA is the tip of `main` at deploy time — deferred: release manager
- [ ] Deployed SHA matches — deferred: release manager
- [ ] Deployed to test — deferred: release manager
- [ ] Smoke-tested on `test.lannacare.org` — deferred: release manager
- [ ] Timezone-sensitive behaviour — n/a: no date logic changed
- [ ] Boundary or banding change — n/a: none
- [ ] Evidence is unedited output — deferred: release manager
- [ ] Public pages re-checked — n/a: no public page changed
- [ ] Production ref line read — deferred: release manager
- [ ] `strip-baked-env` seen — deferred: release manager
- [ ] New secret/env var — n/a: none
- [ ] Migration ordering — n/a: no migration
- [ ] Rollback position: revert this PR and redeploy; no schema to undo — deferred: release manager

## Defects found

| # | Severity | What | Status |
|---|---|---|---|
| 1 | low | Add a note / Skip / Done on /my were not gated by cards | fixed |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| 1 | Bigger buttons read well on a real iPad, on /my and one other page | iPad |

## Sign-off

### Automated and scripted checks

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude Sonnet 5.6  Date: 2026-12-30

### Manual verification

- [ ] The manual list above is empty, or checked by a person — pending: a real iPad look

Manual verification by: pending: a real iPad look (Lutan saw the dev screenshots, not a device)

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [ ] Checklist pasted into the PR — pending: PR not open yet
- [ ] Handed to the production release manager — pending: after merge

Result: pass

Release manager acknowledgement: pending: release
