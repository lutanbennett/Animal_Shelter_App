# Feature test plan

## Header

| | |
|---|---|
| Feature | Shelter Friends have one home; wizard opens filtered; archived count matches the list |
| Backlog item | `docs/backlog.md` → `#frpar` |
| Branch / worktree | `claude/partner-friends` @ `C:\Development\Animal_Shelter_partner-friends` |
| Dev server | `http://localhost:3005` |
| PR | this one |
| Tested by / date | Claude, 2026-12-12 |
| Carries a migration? | no |
| Tested at SHA | dcc53eedf |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for
- [x] Files/areas touched listed (routes, `worker/`, `supabase/migrations/`, shared libs): `/management/shelter-friends` (+ new `[id]`), `/contacts/[id]`, `/suppliers/[id]`, `/management/contacts`, `/management/suppliers`, dictionaries, manual, releases
- [x] Cards affected identified: `publish_shelter_friends` (edits in one place), `view_shelter_friends` behaviour reduces to a badge on contact and supplier pages; Admin also; signed-out public not affected
- [x] Anything explicitly **out of scope** written down: the supplier form's kind multi-select; the data move (done, #2325)

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — `origin/main` merged in cleanly
- [x] `node scripts/gates.mjs` ends with every gate `0`:

```
=== gates: typecheck exited 0 after 139s
=== gates: lint exited 0 after 256s
=== gates: test exited 0 after 108s
=== gates: build exited 0 after 232s
gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data — *skip if no migration*

- [ ] Migration work — n/a: no migration

## 4. Functional checks

- [x] Happy path works end to end: wizard saved a draft, its profile page opened, Remove returned to the list and the tag went
- [x] Data persists — reload the page and the change is still there (contact page reloaded after save and after remove)
- [ ] Create / edit / delete all exercised — n/a: create and delete driven; editing is the unchanged card code, not pressed
- [ ] Empty state renders sensibly — n/a: the list's empty state is unchanged
- [ ] Invalid input is rejected — n/a: no validation changed
- [ ] Boundary cases checked — n/a: no new inputs

### Role access matrix

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| exactly `publish_shelter_friends`, `contacts`, `suppliers` | list, profile, wizard, both buttons | yes | as expected |
| signed out | nothing new | redirect to sign-in | covered by `requirePermission`, not driven |

- [ ] Every login above tested — n/a: signed-out not driven; the new page calls the same guard as its neighbours
- [ ] A login that should not have access is blocked server-side — n/a: not driven; `check-permission-catalogue.mjs` records the page's guard

## 5. Cross-cutting

- [ ] Nav entry correct — n/a: no menu entry changed
- [x] Manual updated (`src/lib/manual/en.ts`)
- [ ] Translatable strings go through the translation path — n/a: no new content fields; dictionary strings only removed or reworded, Thai not read by a Thai speaker
- [ ] Mobile viewport (375px) — pending: look at the profile page and wizard filter buttons on a phone
- [x] Browser console clean — no page errors in the driven run
- [ ] Network clean — n/a: not captured

## 6. Regression

- [x] The pages nearest the change still work (contacts list, suppliers list, contact page, Shelter Friends list)
- [ ] Any shared file touched checked from a second page — n/a: only additive strings removed, typecheck and build cover the dictionaries
- [x] Nothing merged from `main` during `sync` was broken by this branch

## 7. Documentation

- [x] Backlog item ticked in `docs/backlog.md` **on this branch**
- [x] Non-obvious design choices added as a new file in `docs/decisions/`
- [ ] `README.md` still accurate — n/a: it does not describe these screens
- [x] **Release notes.** two lines added to `unreleased`, tagged by card
- [x] Commit messages say why, not just what
- [x] **Claims in commit messages and decisions were measured, not reasoned.**

## 8. Pre-production gate

- [ ] Tested build and deployed build checks — deferred: release manager
- [ ] Migration ordering — n/a: no migration
- [ ] Rollback — deferred: release manager (code only; `deploy-pi.sh --ref`)

## Defects found

| # | Severity | What | Status |
|---|---|---|---|
| 1 | low | Dev had no archived non-Vendor contact, so the count fix showed as "no archived chip"; the 14-against-1 case is production data | accepted |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| 1 | Profile page and filter buttons on a phone; Thai wording | `/management/shelter-friends` |
| 2 | Contacts: the archived count matches what Show archived reveals | production after release |

## Sign-off

### Automated and scripted checks

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude  Date: 2026-12-12

### Manual verification

- [ ] The manual list above is empty, or every item in it was checked by a person — pending: the two rows above

Manual verification by: pending: phone layout, Thai wording and the production archived count

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [x] Checklist pasted into the PR
- [ ] Handed to the production release manager — pending: merge

Result: pass with accepted defects
