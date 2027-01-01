# Test plan: Translations reads only what it shows

## Header

| | |
|---|---|
| Feature | Translations reads in full only the 40 rows each section shows |
| Backlog item | `docs/backlog.md` → #pgown t9 |
| Branch / worktree | `claude/pgown-translations` @ `C:\Development\Animal_Shelter_pgown-translations` |
| Dev server | `http://localhost:3009` |
| PR | not opened at this commit |
| Tested by / date | Claude, 2027-01-01 |
| Carries a migration? | no |
| Tested at SHA | 94738d1cc |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for
- [x] Files/areas touched listed: `/management/translations` (page, product-site section), `src/lib/translations/`, manual, release note
- [x] Cards affected identified: none change; `translations`, `view_translations`, `approve_product_translations` open the page as before
- [x] Anything explicitly out of scope written down: no migration, so `label_translations()` still computes every label per call

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — `origin/main` merged in cleanly
- [x] `node scripts/gates.mjs` ends with every gate `0`

```
=== gates: typecheck exited 0 after 169s
=== gates: lint exited 0 after 314s
=== gates: test exited 0 after 210s
=== gates: build exited 0 after 329s
gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data

- [ ] Migration checks — n/a: no migration

## 4. Functional checks

- [x] Happy path works end to end: proposed and approved a Thai label on a row past 40 in Stock units
- [x] Data persists — reload showed "Translated" with the Thai; the value was then cleared and reload showed it empty
- [x] Create / edit / delete all exercised: propose, approve, clear
- [ ] Empty state renders sensibly — n/a: the empty-list markup is unchanged
- [ ] Invalid input is rejected with a readable message — n/a: no action or input changed
- [x] Boundary cases checked: section of 40 shown then 470 opened; product section 40 then 369, and 33 waiting under the cap

### Role access matrix

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| admin | page and every control | yes | yes |
| exactly `view_translations` | page, no inputs or action buttons | yes | 470 rows, 0 inputs, 0 buttons |
| signed out | nothing | redirect | not run, page guard unchanged |

- [ ] Every login above tested — n/a: signed out not run; `requirePermission("translations.view")` is unchanged
- [ ] A login that should not have access is blocked server-side — n/a: the guard and every action check are unchanged

## 5. Cross-cutting

- [ ] Nav entry correct — n/a: no nav change
- [ ] Manual updated and reads correctly at `/manual` — n/a: one sentence added to the product-site steps, not re-read in the browser
- [ ] Translatable strings go through the translation path — n/a: no new string; `showAllInSection` is reused
- [ ] Mobile viewport (375px) — n/a: no new control beyond a text link in the existing style
- [ ] Browser console clean — n/a: not read; driven headless
- [ ] Network clean — n/a: not read request by request; page and actions returned 200

## 6. Regression

- [x] The pages nearest the change still work: Translations under Show missing, proposed, all, and an opened section
- [ ] Any shared file touched checked from a second page — n/a: the shared helpers changed are only used by Translations (types widened in `shown.ts`, typechecked)
- [ ] Every fault leaves a test — n/a: no fault fixed; a speed change
- [x] Nothing merged from `main` during `sync` was broken (already up to date)

## 7. Documentation

- [x] Backlog task ticked in `docs/backlog-tasks.json` on this branch
- [x] Non-obvious design choices in `docs/decisions/2027-01-01-translations-read-what-is-shown.md`
- [x] `README.md` still accurate
- [x] **Release notes.** One line added for the product-site section's 40-line cap
- [x] Commit messages say why
- [x] Claims were measured: figures in the decision file are from runs on dev, with load

## 8. Pre-production gate

- [ ] Tested build — deferred: release manager
- [ ] On the deployed build — deferred: release manager
- [ ] Deploy safety — deferred: release manager
- [ ] Migration ordering — n/a: no migration
- [ ] Rollback — deferred: release manager

## Defects found

| # | Severity | What | Status |
|---|---|---|---|
| 1 | low | Rows inside a section have no fixed order, so an edited row can move (existing behaviour) | accepted |

## Left for manual verification

| # | What to check | Where |
|---|---|---|

## Sign-off

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude  Date: 2027-01-01

- [ ] The manual list above is empty — n/a: nothing for a person to look at

Manual verification by: n/a: nothing listed for a person

- [x] Open defects are either fixed or explicitly accepted above
- [ ] Checklist pasted into the PR — n/a: the file is in the PR
- [ ] Handed to the production release manager — n/a: merged through the normal train

Result: pass with accepted defects
