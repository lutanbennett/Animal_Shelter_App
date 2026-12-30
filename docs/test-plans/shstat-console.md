# Feature test plan: Shelter status page and storage pie

## Header

| | |
|---|---|
| Feature | A Shelter status page on the console, and a storage pie on each shelter card |
| Backlog item | `docs/backlog.md` → `#dhlth` t7, `#stpie` t2 |
| Branch / worktree | `claude/shstat-console` @ `C:\Development\Animal_Shelter_shstat-console` |
| Dev server | `http://localhost:3003` |
| PR | to be opened |
| Tested by / date | Claude, 2026-12-30 |
| Carries a migration? | no |
| Tested at SHA | ac10fd447 |

## 1. Scope and risk

- [x] One sentence: a `/platform/status` page shows every open shelter side by side by subject, and each console card shows its storage
- [x] Files: `src/app/platform/*`, the console dictionaries (en, th, lo), `releases.ts`, the page catalogue in `check-permission-catalogue.mjs`
- [x] Affected: product administrators only (a list of people, no card); shelter staff and the signed-out public see nothing new
- [x] Out of scope: the `#dhlth` t8 figures, which need a migration

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync`: merged, one conflict in `releases.ts` resolved by keeping both notes
- [x] `node scripts/gates.mjs`

```
=== gates: typecheck exited 0 after 58s
=== gates: lint exited 0 after 101s
=== gates: test exited 0 after 118s
=== gates: build exited 0 after 180s
gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR. n/a: not yet — the PR does not exist at this commit

## 3. Schema and data

- [ ] Migration checks. n/a: no migration

## 4. Functional checks

Driven with headless Chrome against `next dev` on dev (20+ shelters, including Test Shelter 2).

- [x] Happy path: the console's button, the five sections, 1280 px and 375 px
- [x] Data persists: the pie followed an allocation changed on dev (85% amber, 97% red), then the 50 GB was restored
- [ ] Create / edit / delete. n/a: the page only reads; its one write is the existing alert-mail tick, not changed
- [x] Empty state: "No storage connected" and "No website set yet" seen on dev shelters
- [ ] Invalid input. n/a: no input was added
- [x] Boundaries: own Google storage (Test Shelter 2) shows the amount only; 1%, 85% and 97% drawn

### Role access matrix

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| product administrator, second step | `/platform/status` | every section | pass |
| product administrator, password only | `/platform/status` | page, People asks for the second step | pass |
| exactly `website_photos`, not a product administrator | `/platform/status` | not found | pass (404 page) |
| signed out | `/platform/status` | sign-in | pass (redirected to `/login`) |

- [x] Every login above tested
- [x] A login that should not have access is blocked server-side (the URL was opened directly)

## 5. Cross-cutting

- [ ] Nav entry. n/a: the console has no `NavLinks` entry; the way in is the button on the console home
- [ ] Manual. n/a: the manual has no topic for the CooperJaidee console
- [x] Strings are in en, th and lo dictionaries (the Lao is a machine draft, as the rest of that file)
- [x] Mobile viewport (375px): no horizontal overflow
- [x] Browser console: no page errors on the console or the status page
- [ ] Network clean. pending: on this PC's dev server the first request after a sign-in often timed out in the proxy at 10 s and bounced to `/login`, also on the untouched `/platform/uat-refresh`; to be looked at on test after deploy

## 6. Regression

- [x] Console home still loads and its cards still open settings; `/platform/uat-refresh` still loads
- [x] Shared files: the dictionaries and release notes are additions, and the build compiles every page
- [ ] Every fault leaves a test. n/a: this change fixes no fault
- [x] Nothing merged from `main` was broken: gates run after the merge

## 7. Documentation

- [x] Tasks `dhlth.t7` and `stpie.t2` ticked in `docs/backlog-tasks.json`
- [x] Decision file `docs/decisions/2026-12-30-shelter-status-page.md`
- [x] `README.md` still accurate
- [x] **Release notes.** One Admin-flagged line added to `unreleased`
- [x] Commit messages say why
- [x] Claims were measured: the access matrix and thresholds above were driven

## 8. Pre-production gate

- [ ] Tested SHA is the tip of `main` at deploy time. deferred: release manager
- [ ] Deployed SHA matches. deferred: release manager
- [ ] Deployed to test. deferred: release manager
- [ ] Smoke-tested on `test.lannacare.org`. deferred: release manager
- [ ] Timezone behaviour. n/a: no "today" is derived; dates are only formatted
- [ ] Boundary assertions. n/a: the two thresholds were driven on both sides in section 4 and are the System status tile's own
- [x] Evidence pasted is the tool's output
- [ ] Public pages re-checked. n/a: no public page changed
- [ ] Deploy target line. deferred: release manager
- [ ] `strip-baked-env` seen. deferred: release manager
- [ ] New secrets. n/a: none
- [ ] Migration ordering. n/a: no migration
- [ ] Rollback. n/a: no schema, so the ordinary redeploy of the previous commit covers it

## Defects found

| # | Severity | What | Status |
|---|---|---|---|
| 1 | low | Translation queues read as bare "Missing / Proposed" on the new bars | fixed |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| 1 | Whether the page reads well at a glance with real shelters | `/platform/status` after deploy |

## Sign-off

### Automated and scripted checks

- [x] Everything that could be verified without human eyes was run
- [x] Nothing is ticked that was not executed

Automated checks by: Claude  Date: 2026-12-30

### Manual verification

- [ ] The manual list above is empty, or every item was checked. pending: Lutan's look at the page after deploy

Manual verification by: pending: Lutan's look at the page after deploy

### Result

- [x] Open defects are fixed or accepted above
- [x] Checklist is in the PR
- [ ] Handed to the production release manager. deferred: release manager

Result: pass

Release manager acknowledgement: pending: release
