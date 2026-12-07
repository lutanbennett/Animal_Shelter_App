# Feature test plan

## Header

| | |
|---|---|
| Feature | The raw Google calendar id leaves Settings while the connection works |
| Backlog item | `docs/backlog.md` → `#calid` |
| Branch / worktree | `claude/calendar-name-on-settings` @ `C:\Development\Animal_Shelter_calendar-name-on-settings` |
| Dev server | `http://localhost:3008` |
| PR | opened after this commit |
| Tested by / date | Claude, 2026-12-07 |
| Carries a migration? | no |
| Tested at SHA | b7fdc33c7 |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for: the id shows only when the connection is broken (the item's option c; the stored name stays open)
- [x] Files/areas touched listed (routes, `worker/`, `supabase/migrations/`, shared libs): `src/app/admin/CalendarStatus.tsx`, `src/lib/releases.ts`, backlog, decision file
- [x] Cards affected identified: none; the line is Admin only and who sees it is unchanged
- [x] Anything explicitly **out of scope** written down: storing the calendar name (needs a column)

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — `origin/main` merged in (one conflict in `releases.ts` after the 0.54.1 cut, resolved to this branch's one new line)
- [x] `node scripts/gates.mjs` ends with every gate `0`

```
=== gates: typecheck exited 0 after 110s
=== gates: lint exited 0 after 325s
=== gates: test exited 0 after 106s
=== gates: build exited 0 after 257s
gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data

- [ ] All of section 3 — n/a: no migration

## 4. Functional checks

- [x] Happy path works end to end: healthy status shows the line and account email, no id (headless Chrome, status faked in a temporary uncommitted edit)
- [ ] Data persists — n/a: nothing is written
- [ ] Create / edit / delete — n/a: read-only line
- [ ] Empty state renders sensibly — n/a: no row draws nothing, and that line of code is unchanged
- [ ] Invalid input is rejected — n/a: no input
- [x] Boundary cases checked: broken status shows the id and the last error

### Role access matrix

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| admin | `/admin` | id hidden when healthy, shown when broken | as expected |

- [ ] Every login above tested — n/a: access is unchanged; only Admin ever receives the row (`shelter_calendar_status()`), and Admin was driven
- [ ] A login that should not have access is blocked server-side — n/a: no access change

## 5. Cross-cutting

- [ ] Nav entry correct — n/a: no nav change
- [ ] Manual updated — n/a: the manual never described the id
- [ ] Translatable strings — n/a: no string added or removed; `calendarLabel` is still used
- [x] Mobile viewport (375px) — no overflow
- [x] Browser console clean
- [ ] Network clean — n/a: no new request

## 6. Regression

- [x] The pages nearest the change still work: `/admin`, both states
- [ ] Any shared file touched checked from a second page — n/a: `releases.ts` gained one string, covered by the build and tests
- [x] Nothing merged from `main` during `sync` was broken by this branch (gates run after the merge)

## 7. Documentation

- [ ] Backlog item ticked — n/a: only half its proof is met, so `#calid` is reworded and left open
- [x] Non-obvious design choices added in `docs/decisions/2026-12-07-calendar-id-hidden-when-healthy.md`
- [x] `README.md` still accurate
- [x] **Release notes.** One line added to `unreleased`
- [x] Commit messages say why, not just what
- [x] Claims were measured, not reasoned

## 8. Pre-production gate

- [ ] Tested SHA is the tip of `main` at deploy time — deferred: release manager
- [ ] Deployed SHA matches the tested SHA — deferred: release manager
- [ ] Deployed to test — deferred: release manager
- [ ] Smoke-tested on `test.lannacare.org` — deferred: release manager
- [ ] Timezone-sensitive behaviour — n/a: no dates
- [ ] Boundary or banding change — n/a: none
- [x] Evidence pasted into this plan is the tool's actual output, unedited
- [ ] Public pages re-checked — n/a: no public page changed
- [ ] Production ref line read — deferred: release manager
- [ ] `strip-baked-env` seen — deferred: release manager
- [ ] New secret/env var exists in production — n/a: none added
- [ ] Migration and code together — n/a: no migration
- [ ] Production dry run — n/a: no migration
- [ ] Production backup for a destructive migration — n/a: no migration
- [ ] Apply plan — n/a: no migration
- [x] Rollback position stated: redeploy the previous release; there is no schema to revert

## Defects found

| # | Severity | What | Status (fixed / accepted / deferred to backlog) |
|---|---|---|---|
| none | | | |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| 1 | The tidy status line with no long code under it, on a real connected calendar | Settings, after release |

## Sign-off

### Automated and scripted checks

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude  Date: 2026-12-07

### Manual verification

- [ ] The manual list above is empty, or every item in it was checked by a person — pending: Lutan opens Settings and sees the tidy line

Manual verification by: pending: Lutan opens Settings after release

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [ ] Checklist pasted into the PR — n/a: the PR links this file
- [ ] Handed to the production release manager — pending: the next release cut

Result: pass

Release manager acknowledgement: pending: next release
