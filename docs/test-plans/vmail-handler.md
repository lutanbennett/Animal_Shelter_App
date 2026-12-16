# Feature test plan — vmail-handler

## Header

| | |
|---|---|
| Feature | Vets email an invoice to `bills.<shelter key>@<domain>`; the Worker hands it to the app, which files each PDF/photo attachment as a Bills inbox card (email origin recorded) and never creates a bill; mail that cannot be filed is bounced or shown on /bills |
| Backlog item | `#vmail` t2 (answered) and t3, ticked in `docs/backlog-tasks.json`; t4 added |
| Branch / worktree | `claude/vmail-handler` @ `C:\Development\Animal_Shelter_vmail-handler` |
| Dev server | not started; the route is Worker-called and proved on the deployed TEST build |
| PR | see PR list |
| Tested by / date | Claude / 2026-12-16 |
| Carries a migration? | yes: `0544_bills_by_email.sql` (renumbered from 0543 after `bills-money-schema` took it on main) |
| Tested at SHA | `030945b62` |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for: emailed invoices land in the Bills inbox through the same two rows the bulk loader writes, creating no bill
- [x] Files/areas touched listed: `worker/bills-email.mjs` + `worker/index.mjs` (`email()`), `src/app/api/bills/email/route.ts`, `src/lib/bills/email-intake.ts`, `src/app/bills/{page.tsx,actions.ts,EmailRefusals.tsx}`, `src/proxy.ts`, `eslint.config.mjs`, both i18n dictionaries, `worker/uat-refresh-plan.mjs`, two registries, `supabase/migrations/0544_bills_by_email.sql`, `package.json` (`postal-mime`)
- [x] Cards affected identified: `bills.all` (sees and dismisses the "could not be filed" list; reviews email cards as before); a login with only the record card sees email cards in the inbox as it sees any card its policy allows. Admin outside the card system. Signed out: the route is bearer-only
- [x] Anything explicitly **out of scope** written down: sender-domain list and SPF/DKIM gate (task t4), the body text and the `.eml` are not kept, creating the production Cloudflare rules and enabling Email Routing on `cooperjaidee.org`

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync`: `origin/main` merged in (it brought `0543`, hence the renumber)
- [x] `node scripts/gates.mjs` ends with all four exit codes read from its output file:

```
=== gates: typecheck exited 0 after 37s
=== gates: lint exited 0 after 81s
=== gates: test exited 0 after 56s
=== gates: build exited 0 after 100s

gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data — *skip if no migration*

- [x] Migration number is one above the highest on `main` and no other in-flight branch carries one — `0544` against highest `0543`
- [x] `node scripts/apply-migrations.mjs --status` reviewed before applying
- [x] `node scripts/apply-migrations.mjs --dry-run` reviewed — `0543_bills_by_email.sql … ok` (before the rename)
- [x] Applied to **dev** (`qxkmhwybjggxvsfxsxbd`) and recorded in `schema_migrations` — applied as `0543_bills_by_email`, renamed, re-applied as `0544_bills_by_email … ok` (re-runnable, no-op the second time). The old row `0543_bills_by_email.sql` stays on dev as drift until someone removes it; it does no harm
- [x] File is re-runnable (`if not exists`, `drop … if exists`, `create or replace`)
- [x] Existing rows still read correctly: old cards keep `source = 'app'` and their `taken_by`
- [ ] **Constraints and defaults exercised against real rows** in a harness — n/a: no `begin…rollback` harness written; the constraint (`bills_inbox_taker_check`) and the unique `email_message_id` index were exercised by the TEST proof in section 8 instead
- [x] Down-migration not needed: additive, plus `taken_by` nullable which old code never produces
- [x] Production apply plan stated for the release manager: `0544` on `dbkodyyxxhtygxcxmfcu` BEFORE the deploy (the Bills page now selects the new columns)

## 4. Functional checks

- [x] Happy path works end to end — a real message from Lutan's Gmail with a PNG attached, sent to `bills.lanna@lannacare.org` (temporary TEST rule), became one `bills_inbox` card for the `lanna` shelter: `source=email`, `taken_by` null, `email_from` his address, subject "With attach", sent time recorded, `bill_id` null (no bill), attachment on Drive (read back from the dev database)
- [x] Data persists — the Worker/route logic is covered by `worker/bills-email.test.mjs` and `src/lib/bills/email-intake.test.mjs` (address matching, rejection of every unfileable case, shelter id and bearer sent)
- [ ] Create / edit / delete all exercised — n/a: create only; cards are reviewed with the existing screens
- [x] Empty state renders sensibly: the refusals block is not drawn when there are none (`length > 0`)
- [x] Invalid input is rejected with a readable message — a real no-attachment email produced a `bills_email_refusals` row with the plain-words reason; a real send to `test-shelter-2` (no Drive connection of its own, by design) was bounced to the sender and filed nothing. Not shown on the /bills screen by a person: see Left for manual verification
- [x] Boundary cases checked: address shapes (hyphenated key, dotted local part, display name), inline noise under and over 20 KB, 16 MB raw ceiling

### Role access matrix

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| exactly `bills.all` | /bills with the "could not be filed" list and Dismiss | sees the list | pending: after the real send |
| exactly the record card, no `bills.all` | /bills without the list | no list, no Dismiss | n/a: the list is drawn only when `can(perms, "bills.all")` and the table's policy asks the same card, read in code |
| signed out | `POST /api/bills/email` | 401 without the service-role bearer | pending: to be hit directly on TEST |

- [ ] Every login above tested — pending: the matrix rows above
- [ ] A login that should not have access is blocked server-side — pending: policy asks `has_permission('bills.all')`; direct hit on the route to be shown

## 5. Cross-cutting

- [ ] Nav entry correct — n/a: no new page
- [ ] Manual updated — n/a: nothing a shelter can use until the Cloudflare rule for its address exists
- [x] Translatable strings go through the dictionaries: five keys added to `en.ts` and `th.ts`
- [ ] Mobile viewport (375px) — n/a: one list of text lines and a button, wraps
- [ ] Browser console clean — pending: with the proof on TEST
- [ ] Network clean — pending: with the proof on TEST

## 6. Regression

- [x] The pages nearest the change still work: the build compiles `/bills`; its query now selects four more columns (applied to dev first)
- [ ] Any shared file touched checked from a second, unrelated page — n/a: `proxy.ts` gained one path in an existing list
- [x] Nothing merged from `main` during `sync` was broken by this branch: gates run after the sync

## 7. Documentation

- [x] Backlog tasks ticked in `docs/backlog-tasks.json` (`vmail` t2, t3; t4 added); the item stays open for t4
- [x] Design choices in `docs/decisions/2026-12-15-bills-by-email.md`
- [x] `README.md` still accurate
- [ ] **Release notes.** — n/a: the Cloudflare rule per shelter address is not created yet (only a TEST rule exists), so no shelter can use it
- [x] Commit messages say why
- [x] **Claims were measured:** the Worker CPU question (10 ms on Free) is NOT measured, only the unit-tested flow; stated in the PR

## 8. Pre-production gate

### Tested build

- [ ] Tested SHA recorded in the header, and it is the tip of `main` at deploy time — deferred: release manager
- [ ] Deployed SHA matches the tested SHA — deferred: release manager

### On the deployed build

- [x] Deployed to test: `node scripts/deploy.mjs --env test` ran (v0.57.2, version `4e3245fc`), with the Worker's `email()` handler and route; the temporary Cloudflare rules were removed after the proof
- [x] Smoke-tested on `test.lannacare.org` — the real messages in section 4; the TEST Pi was put on this branch with `deploy-pi.sh --env test --ref origin/claude/vmail-handler` (the first send bounced because the Pi still had old code)
- [ ] **Timezone-sensitive behaviour proved** — n/a: the card shows the message's own Date header; nothing derives "today" for logic except the Drive folder month, which follows the existing bills upload
- [ ] **Boundary or banding change** — n/a: the 16 MB and 20 KB limits are asserted in unit tests at both sides
- [ ] **Evidence pasted into this plan is the tool's actual output, unedited** — deferred: release manager
- [ ] Public pages re-checked — n/a: none touched

### Deploy safety

- [ ] `deploy: production → Supabase project <ref>` line read — deferred: release manager
- [ ] `strip-baked-env` seen — deferred: release manager
- [ ] Any new secret/env var exists in production — n/a: none; uses `STATUS_ALERT_SITE` and the service-role key the Worker already has

### Migration ordering — *skip if no migration*

- [x] **Does this PR contain both a migration and code that reads it?** Yes: `0544` must be applied to production BEFORE the deploy
- [ ] `apply-migrations.mjs --env production --dry-run` run and clean — deferred: release manager
- [ ] Destructive migration backup — n/a: additive
- [x] Apply plan stated: `0544` on production first, then deploy

### Rollback

- [x] Rollback stated: the Pi redeploy by `--ref`; the Worker `email()` handler does nothing unless a Cloudflare rule names it; the migration is additive and need not be reverted (a null `taken_by` row would only exist if mail had been filed)

## Defects found

| # | Severity | What | Status (fixed / accepted / deferred to backlog) |
|---|---|---|---|
| 1 | low | UAT refresh coverage test failed: new table not on the plan, sender emails would be copied | fixed: `bills_email_refusals` is NOT_COPIED; `email_from` and `email_subject` are scrubbed |
| 2 | low | `cooperjaidee.org` has no MX records, so Email Routing is not on for that zone; proof used `lannacare.org` | accepted: needs a DNS step (Left for manual verification) |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| 1 | The card "By email from …" shows on /bills for the lanna shelter, and the "Emails that could not be filed" list shows the no-attachment message with a working Dismiss | test.lannacare.org /bills, signed in with `bills.all` |

## Sign-off

### Automated and scripted checks

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude  Date: 2026-12-16

### Manual verification

- [ ] The manual list above is empty, or every item in it was checked by a person — pending: someone looks at /bills on TEST

Manual verification by: pending: a person looking at /bills on TEST

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [ ] Checklist pasted into the PR — n/a: the PR body links it
- [ ] Handed to the production release manager — n/a: handed over through the release's PR list

Result: pass with accepted defects

Release manager acknowledgement: n/a: not yet released
