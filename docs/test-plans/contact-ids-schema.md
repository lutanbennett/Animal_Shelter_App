# Feature test plan — contact-ids-schema

## Header

| | |
|---|---|
| Feature | Schema half of #achid: LINE, Messenger and WhatsApp ids on the shelter account holder |
| Backlog item | `docs/backlog.md` → #achid (retitled, left open: the console half remains) |
| Branch / worktree | `claude/contact-ids-schema` @ `C:\Development\Animal_Shelter_contact-ids-schema` |
| Dev server | not started — no UI surface in this PR |
| PR | pending: opened after this plan |
| Tested by / date | Claude / 2026-12-02 |
| Carries a migration? | yes — `0464_account_holder_messaging_ids.sql` |
| Tested at SHA | `979fac162` |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches the item — three nullable columns on shelters, product_admin_shelters() returning them, the account holder setter widened to 8 arguments (new ones default null)
- [x] Files/areas touched listed — migration 0464, one harness, decision file, backlog line, this plan; nothing under src/
- [x] Roles affected identified — none: only product administrators at aal2 reach these functions, and no screen reads the columns yet
- [x] Anything explicitly out of scope written down — the form, panel, links and readiness dot are the console half

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — origin/main already merged ("Already up to date")
- [x] `node scripts/gates.mjs` — four-gate line pasted in the PR body from the output file
- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data

- [x] Migration number one above main's highest — check-migration-numbers: ok, 0464 against 0463
- [x] `--status` reviewed before applying — 464 applied, 1 pending
- [x] `--dry-run` reviewed — ok, no dependency on another pending file
- [x] Applied to dev and recorded — `applying 0464 … ok`
- [x] File is re-runnable — add column if not exists, create or replace, drop-if-exists plus create
- [x] Existing rows still read correctly — harness: 25 rows before and after, other shelters identical
- [x] Constraints and defaults exercised against real rows — harness (begin…rollback): round trip, blanks to null, five-key call still works, HARNESS PASS
- [x] Down-migration stated — in the file header; additive, old code ignores the columns
- [x] Production apply plan — 0464 with the next release; the console half must not deploy before it

## 4. Functional checks

- [ ] Happy path works end to end — n/a: no UI surface, no code reads these columns yet
- [ ] Data persists — n/a: no UI surface; persistence asserted in the harness
- [ ] Create / edit / delete all exercised — n/a: no UI surface; writes exercised in the harness
- [ ] Empty state renders sensibly — n/a: no UI surface, null is every row's state today
- [ ] Invalid input is rejected with a readable message — n/a: no UI input yet; length refusal is in the function
- [ ] Boundary cases checked — n/a: no UI surface

### Role access matrix

| Role | Can reach | Expected | Result |
|---|---|---|---|
| any card role | the two functions | refused | n/a — guard copied from 0428, unchanged |

- [ ] Every role above tested — n/a: no policy or grant changed beyond the new overload's owner/revoke/grant
- [ ] A role that should not have access is blocked server-side — n/a: same is_product_admin() and aal2 guard as 0428

## 5. Cross-cutting

- [ ] Nav entry correct — n/a: no UI surface
- [ ] Manual updated — n/a: no UI surface
- [ ] Translatable strings — n/a: no strings
- [ ] Mobile viewport — n/a: no UI surface
- [ ] Browser console clean — n/a: no UI surface
- [ ] Network clean — n/a: no UI surface

## 6. Regression

- [x] The pages nearest the change still work — a five-key call still works (harness) and every existing returned column is unchanged, so the live console is unaffected; the build gate compiles it
- [ ] Any shared file touched checked from a second page — n/a: no app file touched
- [x] Nothing merged from main during sync was broken — nothing merged

## 7. Documentation

- [ ] Backlog item ticked — n/a: deliberately left open; retitled to say the schema landed and the console half remains, tag moved to stream
- [x] Decision file added — 2026-12-02-account-holder-messaging-ids-schema.md
- [x] README.md still accurate — it does not list shelter columns
- [ ] Release notes — n/a: nothing a user meets until the console half ships
- [x] Commit messages say why
- [x] Claims were measured — returned columns read from 0462's text, behaviour from the harness on dev

## 8. Pre-production gate

### Tested build

- [ ] Tested SHA recorded in the header, tip of main at deploy time — deferred: release manager
- [ ] Deployed SHA matches the tested SHA — deferred: release manager

### On the deployed build

- [ ] Deployed to test — deferred: release manager
- [ ] Smoke-tested on test — deferred: release manager
- [ ] Timezone-sensitive behaviour proved — n/a: no dates
- [ ] Boundary or banding change — n/a: none
- [ ] Evidence pasted is the tool's actual output — deferred: release manager
- [ ] Public pages re-checked after a cache purge — n/a: public site reads none of this

### Deploy safety

- [ ] deploy line read — deferred: release manager
- [ ] strip-baked-env seen — deferred: release manager
- [ ] Any new secret/env var exists in production — n/a: none

### Migration ordering

- [x] Does this PR contain both a migration and code that reads it? — no; consumer header says so, the console half will read it
- [ ] Production dry-run — deferred: release manager
- [ ] Production backup — n/a: additive only
- [x] Apply plan stated — 0464 with the next release, before the console half deploys

### Rollback

- [x] Rollback position stated — older code ignores the columns and the wider setter

## Defects found

| # | Severity | What | Status |
|---|---|---|---|
| 1 | info | Backlog item quoted line.me/ti/p/~id; the real helper builds line.me/R/ti/p/ | fixed in the spec |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| | none — no UI surface | |

## Sign-off

### Automated and scripted checks

- [x] Everything that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude  Date: 2026-12-02

### Manual verification

- [x] The manual list above is empty

Manual verification by: n/a: no UI surface, no code reads these columns yet

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [ ] Checklist pasted into the PR — n/a: the PR body links it
- [ ] Handed to the production release manager — n/a: through the release's PR list

Result: pass

Release manager acknowledgement: n/a: not yet released
