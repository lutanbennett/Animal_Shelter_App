# Feature test plan

## Header

| | |
|---|---|
| Feature | upload-centre-schema: `document_uploads` table and the specification for the upload centre's app half (phase 1, no model) |
| Backlog item | `docs/backlog.md` → #updct (NOT ticked: the app half closes it) |
| Branch / worktree | `claude/upload-centre-schema` @ `C:\Development\Animal_Shelter_upload-centre-schema` |
| Dev server | n/a: nothing to serve |
| PR | see PR |
| Carries a migration? | yes, 0479 |

## 1. Scope and risk

- [x] Change is described in one sentence: one new table recording an uploaded file, what the person said it was and what it became, plus the decision file the app half is built from
- [x] Files/areas touched listed: `supabase/migrations/0479_document_uploads.sql`, `supabase/migrations/0480_document_uploads_policies_by_card.sql`, the `definer_all` line in `docs/hard-coded-security-registry.json`, `supabase/harness/0479_document_uploads_harness.sql`, `docs/decisions/2026-12-04-upload-centre-schema.md`, this plan. Nothing under `src/`
- [x] Cards affected identified: none added or changed. Rows are readable and writable only through the activity each type's own action asks (named in each 0480 policy); there is no upload-centre card
- [x] Out of scope written down: every route, page, component and action, phase 2 (a model), video and website uploads

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` run before the gates
- [x] `node scripts/gates.mjs` ends with the four exit codes (pasted in the PR body)
- [ ] CI green on the PR — pending: PR not yet open at this commit

## 3. Schema and data

- [x] Migration numbers 0479 and 0480 (0480 added after CI's hard-coded-security and tenancy-migrations checks failed on 0479's first form; 0479 was then trimmed to the table, being unmerged), confirmed by `check-migration-numbers.mjs` against `origin/main` (highest 0478)
- [x] Status reviewed: `--dry-run` reported 1 pending
- [x] Dry-run reviewed: `0479 … ok`
- [x] Applied to dev: `applying 0479_document_uploads.sql … ok`
- [x] Re-runnable: `if not exists` / `or replace` / `drop policy if exists` throughout
- [x] Existing rows still read — n/a in substance: new table, no existing table touched
- [x] Constraints exercised by `supabase/harness/0479_document_uploads_harness.sql` (HARNESS-OK): unknown type, half a record link, unattributed suggestion, confidence above 1, duplicate file, anon read
- [x] Down-migration: stated in the file header (drop the table and the function)
- [ ] Production apply plan — n/a: applied with the release that carries the app half; additive and unread until then

## 4. Functional checks

- [ ] Happy path — n/a: no UI surface, no code reads this table yet
- [ ] Data persists — n/a: no code writes it yet; the harness inserts and rolls back
- [ ] Create / edit / delete — n/a: as above
- [ ] Empty state — n/a: no UI surface
- [ ] Invalid input — n/a: covered by the harness constraints above
- [ ] Boundary cases — n/a: as above

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| none | no UI | n/a | n/a: the per-card policy for a login holding some cards is NOT proved here; the harness sets no claims. The app half must prove each type with `dev-signin.mjs --cards <one card>` |

- [ ] Every login above tested — n/a: no UI surface
- [ ] A request that should not succeed is refused server-side — n/a: only anon was refused (harness); card refusal is left to the app half, said in the decision file

## 5. Cross-cutting

- [ ] Nav entry — n/a: no UI
- [ ] Manual updated — n/a: no UI
- [ ] Translatable strings — n/a: none
- [ ] Mobile viewport — n/a: nothing drawn; the floating control's phone-width check is left to the app half
- [ ] Browser console clean — n/a: no UI
- [ ] Network clean — n/a: no UI

## 6. Regression

- [ ] Pages nearest the change — n/a: no page touched
- [ ] Shared file loaded from a second page — n/a: no shared file touched
- [x] Nothing merged from main during sync was broken: gates pass after the merge (see PR body)

## 7. Documentation

- [ ] Backlog item ticked — n/a: deliberately NOT ticked, the app half closes #updct
- [x] Decision file `docs/decisions/2026-12-04-upload-centre-schema.md`
- [x] `README.md` still accurate
- [ ] **Release notes.** n/a: nothing a shelter worker can see ships in this PR; ticking it would promise a screen that does not exist yet
- [x] Commit messages say why
- [x] Claims were measured: the migration was dry-run and applied to dev; the harness was run

## 8. Pre-production gate

- [ ] Tested SHA recorded — deferred: release manager
- [ ] Deployed SHA matches — deferred: release manager
- [ ] Deployed to test — deferred: release manager
- [ ] Smoke-tested on test — n/a: no UI surface
- [ ] Timezone behaviour — n/a: only `now()` defaults
- [ ] Boundary assertions — n/a: the 0..1 confidence bound is asserted in the harness
- [ ] Evidence is unedited tool output — n/a: harness output quoted as printed
- [ ] Public pages re-checked — n/a: no public page changed
- [ ] Deploy project line read — deferred: release manager
- [ ] strip-baked-env seen — deferred: release manager
- [ ] New secret/env var — n/a: none
- [ ] Migration with code — n/a: nothing reads the table yet
- [ ] Production dry-run — deferred: release manager (`--status --env production` first)
- [ ] Backup — deferred: release manager
- [ ] Apply plan — deferred: release manager
- [ ] Rollback position — n/a: unread table; drop it

## Defects found

| # | Severity | What | Status |
|---|---|---|---|
| | | none | n/a |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| 1 | Lutan agrees the eight listed screens are a simplification, and the floating control rather than a page | the decision file |

## Sign-off

### Automated and scripted checks

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude  Date: 2026-12-04

### Manual verification

- [ ] The manual list above is empty, or every item in it was checked by a person — pending: row 1 above

Manual verification by: pending: row 1 above

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [ ] Checklist pasted into the PR — n/a: the plan is committed with the branch
- [ ] Handed to the production release manager — pending: at release

Result: pass

Release manager acknowledgement: pending: at release
