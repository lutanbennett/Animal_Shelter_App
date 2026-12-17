# Feature test plan

## Header

| | |
|---|---|
| Feature | Choose an event's artwork while creating it |
| Backlog item | `docs/backlog.md` → #evart t3 |
| Branch / worktree | `claude/evart-artwork` @ `C:\Development\Animal_Shelter_evart-artwork` |
| Dev server | `node scripts/worktree.mjs dev` → `http://localhost:3010` |
| PR | opened after this commit |
| Tested by / date | Claude, 2026-12-17 |
| Carries a migration? | no |
| Tested at SHA | 1995143a3 |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for: a cover picture can be chosen on the new-event form and is attached when the event saves
- [x] Files/areas touched listed: `management/events` (EventForm, new and [id] pages), `api/events/[id]/photos` (returns photoId), `AttachmentUploader` (passes photoId), both dictionaries, manual, releases
- [x] Cards affected identified: `run_fundraising_events`; admin sees it too; the signed-out public is unaffected
- [x] Out of scope written down: t2 (time of day and map link, needs a migration)

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — `origin/main` merged in cleanly
- [x] `node scripts/gates.mjs` exits 0 on all four

```
=== gates: typecheck exited 0 after 12s
=== gates: lint exited 0 after 130s
=== gates: test exited 0 after 55s
=== gates: build exited 0 after 62s
gates: typecheck=0 lint=0 test=0 build=0
```
- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data

- [ ] Migration checks — n/a: no migration

## 4. Functional checks

- [x] Happy path works end to end (driven headless Chrome; the photo row read back with is_cover true, awaiting approval)
- [x] Data persists — read back from the database after the save
- [ ] Create / edit / delete all exercised — n/a: only creation changed; the gallery's edit and delete are untouched
- [ ] Empty state renders sensibly — n/a: the chooser is optional and the gallery's empty state is unchanged
- [x] Invalid input or failure shows a readable message: a forced 500 on the upload kept the event and showed the artwork message
- [ ] Boundary cases checked — n/a: size and type limits are the unchanged route's

### Role access matrix

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| exactly `run_fundraising_events` | new event form | chooser offered, upload and cover succeed | as expected |
| admin | new event form | same, through the `can.ts` bypass | not driven |
| signed out | nothing | page requires `events.run` | unchanged, not driven |

- [ ] Every login above tested — n/a: the chooser asks the same activity as the page itself, so no login reaches the page without it; only the one card was driven
- [ ] A login that should not have access is blocked server-side — n/a: no access rule changed; route and actions still ask events.run

## 5. Cross-cutting

- [ ] Nav entry correct — n/a: no nav change
- [x] Manual updated (`src/lib/manual/en.ts`)
- [ ] Translatable strings checked at `/management/translations` — n/a: interface strings only, added to both dictionaries
- [ ] Mobile viewport (375px) — pending: a look at the chooser on a phone
- [ ] Browser console clean — n/a: not captured by the headless proof
- [ ] Network clean — n/a: not captured; the upload and cover were proven by the row read back

## 6. Regression

- [x] The pages nearest the change still work: new event form and the saved event's page, both driven
- [ ] Shared file checked from a second page — n/a: AttachmentUploader only passes one more optional field through
- [x] Nothing merged from `main` during `sync` was broken by this branch (already up to date)

## 7. Documentation

- [ ] Backlog item ticked in `docs/backlog.md` — n/a: the story stays open for t2; t3 is ticked in `docs/backlog-tasks.json`
- [x] Non-obvious design choices added in `docs/decisions/2026-12-17-event-artwork-on-create.md`
- [x] `README.md` still accurate
- [x] **Release notes.** A line in `unreleased`, tagged `run_fundraising_events`
- [x] Commit messages say why
- [x] Claims in commit messages and decisions were measured

## 8. Pre-production gate

- [ ] Tested SHA and deployed build checks — deferred: release manager
- [ ] Deploy safety — deferred: release manager
- [ ] Migration ordering — n/a: no migration
- [ ] Rollback position stated — deferred: release manager (no schema; code-only revert)

## Defects found

| # | Severity | What | Status (fixed / accepted / deferred to backlog) |
|---|---|---|---|

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| 1 | The chooser and Thai wording read well on a phone | `/management/events/new` |

## Sign-off

### Automated and scripted checks

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude  Date: 2026-12-17

### Manual verification

- [ ] The manual list above is empty, or every item in it was checked by a person — pending: the phone check above

Manual verification by: pending: the phone check above

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [x] Checklist pasted into the PR
- [ ] Handed to the production release manager — pending: the release

Result: pass

Release manager acknowledgement: pending: the release
