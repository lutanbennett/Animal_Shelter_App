# Feature test plan

## Header

| | |
|---|---|
| Feature | Slow All bills, Awaiting a document and Translations pages |
| Backlog item | `docs/backlog.md` → #slwpg t1 |
| Branch / worktree | `claude/slwpg-speed` @ `C:\Development\Animal_Shelter_slwpg-speed` |
| Dev server | `node scripts/worktree.mjs dev` → `http://localhost:3006` |
| PR | opened after this commit |
| Tested by / date | Claude, 2027-01-01 |
| Carries a migration? | no |
| Tested at SHA | 3b2b229dc |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for: measure the three pages, start independent reads together, and write the cause down
- [x] Files/areas touched listed: `src/app/management/translations/page.tsx`, `src/app/bills/list/page.tsx`, `src/lib/releases.ts`, backlog files, one decision file
- [x] Cards affected identified: whoever opens Translations or All bills sees the same content; no card, access or control changes
- [x] Anything explicitly **out of scope** written down: the Awaiting a document view (SQL) and loading only what Translations draws

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — `origin/main` merged in cleanly
- [x] `node scripts/gates.mjs` — every gate 0

```
=== gates: typecheck exited 0 after 91s
=== gates: lint exited 0 after 154s
=== gates: test exited 0 after 151s
=== gates: build exited 0 after 288s
gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR — n/a: not yet, the PR does not exist at this commit

## 3. Schema and data

- [ ] Migration checks — n/a: no migration

## 4. Functional checks

- [x] Happy path works end to end: the three pages loaded signed in as admin with their text, before and after
- [ ] Data persists — n/a: read-only change, nothing is saved
- [ ] Create / edit / delete — n/a: no write path changed
- [ ] Empty state — n/a: rendering unchanged
- [ ] Invalid input — n/a: no input handling changed
- [ ] Boundary cases — n/a: only the order reads start in changed
- [ ] All bills with a search or category filter pressed — n/a: that branch waits for the categories exactly as before; typecheck and build cover it, it was not clicked

### Role access matrix

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| admin | all three | opens | opens |

- [ ] Every login above tested — n/a: admin only was needed, the page guards are unchanged
- [ ] A login that should not have access is blocked server-side — n/a: guards unchanged

## 5. Cross-cutting

- [ ] Nav entry — n/a: unchanged
- [ ] Manual — n/a: nothing about how the pages are used changed
- [ ] Translatable strings — n/a: none added
- [ ] Mobile viewport — n/a: no markup changed
- [ ] Browser console — n/a: server-side data loading only, not inspected
- [ ] Network — n/a: server-side data loading only

## 6. Regression

- [x] The pages nearest the change still work: All bills, Translations, Awaiting a document
- [ ] Shared file from a second page — n/a: only `releases.ts` is shared and it gained one line
- [ ] **Every fault leaves a test** — n/a: the fault is elapsed time against a live database, which no unit test or harness here can fail on
- [x] Nothing merged from `main` during `sync` was broken by this branch (only backlog files came in)

## 7. Documentation

- [x] Backlog item ticked in `docs/backlog.md` on this branch
- [x] Non-obvious design choices in `docs/decisions/2027-01-01-slow-pages-cause.md`
- [ ] `README.md` still accurate — n/a: nothing it describes changed
- [x] **Release notes.** One line added to `unreleased`, tagged by card
- [x] Commit messages say why
- [x] Claims were measured; what was not established says so

## 8. Pre-production gate

- [ ] Tested SHA is the tip of `main` at deploy — deferred: release manager
- [ ] Deployed SHA matches — deferred: release manager
- [ ] Deployed to test — deferred: release manager
- [ ] Smoke-tested on test — deferred: release manager
- [ ] Timezone behaviour — n/a: no date logic changed
- [ ] Boundary assertions — n/a: no threshold changed
- [x] Evidence pasted is the tool's output (gates above)
- [ ] Public pages — n/a: no public page changed
- [ ] Deploy reads the production ref — deferred: release manager
- [ ] strip-baked-env line seen — deferred: release manager
- [ ] New secrets — n/a: none
- [ ] Migration ordering — n/a: no migration
- [ ] Rollback position — n/a: code only; rebuild the previous ref on the Pi

## Defects found

| # | Severity | What | Status |
|---|---|---|---|
| 1 | low | Awaiting a document takes about 1 s in one view query | deferred to backlog (needs a migration) |
| 2 | low | Translations reads about 1 MB and draws 40 rows per section | deferred to backlog |

## Left for manual verification

Nothing.

## Sign-off

### Automated and scripted checks

- [x] Everything verifiable without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude  Date: 2027-01-01

### Manual verification

- [ ] The manual list above is empty — n/a: nothing listed

Manual verification by: n/a: no visible change to look at

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [ ] Checklist pasted into the PR — n/a: the plan is a file in the PR
- [ ] Handed to the production release manager — n/a: read at release time

Result: pass with accepted defects

Release manager acknowledgement: pending: release time
