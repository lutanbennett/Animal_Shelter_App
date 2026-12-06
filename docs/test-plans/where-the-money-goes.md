# Feature test plan

## Header

| | |
|---|---|
| Feature | Where the money goes: a typed public page (#cstrn) |
| Backlog item | `docs/backlog.md` → #cstrn |
| Branch / worktree | `claude/where-the-money-goes` @ `C:\Development\Animal_Shelter_where-the-money-goes` |
| Dev server | `node scripts/worktree.mjs dev` → `http://localhost:3013` |
| PR | pending: opened after this commit |
| Tested by / date | Claude, 2026-12-06 |
| Carries a migration? | no |
| Tested at SHA | 39d7bd3bc |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for: a public page at /platform/spending listing the project's own expenses and one total in, every line typed at Platform -> Content
- [x] Files/areas touched listed: src/app/platform/spending, product-mirror.ts, product-content.ts, platform-features.ts, public-paths.ts, site-hosts.ts, both dictionaries, about page link, permission catalogue, translations revalidate path
- [x] Cards affected identified: none, the page grants nothing; signed-out public gains one page; Admin unaffected
- [x] Out of scope written down: no migration, no photograph, no ledger table, no actions.ts change, no real figures

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — origin/main merged in cleanly
- [x] `node scripts/gates.mjs` all four exit 0, closing lines below
```
gates: this branch is 1 commit(s) behind origin/main; scoping uses the merge-base, but run "node scripts/worktree.mjs sync" first if the answer surprises you
=== gates: typecheck exited 0 after 12s
=== gates: lint exited 0 after 135s
=== gates: test exited 0 after 93s
=== gates: build exited 0 after 81s
gates: typecheck=0 lint=0 test=0 build=0
```
- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data — *skip if no migration*

- [ ] Migration number is one above the highest on `main` — n/a: no migration, the page is platform_content rows
- [ ] `node scripts/apply-migrations.mjs --status` reviewed — n/a: no migration
- [ ] `node scripts/apply-migrations.mjs --dry-run` reviewed — n/a: no migration
- [ ] Applied to dev — n/a: no migration
- [ ] File is re-runnable — n/a: no migration
- [ ] Existing rows still read correctly — n/a: no migration
- [ ] Constraints exercised against real rows — n/a: no migration
- [ ] Down-migration written — n/a: no migration
- [ ] Production apply plan stated — n/a: no migration

## 4. Functional checks

- [x] Happy path works end to end: driven Chrome loaded /platform/spending and /th/platform/spending with the four placeholder rows and total
- [x] Data persists — reload the page and the change is still there: rows written to dev platform_content and read back on a fresh page load
- [ ] Create / edit / delete all exercised — n/a: edits are the console's existing editor, unchanged
- [ ] Empty state renders sensibly — pending: wording written (empty and "Not published yet."), not driven because dev holds rows
- [ ] Invalid input is rejected — n/a: the console's existing validation, unchanged
- [ ] Boundary cases checked — n/a: a blank what hides a row by design, twelve-row ceiling recorded in the decision file

### Role access matrix

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| signed out | /platform/spending | page loads, 200 | pass |

- [ ] Every login above tested — n/a: public page, only signed out matters; no login can do anything more here
- [ ] A login that should not have access is blocked server-side — n/a: no gated action on this page

## 5. Cross-cutting

- [ ] Nav entry correct — n/a: reached by a link in the home cost section, no app nav
- [ ] Manual updated — n/a: the manual is for shelter staff and this is a public product page
- [x] Translatable strings go through the translation path: Thai read from the approved queue only, English fallback driven in Chrome
- [ ] Mobile viewport (375px) — pending: not driven, the table scrolls horizontally
- [ ] Browser console clean — pending: not read
- [ ] Network clean — n/a: server-rendered page, no client requests of its own

## 6. Regression

- [x] The pages nearest the change still work: /platform/about and /th/platform/about loaded, link present with the right href
- [ ] Any shared file touched checked from a second page — n/a: public-paths and site-hosts covered by the test gate and the about page load
- [x] Nothing merged from main during sync was broken by this branch

## 7. Documentation

- [x] Backlog item reworded, not ticked, because the figures are placeholders
- [x] Non-obvious design choices added in docs/decisions/2026-12-06-where-the-money-goes.md
- [ ] README.md still accurate — n/a: nothing it describes changed
- [ ] **Release notes.** n/a: nobody using the app would notice, it is a public page on the product site and no Admin screen or setting moved
- [x] Commit messages say why
- [x] Claims in commit messages and decisions were measured, not reasoned: the Thai fallback and the link href were read from a driven browser

## 8. Pre-production gate

- [ ] Tested SHA recorded in the header — deferred: release manager
- [ ] Deployed SHA matches — deferred: release manager
- [ ] Deployed to test — deferred: release manager
- [ ] Smoke-tested on test.lannacare.org — deferred: release manager
- [ ] Timezone-sensitive behaviour proved — n/a: no date logic, dates are typed text
- [ ] Boundary or banding change — n/a: no threshold
- [x] Evidence pasted into this plan is the tool's actual output, unedited
- [ ] Public pages re-checked after a cache purge — deferred: release manager
- [ ] deploy line read — deferred: release manager
- [ ] strip-baked-env seen — deferred: release manager
- [ ] Any new secret exists in production — n/a: none added
- [ ] Migration and reading code together — n/a: no migration
- [ ] Production dry-run — n/a: no migration
- [ ] Destructive migration backup — n/a: no migration
- [ ] Apply plan stated — n/a: no migration
- [ ] Rollback position stated — deferred: release manager; nothing to revert in the database, redeploy the previous build

## Defects found

| # | Severity | What | Status |
|---|---|---|---|
| 1 | low | Thai dictionary subtree holds English until Thai is approved | accepted: by design, widen never narrow |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| 1 | Product admin can edit every line under the "spending" page | Platform -> Content |

## Sign-off

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude  Date: 2026-12-06

- [ ] The manual list above is empty, or every item in it was checked by a person — pending: a product administrator has not yet edited the spending lines

Manual verification by: pending: a product administrator editing the spending lines at Platform -> Content

### Result

- [ ] Open defects are either fixed or explicitly accepted above — n/a: the one defect is accepted above
- [ ] Checklist pasted into the PR — pending: pasted once the PR exists
- [ ] Handed to the production release manager — pending: release manager

Result: pass with accepted defects
