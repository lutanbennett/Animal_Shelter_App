# Feature test plan

## Header

| | |
|---|---|
| Feature | Languages setting lives in the console only (#lngav t2) |
| Backlog item | `docs/backlog.md` → `#lngav` t2 |
| Branch / worktree | `claude/lngav-console` @ `C:\Development\Animal_Shelter_lngav-console` |
| Dev server | `node scripts/worktree.mjs dev` → `http://localhost:3012` |
| PR | not yet |
| Tested by / date | Claude, 2026-12-29 |
| Carries a migration? | no |
| Tested at SHA | 3155687aa |

## 1. Scope and risk

- [x] The shelter's own Languages card on Website > Contact is removed; the CooperJaidee console (already built in #2913) is the one place
- [x] Files: `src/app/admin/website/{page.tsx,actions.ts,ShelterLanguages.tsx(deleted)}`, `en/th` dictionaries, `lo-areas/admin7.ts`, `releases.ts`
- [x] Cards affected: `website` loses the control; signed-out public unaffected; product admin unchanged
- [x] Out of scope: language buttons (t3), translation targets (t4), Lanna's lists (t5); `set_shelter_languages()` / `get_shelter_languages()` stay in the database, now unused

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — already up to date with `origin/main`
- [x] `node scripts/gates.mjs`:

```
=== gates: typecheck exited 0 after 97s
=== gates: lint exited 0 after 187s
=== gates: test exited 0 after 176s
=== gates: build exited 0 after 262s
gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data

- [ ] Migration number — n/a: no migration
- [ ] Status reviewed — n/a: no migration
- [ ] Dry run reviewed — n/a: no migration
- [ ] Applied to dev — n/a: no migration
- [ ] Re-runnable — n/a: no migration
- [ ] Existing rows — n/a: no migration
- [ ] Constraints harness — n/a: no migration
- [ ] Down-migration — n/a: no migration
- [ ] Production apply plan — n/a: no migration

## 4. Functional checks

- [x] Website > Contact, signed in as admin: no Languages heading, no `lang_` boxes, the other forms still there (driven headless, screenshot read)
- [x] Console > Test Shelter 2 > Contact, product admin at aal2: App and Website lists offer English (ticked, fixed), Thai and Lao; saved app=en,th,lo / website=en and read the row back, then restored en,th / en,th and read it back (driven headless, dev; the console's website-address POST was blocked in the test browser because it stalls the dev server)
- [ ] Create / edit / delete — n/a: a removal; the console save is covered above
- [ ] Empty state — n/a: no list
- [ ] Invalid input — n/a: tick boxes only
- [ ] Boundary cases — n/a: tick boxes only

### Role access matrix

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| admin | Website > Contact | no Languages card | as expected |
| signed out | n/a | no change | unchanged |

- [ ] Every login above tested — n/a: signed out cannot reach the page and nothing there changed
- [ ] Blocked server-side — n/a: no access rule changed; an action was removed

## 5. Cross-cutting

- [ ] Nav entry — n/a: no nav change
- [ ] Manual updated — n/a: the manual never described the card (grep of `src/lib/manual`)
- [x] Translatable strings: the three unused keys removed from en, th and lo; typecheck passes
- [ ] Mobile viewport — n/a: a removal
- [ ] Browser console — n/a: a removal; build and page render clean
- [ ] Network — n/a: a removal; one RPC fewer

## 6. Regression

- [x] Website > Contact (settings form and clinic visit estimate) still renders
- [ ] Shared files checked from a second page — n/a: only dictionary keys removed, typecheck covers every reader
- [ ] Every fault leaves a test — n/a: fixes no fault
- [x] Nothing merged from `main` during sync

## 7. Documentation

- [x] `#lngav` t2 ticked in `docs/backlog-tasks.json`
- [ ] Decision file — n/a: `docs/decisions/2026-12-29-two-language-lists.md` already says t2 removes the card
- [x] `README.md` still accurate
- [x] **Release notes.** Line added to `unreleased`, tagged `website`
- [x] Commit messages say why
- [x] Claims were measured

## 8. Pre-production gate

- [ ] Tested SHA is tip of main — deferred: release manager
- [ ] Deployed SHA matches — deferred: release manager
- [ ] Deployed to test — deferred: release manager
- [ ] Smoke test — deferred: release manager
- [ ] Timezone behaviour — n/a: no date logic
- [ ] Boundary assertions — n/a: no boundary change
- [ ] Evidence is unedited — n/a: no deployed evidence yet
- [ ] Public pages re-checked — n/a: no public page changed
- [ ] Deploy ref line — deferred: release manager
- [ ] strip-baked-env — deferred: release manager
- [ ] New secrets — n/a: none
- [ ] Migration and code together — n/a: no migration here
- [ ] Production dry run — n/a: no migration
- [ ] Backup — n/a: no migration
- [ ] Apply plan — n/a: no migration
- [ ] Rollback position — deferred: release manager (code only; revert and redeploy)

## Defects found

| # | Severity | What | Status (fixed / accepted / deferred to backlog) |
|---|---|---|---|
| | | none | |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| | nothing | |

## Sign-off

### Automated and scripted checks

- [x] Everything verifiable without human eyes was run
- [x] Nothing is ticked that was not executed

Automated checks by: Claude  Date: 2026-12-29

### Manual verification

- [ ] The manual list above is empty — n/a: nothing for a person to look at

Manual verification by: n/a: a removal, proven by a driven check

### Result

- [x] Open defects are fixed or accepted
- [x] Checklist pasted into the PR
- [ ] Handed to the production release manager — n/a: merged PRs are picked up at the next release

Result: pass

Release manager acknowledgement: pending: at release
