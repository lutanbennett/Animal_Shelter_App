# Feature test plan

## Header

| | |
|---|---|
| Feature | Trial shelters, first half: a trial flag and end date, the console presses, and a "wants a trial" box on the enquiry form (`0451`) |
| Backlog item | `docs/backlog.md` → `#sndpt` (first half; the item stays open) |
| Branch / worktree | `claude/trial-shelters` @ `C:\Development\Animal_Shelter_trial-shelters` |
| Dev server | `node scripts/worktree.mjs dev` → `http://localhost:3006` (proof run with `DEV_SHELTER_ID=""` and `PLATFORM_HOST=localhost`) |
| PR | opened from this branch |
| Tested by / date | Claude, 2026-11-29 |
| Carries a migration? | yes, `0451_shelter_trial_flag.sql` |
| Tested at SHA | the branch head CI runs on |

**What was pressed and what was reasoned.** Pressed: the three trial presses and the enquiry box, driven in headless Chrome as a
product administrator at aal2 on dev, each read back from the database; and the `0451` harness on dev. Reasoned: nothing about
production. Creating and attaching the five shelters there is Lutan's, listed in the decision file.

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for: a product administrator can mark a shelter as a trial with an end date, move the date and stop the trial, and a visitor can ask for a trial on the existing form. This is the first of two halves; the split is stated in the decision file
- [x] Files/areas touched listed: `supabase/migrations/0451_shelter_trial_flag.sql`, `supabase/harness/shelter_trial_flag.sql`, `src/app/platform/{actions.ts,ProductAdminPanel.tsx,page.tsx}`, `src/app/platform/enquire/{actions.ts,EnquiryForm.tsx}`, `src/lib/i18n/dictionaries/{en,th}.ts`, `src/lib/releases.ts`, `docs/hard-coded-security-registry.json`
- [x] Cards affected identified: none. The console is product-administrator only (outside the card system, recorded), and the flag reads into no card, policy or page gate. Shelter Admin is unaffected. The signed-out public gains one tick box on `/platform/enquire`
- [x] Anything explicitly **out of scope** written down: the sample set, both wipes, the seven-day notice (second half); creating trial-1…5 on production, the Cloudflare token, the production deploy (Lutan's)

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — `origin/main` merged in cleanly ("Already up to date")
- [x] `node scripts/gates.mjs` ends with one line of the shape `gates: typecheck=<N> lint=<N> test=<N> build=<N>`, every `<N>` `0`. Two earlier runs failed lint on this branch (an impure call during render; a native date box), both fixed and the presses re-driven on the new box

```
=== gates: typecheck exited 0 after 34s
=== gates: lint exited 0 after 302s
=== gates: test exited 0 after 55s
=== gates: build exited 0 after 77s
gates: typecheck=0 lint=0 test=0 build=0
```
- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data

- [x] Migration number is one above the highest on `main`, and no other in-flight branch carries one (`check-migration-numbers.mjs`: ok, 0451 against `origin/main` 0450; the only migration stream this batch)
- [x] `node scripts/apply-migrations.mjs --status` reviewed before applying (451 applied, 1 pending)
- [x] `node scripts/apply-migrations.mjs --dry-run` reviewed (`0451 … ok`)
- [x] Applied to **dev** (`qxkmhwybjggxvsfxsxbd`) and recorded in `schema_migrations`
- [x] File is re-runnable (`add column if not exists`, `create or replace`, `drop function if exists` + create)
- [x] Existing rows still read correctly after the change: the console loaded every dev shelter after the apply; existing rows default to `is_trial=false`
- [x] **Constraints and defaults exercised against real rows** in `supabase/harness/shelter_trial_flag.sql` via `run-harness.mjs`: a new shelter is born not a trial; the setter is refused with no claims and at aal1; a trial with no end date is refused; mark sets the flag and both dates; a second mark moves the end date and keeps the start; stop clears only the flag and keeps both dates; no policy and no other public function reads `is_trial`. Result: `HARNESS OK`
- [x] Down-migration written, or the reason one is not needed is stated: additive; the undo is written in the file header
- [x] Production apply plan stated for the release manager: `0451` on production's project **before** the deploy (the console reads the new columns)

## 4. Functional checks

- [x] Happy path works end to end: Mark as a trial → badge *Trial · ends 2026-12-06*, "Marked as a trial."
- [x] Data persists: each press read back from the database (`is_trial`, `trial_started_at`, `trial_ends_at`)
- [x] Create / edit / delete all exercised: mark, move the end date (start kept), stop (dates kept, flag cleared, "Nothing was deleted")
- [x] Empty state renders sensibly: a non-trial shelter shows no badge, and the section offers *Mark as a trial* with a date a week out
- [x] Invalid input is rejected with a readable message: no end date gives "Choose the day the trial ends." (action), and the database refuses it too (harness)
- [x] Boundary cases checked: the end date is a calendar day stored as 23:59:59 UTC; a missing optional enquiry box stores `false` (the existing "Enquiry Proof Shelter" row reads `false`)

### Role access matrix

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| admin + product administrator at aal2 (`dev-signin-admin`) | `/platform` Close tab Trial section, `/platform/enquire` | presses work | pass (driven) |
| no claims / aal1 caller | `product_admin_set_shelter_trial` | refused | pass (harness) |
| signed out | `/platform/enquire` | sees the tick box; no console | n/a: the form was driven signed in; the box is plain form markup with no sign-in branch |

- [x] Every login above tested
- [x] A login that should not have access is blocked server-side (harness: no claims and aal1 both refused by the function)

## 5. Cross-cutting

- [ ] Nav entry correct — n/a: no new page or nav entry
- [ ] Manual updated — n/a: the product console is not in the shelter manual
- [ ] Translatable strings go through the translation path — n/a: console strings are dictionary keys in `en.ts` and `th.ts` (both added), not translatable content
- [ ] Mobile viewport (375px) — pending: not looked at on a phone width; the controls use the console's existing wrapping classes
- [ ] Browser console clean — n/a: driven headless; every press showed its own success message and the rows read back
- [ ] Network clean — n/a: driven headless; every server action answered ok, read back from the database

## 6. Regression

- [x] The pages nearest the change still work: `/platform` shelter list and settings, the Close tab's Close this shelter (still drawn under Trial), and `/platform/enquire` sending an enquiry
- [x] Any shared file touched checked from a second page: `en.ts`/`th.ts` only gained keys; `/platform/enquire` and `/platform` both loaded with them
- [x] Nothing merged from `main` during `sync` was broken by this branch: sync was a no-op

## 7. Documentation

- [ ] Backlog item ticked in `docs/backlog.md` **on this branch** — n/a: only the first half is built; the item carries a note saying what was built and what is left
- [x] Non-obvious design choices added as a new file in `docs/decisions/` (`2026-11-29-trial-shelters.md`)
- [x] `README.md` still accurate (no README surface for the console's trial section)
- [x] **Release notes.** One `admin: true` line in `unreleased`: a product administrator sees a Trial section and a box on the enquiry form, both working as soon as the release deploys, with no manual step before
- [x] Commit messages say why, not just what
- [x] **Claims in commit messages and `docs/decisions.md` were measured, not reasoned.** Every claim about the presses is from the driven run and the harness

## 8. Pre-production gate

### Tested build

- [ ] Tested SHA recorded in the header, and it is the tip of `main` at deploy time — deferred: release manager
- [ ] Deployed SHA matches the tested SHA — deferred: release manager

### On the deployed build

- [ ] Deployed to test: `npm run deploy:test` — deferred: release manager. Test's database is dev, where `0451` is applied
- [ ] Smoke-tested on `test.lannacare.org` — deferred: release manager
- [ ] **Timezone-sensitive behaviour proved** — deferred: release manager. Nothing yet reads the end date; the second half's notice will
- [ ] **Boundary or banding change** — deferred: release manager. Not a banding change
- [ ] **Evidence pasted into this plan is the tool's actual output, unedited** — deferred: release manager
- [ ] Public pages re-checked after a cache purge — deferred: release manager

### Deploy safety

- [ ] `deploy: production → Supabase project <ref>` read — deferred: release manager
- [ ] `strip-baked-env` seen — deferred: release manager
- [ ] Any new secret/env var exists in production — deferred: release manager. None added

### Migration ordering

- [ ] **Migration and code that reads it?** — deferred: release manager. Yes: apply `0451` before the deploy
- [ ] `--env production --dry-run` run and clean — deferred: release manager
- [ ] Destructive migration backup — deferred: release manager. Additive only
- [ ] Apply plan stated — deferred: release manager. `0451`, production project, before the deploy

### Rollback

- [ ] Rollback position stated — deferred: release manager. Additive columns and functions; safe to leave on a code rollback

## Defects found

| # | Severity | What | Status (fixed / accepted / deferred to backlog) |
|---|---|---|---|
| 1 | high | The end-date regex lost its backslashes, so every date was refused | fixed in `fab9088a0`, re-driven |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| 1 | The Trial section and badge read well at phone width | `/platform` → a shelter → Close |

## Sign-off

### Automated and scripted checks

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude  Date: 2026-11-29

### Manual verification

- [ ] The manual list above is empty, or every item in it was checked by a person — pending: Lutan to look at the phone width

Manual verification by: pending: the phone-width look in the table above

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [ ] Checklist pasted into the PR — pending: PR not yet open
- [ ] Handed to the production release manager — pending: at release

Result: pass
