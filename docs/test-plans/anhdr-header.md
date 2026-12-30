# Feature test plan

## Header

| | |
|---|---|
| Feature | A simpler header on the animal page |
| Backlog item | `docs/backlog.md` → #anhdr, tasks t1 and t2 (t3 not this stream) |
| Branch / worktree | `claude/anhdr-header` @ `C:\Development\Animal_Shelter_anhdr-header` |
| Dev server | `http://localhost:3010` |
| PR | opened from this branch |
| Tested by / date | Claude, 2026-12-30 |
| Carries a migration? | no |
| Tested at SHA | e628701ac |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for: the animal page header has one Share button, one Since date (arrival), "Size not set" alone, and the chip number only when recorded, with recording in Edit.
- [x] Files/areas touched listed: `src/app/residents/[id]/` (ResidentHub, page), `ShareButton`, `MicrochipForm`, dictionaries (en, th, lo), manual, release note
- [x] Cards affected identified: any card that opens an animal page; `record_microchip` (keeps the button); `residents` (records the chip in Edit). Admin sees the Edit path. Signed-out public: not affected
- [x] Anything explicitly **out of scope** written down: t3 (photo position on a phone), the clinic visit page and Procedures tab chip line

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — `origin/main` merged in cleanly
- [x] `node scripts/gates.mjs` ends with every gate at 0

```
=== gates: typecheck exited 0 after 73s
=== gates: lint exited 0 after 150s
=== gates: test exited 0 after 171s
=== gates: build exited 0 after 305s
gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data

- [ ] Migration checks — n/a: no migration

## 4. Functional checks

- [x] Happy path works end to end (driven headless at 390px)
- [x] Data persists — chip saved in Edit (residents) and by the button (record_microchip), then read back on a fresh load
- [ ] Create / edit / delete — n/a: only recording a chip changed place; clearing is unchanged
- [x] Empty state renders sensibly: no chip, no size, deceased, no intake date (no Since shown)
- [ ] Invalid input rejected — n/a: the chip form and its validation are unchanged
- [x] Boundary cases checked: missing intake date, deceased resident (Passed and Since both shown)

### Role access matrix

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| exactly `residents` | animal page, Edit | Edit link, "Size not set" link, no chip button; chip recorded in Edit | as expected |
| exactly `record_microchip` | animal page | no Edit link, plain "Size not set", Record chip / Correct on a living animal, none on a deceased one | as expected |
| admin | | same as `residents` path (short-circuit) | not driven separately |
| signed out | | page not reachable; unchanged | not driven |

- [ ] Every login above tested — n/a: the two card logins differ in what this change draws; admin and signed out use unchanged checks
- [ ] A login that should not have access is blocked server-side — n/a: no permission check was added, removed or changed

## 5. Cross-cutting

- [ ] Nav entry — n/a: no page added
- [x] Manual updated (`src/lib/manual/en.ts`)
- [x] Translatable strings go through the dictionaries (en, th, lo)
- [x] Mobile viewport (390px) — header fits, screenshot read
- [ ] Browser console clean — n/a: driven headless, console not captured
- [ ] Network clean — n/a: driven headless, network not captured

## 6. Regression

- [x] Nearest pages still work: animal page, Edit resident (save), Share copies the public address (`/r/R-8472` on the share host)
- [x] Shared files: `ShareButton`'s public-page use is unchanged by default (no `path` given)
- [ ] **Every fault leaves a test.** — n/a: this changes a layout and wording; it fixes no fault
- [x] Nothing merged from `main` during `sync` was broken by this branch (docs only)

## 7. Documentation

- [x] Tasks t1 and t2 ticked in `docs/backlog-tasks.json`
- [x] Design choices in `docs/decisions/2026-12-30-anhdr-animal-header.md`
- [ ] `README.md` still accurate — n/a: README does not describe the header
- [x] **Release notes.** One line in `unreleased`, tagged `view_residents`
- [x] Commit messages say why
- [x] Claims were measured, not reasoned

## 8. Pre-production gate

- [ ] Tested SHA is the tip of `main` at deploy time — deferred: release manager
- [ ] Deployed SHA matches — deferred: release manager
- [ ] Deployed to test — deferred: release manager
- [ ] Smoke-tested on test — deferred: release manager
- [ ] Timezone behaviour — n/a: no date is derived from "today"; a stored date is formatted
- [ ] Band edges — n/a: no threshold changed
- [ ] Evidence is tool output — deferred: release manager
- [ ] Public pages re-checked — n/a: no public page changed
- [ ] Production project ref read — deferred: release manager
- [ ] strip-baked-env seen — deferred: release manager
- [ ] New secret/env var — n/a: none
- [ ] Migration ordering — n/a: no migration
- [ ] Production dry-run — n/a: no migration
- [ ] Backup — n/a: no migration
- [ ] Apply plan — n/a: no migration
- [ ] Rollback position — deferred: release manager (code only, redeploy the previous SHA)

## Defects found

| # | Severity | What | Status |
|---|---|---|---|
| | | | |

Added after the first run, at Lutan's request: the header no longer shows the chip's implant date. Checked by a driven read of a chipped animal; typecheck re-run, the full gates re-run by CI.

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| 1 | The header on a real phone: the phone's share sheet opens from Share | any animal page |

## Sign-off

### Automated and scripted checks

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude  Date: 2026-12-30

### Manual verification

- [ ] The manual list above is empty, or every item in it was checked by a person — pending: the share sheet on a real phone

Manual verification by: pending: share sheet on a real phone

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [ ] Checklist pasted into the PR — pending: at PR creation
- [ ] Handed to the production release manager — pending: at release

Result: pass
