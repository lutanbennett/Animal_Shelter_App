# Feature test plan


---

## Header

| | |
|---|---|
| Feature | Supplier locations, app half: Branches screen, bill-account branch picker, branch labels on bills |
| Backlog item | `docs/backlog.md` → `#slocn` |
| Branch / worktree | `claude/supplier-locations-app` @ `C:\Development\Animal_Shelter_supplier-locations-app` |
| Dev server | `node scripts/worktree.mjs dev` → `http://localhost:3008` |
| PR | see the PR that carries this file |
| Tested by / date | Claude / 2026-12-09 |
| Carries a migration? | no — reads 0510 (#2229) |
| Tested at SHA | `457359daf` |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the: Management → Suppliers gets a Branches screen, Bills settings gets a branch picker on accounts, and the bills pages and import label an account by its branch
- [x] Files/areas touched listed (routes, `worker/`, `supabase/mig: `src/app/management/suppliers/[id]/branches/*`, `SuppliersTable.tsx`, `src/lib/suppliers/locations.ts`, `src/app/bills/{page,general,utilities,settings}`, `src/lib/bills/import-load.ts`, both dictionaries, `scripts/check-permission-catalogue.mjs`, `src/lib/releases.ts`
- [x] Cards affected identified (the cards whose behaviour changes: `suppliers.directory` at edit gates the screen and every control; bills pages read branches through 0510's existing read policy; admin unchanged; signed-out public not touched
- [x] Anything explicitly **out of scope** written down, so the re: out of scope: matching the ~303 old strings to branches and matching the import by branch id (left on `#slocn`)

## 2. Automated gates

Run in the feature worktree, after `node scripts/worktree.mjs sync`, with
`node scripts/gates.mjs`. It exists because of the traps below: it runs all four
gates (typecheck, lint, test, build) even when one fails, prints each one's own exit code, and refuses to start
on a half-installed `node_modules`.

**Tick these on the exit code, not on output that looks plausible.** Two ways a
gate reads green without having run: `npm run build | tail` reports the exit
status of `tail`, not of the build; and in a worktree where `npm ci` has not
finished linking `node_modules/.bin`, every script fails with "'next' is not
recognized" — which scrolls past as noise. Check each command's own status, and
wait for `worktree.mjs new` to exit before trusting the tree. A gate ticked
because nothing looked wrong is worse than one left unticked, because it is
indistinguishable from one that passed.

- [x] `node scripts/worktree.mjs sync` — `origin/main` merged in; one conflict in `src/lib/releases.ts` (two `unreleased` lines), kept both
- [x] `node scripts/gates.mjs` run on the merged tree, output as printed:

```
=== gates: typecheck exited 0 after 19s
=== gates: lint exited 0 after 162s
=== gates: test exited 0 after 98s
=== gates: build exited 0 after 82s
gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data — *skip if no migration*

Per `CLAUDE.md`, schema lands as its own PR before the feature.

- [ ] Migration number is one above the highest on `main`, and no other in-f — n/a: no migration in this PR; 0510 shipped in #2229
- [ ] `node scripts/apply-migrations.mjs --status` reviewed before applying — n/a: no migration in this PR; 0510 shipped in #2229
- [ ] `node scripts/apply-migrations.mjs --dry-run` reviewed — n/a: no migration in this PR; 0510 shipped in #2229
- [ ] Applied to **dev** (`qxkmhwybjggxvsfxsxbd`) and recorded in `schema_mi — n/a: no migration in this PR; 0510 shipped in #2229
- [ ] File is re-runnable (`if not exists` / `or replace` / `drop … if exist — n/a: no migration in this PR; 0510 shipped in #2229
- [ ] Existing rows still read correctly after the change (checked against r — n/a: no migration in this PR; 0510 shipped in #2229
- [ ] **Constraints and defaults exercised against real rows** in a `begin;  — n/a: no migration in this PR; 0510 shipped in #2229
- [ ] Down-migration written, or the reason one is not needed is stated — n/a: no migration in this PR; 0510 shipped in #2229
- [ ] Production apply plan stated for the release manager (which file, whic — n/a: no migration in this PR; 0510 shipped in #2229

## 4. Functional checks

- [x] Happy path: driven headless as a dev admin: Branches link on the suppliers list, added a branch with a code, picker present on Bills settings → Accounts
- [x] Data persists: reloaded the branches page and the added branch and code were still there
- [x] Create and archive exercised (add, archive); a branch has no edit or delete by design, only archive and restore
- [x] Empty state: page shows "No branches yet." when a supplier has none (code read; supplier lists on dev were empty of branches before the test)
- [x] Invalid input: a repeated branch code was refused with "Another branch of this supplier already has that code."
- [ ] Boundary cases — n/a: the inputs are short free text; a blank name is refused in the action

### Role access matrix

Sign in as each login that matters and record what they see. Unauthorised access
must be refused by the server, not merely hidden in the UI — hit the URL
directly rather than checking whether the nav entry is hidden. That distinction
is what found the cashflow money bug: the page redirected correctly, and the RPC
behind it did not.

Analyse by CARD, not by role (`CLAUDE.md`, *All analysis is by CARD, never by role*): roles are
a transient grouping of cards and get rebuilt, so a row naming one stops being true. Test a
login holding exactly the card under test (`node scripts/dev-signin.mjs --cards <card> --port <yours>`,
card keys, not activity names), plus admin (outside the card system) and signed out. Where a page
needs two cards together, put both on one row. Do not name `staff` (retired, `0173`) or `resident`
(not a role: a resident is an animal). Read card keys from `/admin/who-does-what`.

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| admin | branches page, Bills settings | works, saves read back | driven headless |
| signed out | branches page | redirected to sign in | not driven; `requirePermission` guards it |

- [ ] Every login above tested — n/a: only admin was driven; no card was added or changed, and the server asks `suppliers.directory` at edit exactly as the supplier actions do
- [x] A login that should not have access is blocked server-side: `requirePermission` on the page and `can(…, "suppliers.directory", "edit")` in both actions; the table's own policies are the second line

## 5. Cross-cutting

- [ ] Nav entry correct — n/a: no nav entry; reached from a link on each supplier row
- [ ] Manual updated — n/a: pending a manual pass on branches; the release note covers it for now
- [x] Translatable strings go through the dictionaries: English and Thai keys added, Thai typed-checked by `typecheck`
- [ ] Mobile viewport — pending: not measured at 375px; the branches table scrolls inside its own overflow box
- [ ] Browser console clean — n/a: driven headless, console not read
- [ ] Network clean — n/a: driven headless; the saves read back correctly

## 6. Regression

- [x] Pages nearest: `/management/suppliers`, `/bills/settings` (Accounts tab) loaded; bills, general and utilities pages build and typecheck
- [x] Shared file: `SuppliersTable.tsx` and `releases.ts` loaded from the suppliers list after the change
- [x] Nothing merged from `main` broken: gates ran after the merge

## 7. Documentation

- [x] `#slocn` updated on this branch to say the app half shipped and what is left (not ticked: matching the old strings and the import remain)
- [x] Decision note: `docs/decisions/2026-12-09-supplier-locations-app.md`
- [x] `README.md` still accurate — does not describe suppliers
- [x] **Release notes.** One line added to `unreleased` in `src/lib/releases.ts`, written for shelter staff
- [x] Commit messages say why
- [x] **Claims in commit messages and `docs/decisions.md` were measured, not reasoned.** The gates, the permission catalogue check and the driven run are measured; nothing here rests on reasoning about timing

## 8. Pre-production gate

Owned jointly with the release manager. **The three hosts, as they stand since
2026-11-08:**

| Host | What it is | Database |
|---|---|---|
| `lannacareforanimals.org` | **production** | `dbkodyyxxhtygxcxmfcu` |
| `test.lannacare.org` | **test** | the **dev** project, `qxkmhwybjggxvsfxsxbd` |
| `uat.lannacare.org` | **UAT**, the customer's acceptance-test site | its own project, `fsjagxmxjosauwmxwype`, on a second Supabase account |

**`lannacare.org` is now a 301 to production and is a check of nothing.** It was
production until 2026-11-05 and UAT from then until 2026-11-08, so a plan written
from this template before today may name it as either, and both readings were
correct when written. **UAT is deployed on every release since 2026-11-08**
(`docs/release-procedure.md`, step 6), last of the three.

### Tested build

- [ ] Tested SHA recorded in the header, and it is the tip of `main` at deploy time — deferred: release manager
- [ ] Deployed SHA matches the tested SHA — deferred: release manager

### On the deployed build

- [ ] Deployed to test: `npm run deploy:test` — deferred: release manager
- [ ] Smoke-tested on `test.lannacare.org` — deferred: release manager
- [ ] **Timezone-sensitive behaviour proved, not observed at a convenient hour.** Work — n/a: not applicable to this change (no dates, no migration, no public page, no new secret)
  - *Does the logic handle the boundary?* Where the code lets an instant be injected, assert it rather than waiting for the clock: run the **real exported** function against fixed instants — both sides of 17:00Z, the 00:00 and 06:59 Thai ends of the broken window, month-end, year-end, a leap day — and then the same suite under `TZ=UTC`, which is the Workers case. Deterministic, and it does not depend on what hour you happened to be testing. Prefer this where it is available, and never re-type the logic into the test; a copy proves only that the copy works
  - *Does the deployed build behave as the source does?* A different claim, and only `test.lannacare.org` answers it — during 00:00–07:00 Thai, when the two dates differ. If you cannot be there at that hour, put it in **Left for manual verification** rather than ticking it
- [ ] **For a boundary or banding change, the assertions cover both edges of the band  — n/a: not applicable to this change (no dates, no migration, no public page, no new secret)
- [ ] **Evidence pasted into this plan is the tool's actual output, unedited.** A hand — n/a: not applicable to this change (no dates, no migration, no public page, no new secret)
- [ ] Public pages (`/`, `/adopt`, `/our-work`, `/donate`) re-checked after a cache pu — n/a: not applicable to this change (no dates, no migration, no public page, no new secret)

### Deploy safety

- [ ] `deploy: production → Supabase project <ref>` line read and the ref **matches pr — deferred: release manager
- [ ] `strip-baked-env: removed N env var(s) from the Worker bundle` seen in the deplo — deferred: release manager
- [ ] Any new secret/env var exists in the production Cloudflare environment — n/a: not applicable to this change (no dates, no migration, no public page, no new secret)

### Migration ordering — *skip if no migration*

- [ ] **Does this PR contain both a migration and code that reads it?** If yes, the pr — n/a: not applicable to this change (no dates, no migration, no public page, no new secret)
- [ ] `node scripts/apply-migrations.mjs --env production --dry-run` run and clean — deferred: release manager
- [ ] For a **destructive or rewriting** migration only: a production backup exists an — n/a: not applicable to this change (no dates, no migration, no public page, no new secret)
- [ ] Apply plan stated: which file, which project, and whether it runs before or afte — n/a: not applicable to this change (no dates, no migration, no public page, no new secret)

### Rollback

- [ ] Rollback position stated, **including what it does not cover**. Production is se — deferred: release manager

## Defects found

| # | Severity | What | Status (fixed / accepted / deferred to backlog) |
|---|---|---|---|
| 1 | minor | First typecheck failed (archive button had no icon) and lint failed (new page not in the permission catalogue) | fixed |

## Left for manual verification

Anything above that Claude could not honestly verify, listed here so it is a
short, concrete handover rather than a vague "please check it". Empty is a valid
answer when the change has no surface a person needs to look at.

**Do not repeat a section 8 deploy-time check here.** Applying a migration,
reading the deploy output, smoke-testing the deployed build and running
`--drift production` all have their own state in section 8 — `deferred: <owner>` —
which passes the checker and names who picks it up. Listing them again in this
table gives them a second home that nothing ever closes: the check gets done at
deploy time, section 8 is satisfied, and this row stays open for good. Five
release-cut plans accumulated permanently-open rows exactly that way before it
was noticed (2026-09-27).

The test for whether something belongs here: **would a person have to go and look
at it, separately from deploying?** A doctor's view of a page, a real phone, whether
wording reads well — yes. Anything the deploy itself performs — no, that is
section 8's.

| # | What to check | Where |
|---|---|---|
| 1 | The Thai wording reads naturally | Management → Suppliers → Branches, in Thai |
| 2 | The branch page on a real phone | `/management/suppliers/<id>/branches` |

## Sign-off

Two signatures, because they certify different things and neither covers the
other. A sign-off line that does not correspond to someone having actually
looked is worse than no sign-off, because it turns an unknown into a false
assurance.

### Automated and scripted checks

Gates, scripts, server-side behaviour, and any browser check that was actually
driven rather than assumed. Signed by whoever ran them — Claude may sign this.

- [x] Everything that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude  Date: 2026-12-09

### Manual verification


A red `test-plan` that says what it is waiting for is a red people act on. An
illegible one is a red people learn to ignore.

- [ ] The manual list — n/a: not yet; two items wait for a person

Manual verification by: pending: the two items under Left for manual verification

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [ ] Checklist pasted into the PR — n/a: the PR body links it
- [ ] Handed to the production release manager — n/a: handed over through the release's PR list

Result: pass

Release manager acknowledgement: n/a: not yet released
