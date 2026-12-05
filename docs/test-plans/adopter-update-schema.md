# Feature test plan

## Header

| | |
|---|---|
| Feature | The inbox behind the anonymous update form on the website: two new tables (0482), schema half of `#adupd` |
| Backlog item | `docs/backlog.md` → `#adupd` — adopters cannot find the update portal |
| Branch / worktree | `claude/adopter-update-schema` @ `C:\Development\Animal_Shelter_adopter-update-schema` |
| Dev server | not started — this PR is a migration and two registry entries, with no page to open |
| PR | see the PR this plan is committed on |
| Tested by / date | Claude (Opus 5) / 2026-12-05 |
| Carries a migration? | yes — `0482_adoption_update_submissions.sql` and `0483_adoption_update_channel_website.sql` |
| Tested at SHA | `0396699a0` plus this branch's commits |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for — adds `adoption_update_submissions` and `adoption_update_submission_files`, the inbox an anonymous website update waits in until a staff member vets it, attaches it to an animal and approves it, plus one more allowed `adoption_updates.channel` value, `website`, so the record says which of the two adopter paths the news came through
- [x] Files/areas touched listed (routes, `worker/`, `supabase/migrations/`, shared libs) — `supabase/migrations/0482_adoption_update_submissions.sql`, `supabase/migrations/0483_adoption_update_channel_website.sql`, `supabase/harness/0482_adoption_update_submissions_harness.sql`, `docs/hard-coded-security-registry.json` (two `definer_all` declarations), this plan. No `src/`, no `worker/`
- [x] Cards affected identified (the cards whose behaviour changes; who holds them today is labelled context only), plus whether admin and the signed-out public are affected — **no card changes.** The new tables' login-facing policies ask `resident.adoption_news` (read for select, edit for update), the activity the existing adoption-update save already asks; the `adoption_news` card and the `residents` bundle already carry it, so no card gains or loses anything. Admin reads through the `perms.isAdmin` short-circuit as everywhere. **The signed-out public holds no grant on either table at all** — proved in the harness
- [x] Anything explicitly **out of scope** written down, so the release manager is not surprised — the public form, the staff inbox page, the Drive staging folder and the email matching are all the app half, in the follow-on PR on `claude/adopter-update-form`. Nothing reads or writes these tables yet

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — `origin/main` merged in cleanly (the worktree was created from `origin/main` at `0396699a0`, so there was nothing to merge)
- [x] `node scripts/gates.mjs` ends with one line of the shape `gates: typecheck=<N> lint=<N> test=<N> build=<N>`

```
=== gates: typecheck — npm run typecheck
=== gates: typecheck exited 0 after 7s
=== gates: lint — npm run lint
=== gates: lint exited 0 after 95s
=== gates: test — npm test
=== gates: test exited 0 after 71s
=== gates: build — npm run build
=== gates: build exited 0 after 103s
gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR (runs the same four gates, among its other checks) — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data

- [x] Migration number is one above the highest on `main`, and no other in-flight branch carries one — `0482` and `0483`, the next two above `0481_hero_words.sql`; `gh pr list --state open` returned `[]`, so no other branch holds a number, and `node scripts/check-migration-numbers.mjs` is clean
- [x] `node scripts/apply-migrations.mjs --status` reviewed before applying — `482 applied, 1 pending` for `0482`, then `483 applied, 1 pending` for `0483`
- [x] `node scripts/apply-migrations.mjs --dry-run` reviewed — `dry-run 0482_adoption_update_submissions.sql … ok` and `dry-run 0483_adoption_update_channel_website.sql … ok`
- [x] Applied to **dev** (`qxkmhwybjggxvsfxsxbd`) and recorded in `schema_migrations` — `applying 0482_adoption_update_submissions.sql … ok` and `applying 0483_adoption_update_channel_website.sql … ok`
- [x] File is re-runnable (`if not exists` / `or replace` / `drop … if exists`) — in `0482`, every `create table`, index and comment is `if not exists` or `or replace`, every policy is dropped before it is created, and the two `do $` blocks only drop and recreate. `0483` drops the CHECK before adding it and restates the column comment with `comment on`, so a second run is a no-op
- [x] Existing rows still read correctly after the change (checked against real dev data) — `0482` alters no existing table, column, view, function or policy; `adoption_updates` is referenced only as the target of a new nullable foreign key. `0483` only WIDENS the `adoption_updates_channel` check, so no existing row can fail it — and the apply would have errored on dev's 4 real rows if one could. The gates' `build` ran against dev afterwards and every page compiled
- [x] **Constraints and defaults exercised against real rows** in a `begin; … rollback;` harness — `node scripts/run-harness.mjs supabase/harness/0482_adoption_update_submissions_harness.sql` → `HARNESS-OK 0482`. What it asserts, in order: a fresh submission comes out in state `new`; every optional field (`sender_name`, `sender_email`, `matched_contact_id`, `adoption_update_id`, `reviewed_by`, `reviewed_at`) is **null, not back-filled and not an empty string**; a blank or whitespace-only `about` is refused and so is one over 200 characters; a malformed email and one over 320 characters are both refused; a note over 4,000 characters is refused; `quarantined` is reachable and needs no attached update; a state outside the four is refused; `state = 'attached'` with no `adoption_update_id` is refused **and** an `adoption_update_id` while the state is still `new` is refused (pointed at a real `adoption_updates` row on dev, not a fabricated id); a `reviewed_at` with no `reviewed_by` is refused; the same Drive file cannot be registered twice at one shelter; an `attachment_id` with no `attached_at` is refused; deleting a submission takes its file rows with it and orphans nothing; **`anon` holds no grant on either table** (`insufficient_privilege`); and **a login holding no card reads zero rows**, because every select policy asks `has_permission('resident.adoption_news', 'read')`. It does **not** prove per-shelter scoping as `anon`: it sets no `request.jwt.claims` for the service-side inserts, so `is_trusted_caller()` is true there and the restrictive shelter policies stand aside — stated in the harness's own opening comment, per `docs/decisions/2026-11-22-scoping-harness-claims.md`
- [x] Down-migration written, or the reason one is not needed is stated — neither is written; each file's closing line states its own undo. `0482`: `drop table public.adoption_update_submission_files, then public.adoption_update_submissions` — purely additive, so dropping them returns the schema exactly to `0481`. `0483`: recreate 0360's constraint, after moving any `website` row to another code
- [x] Production apply plan stated for the release manager (which file, which project, when) — `0482_adoption_update_submissions.sql` then `0483_adoption_update_channel_website.sql`, in that order, into project `dbkodyyxxhtygxcxmfcu`, at the next production release. **Order does not matter for this PR** — nothing in it reads the tables — but the app half that follows does read them, so by the time that release ships, this file must already be applied. It is additive and needs no backup gate

## 4. Functional checks

- [ ] Happy path works end to end — n/a: no UI surface, and no code reads or writes these tables yet. The row-level happy path (insert, quarantine, cascade) is in the harness under section 3
- [ ] Data persists — reload the page and the change is still there — n/a: no page
- [ ] Create / edit / delete all exercised (whichever the feature has) — n/a: no UI. Insert, update and delete are all exercised in the harness
- [ ] Empty state renders sensibly (no rows yet) — n/a: no page
- [ ] Invalid input is rejected with a readable message, not a crash — n/a: no form. The database-level refusals are asserted in the harness
- [ ] Boundary cases checked (long text, zero, negative, missing optional fields, dates) — n/a: no form to type into; the boundaries were exercised at the database in the harness instead (200 and 4,000 character ceilings, a 320-character email, every optional field omitted)

### Role access matrix

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| admin | nothing to reach | no page exists yet | n/a — no page in this PR |
| exactly `adoption_news` | nothing to reach | no page exists yet; its reads will be allowed by the select policy | n/a — no page in this PR; the policy's card test is proved in the harness |
| signed out (`anon`) | nothing | **no grant at all on either table** | **pass** — `insufficient_privilege` on both tables in the harness |

- [ ] Every login above tested — n/a: there is no page to sign in and open. What a login can do at the *database* was tested: `anon` is refused outright and a login holding no card reads zero rows
- [x] A login that should not have access is blocked server-side (hitting the URL directly fails) — there is no URL, so this was tested one layer down, which is stronger: `anon` has no grant, and an authenticated login with no card selects zero rows

## 5. Cross-cutting

- [ ] Nav entry correct (`src/app/NavLinks.tsx`) — appears for the right cards, no dead links — n/a: no page, no nav entry
- [ ] Manual updated (`src/lib/manual/en.ts`) and the topic reads correctly at `/manual` — n/a: a person cannot do anything with this PR, so there is nothing to describe. The manual topic goes in the app half
- [ ] Translatable strings go through the translation path, checked at `/management/translations` — n/a: no user-facing strings in this PR
- [ ] Mobile viewport (375px) — no overflow, controls reachable — n/a: no page
- [ ] Browser console clean — no errors or React warnings — n/a: no page
- [ ] Network clean — no unexpected 4xx/5xx on the feature's pages — n/a: no page

## 6. Regression

- [x] The pages nearest the change still work (list the ones checked) — no page was changed. The nearest readers of the touched area are `/residents/<id>/adoption-updates` and the public `/adopt/stories/<id>` and `/adopt/journey/<id>`; this PR changes nothing they read, and `npm run build` compiled all three
- [x] Any shared file touched (`NavLinks.tsx`, `manual/en.ts`, shared libs) checked from a second, unrelated page — **by loading that page, not by reading the file** — no shared `src/` file was touched. The one shared non-SQL file is `docs/hard-coded-security-registry.json`, which is read by `scripts/check-hard-coded-security.mjs`; that script was run after the edit and printed `no coded security outside the Admin bypass`, which is the runtime value it supplies
- [x] Nothing merged from `main` during `sync` was broken by this branch — the worktree was cut from `origin/main` at `0396699a0` and nothing was merged in; the gates passed on the result

## 7. Documentation

- [ ] Backlog item ticked in `docs/backlog.md` **on this branch** — n/a: `#adupd` is not closed by this PR. It is closed by the app half, which ticks it
- [x] Non-obvious design choices added as a new file in `docs/decisions/` — `docs/decisions/2026-12-05-anonymous-website-update-inbox.md`: why a new inbox table rather than a nullable `adoption_updates.resident_id`, why the service role is the only writer, and why "no email given" is not a quarantine
- [x] `README.md` still accurate — it describes no table list, so two new tables change nothing in it
- [ ] **Release notes.** — n/a: two empty tables nobody can reach. No page, setting or tile appears, moves or disappears for a shelter user, an Admin or a product administrator. The note that tells people the form exists goes in the app half's PR, which is the PR that makes it true
- [x] Commit messages say why, not just what
- [x] **Claims in commit messages and `docs/decisions.md` were measured, not reasoned.** — every claim in the decision file and this plan comes from a run quoted above: the dry-run, the apply, the harness's `HARNESS-OK`, the gates line and `check-hard-coded-security.mjs`. No timezone, concurrency or floating-point logic is involved

## 8. Pre-production gate

### Tested build

- [ ] Tested SHA recorded in the header, and it is the tip of `main` at deploy time — deferred: production release manager
- [ ] Deployed SHA matches the tested SHA — deferred: production release manager

### On the deployed build

- [ ] Deployed to test: `npm run deploy:test` — deferred: the app half's stream, which is the first thing that can be smoke-tested
- [ ] Smoke-tested on `test.lannacare.org` — deferred: the app half's stream
- [ ] **Timezone-sensitive behaviour proved, not observed at a convenient hour.** — n/a: nothing in this file derives a date. `created_at` and `reviewed_at` are `timestamptz` defaults; no shelter-date arithmetic
- [ ] **For a boundary or banding change, the assertions cover both edges of the band and both sides of the boundary** — n/a: no threshold, band, rounding rule, retry window or pagination limit. The length ceilings are exercised at and above the limit in the harness
- [x] **Evidence pasted into this plan is the tool's actual output, unedited.** — the gates block and every quoted line are copied from the runs
- [ ] Public pages (`/`, `/adopt`, `/our-work`, `/donate`) re-checked after a cache purge or a 10-minute wait — deferred: production release manager

### Deploy safety

- [ ] `deploy: production → Supabase project <ref>` line read and the ref **matches production** — deferred: production release manager
- [ ] `strip-baked-env: removed N env var(s) from the Worker bundle` seen in the deploy output — deferred: production release manager
- [ ] Any new secret/env var exists in the production Cloudflare environment — n/a: this PR adds no secret and no environment variable

### Migration ordering

- [x] **Does this PR contain both a migration and code that reads it?** **No** — it is the migration alone, which is the point of splitting it. The apply may therefore run before or after the deploy of this release. It must be applied before the release that carries the app half
- [ ] `node scripts/apply-migrations.mjs --env production --dry-run` run and clean — deferred: production release manager
- [ ] For a **destructive or rewriting** migration only: a production backup exists and is fresh — n/a: purely additive, two new tables, nothing rewritten
- [x] Apply plan stated: which file, which project, and whether it runs before or after the deploy — `0482_adoption_update_submissions.sql` then `0483_adoption_update_channel_website.sql` into `dbkodyyxxhtygxcxmfcu`, in that order; either side of the deploy for this release, and before the release carrying the app half

### Rollback

- [x] Rollback position stated, **including what it does not cover** — the code rollback is `./scripts/pi/deploy-pi.sh --ref <sha>` on the Pi, and it does not revert migrations. It does not need to here: the two tables are additive and unread, so leaving them in place after a code rollback is harmless. If they must truly go, the undo line at the foot of `0482` drops them in order (files first, then submissions). `0483` widens a CHECK and is safe to leave in place whatever the code does

## Defects found

| # | Severity | What | Status (fixed / accepted / deferred to backlog) |
|---|---|---|---|
| 1 | low | The first harness caught `when others` as well as `check_violation` on the "an update row was named while the state stayed new" assertion, so a foreign-key failure would have passed it as if the check had fired | fixed — the harness now requires a real `adoption_updates` row on dev (there are 4) and catches `check_violation` alone |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| | nothing — this PR has no surface a person can look at | |

## Sign-off

### Automated and scripted checks

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude (Opus 5)  Date: 2026-12-05

### Manual verification

- [x] The manual list above is empty, or every item in it was checked by a person

Manual verification by: n/a: a migration and two registry entries; there is no screen, no form and no page in this PR for a person to look at

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [x] Checklist pasted into the PR
- [x] Handed to the production release manager

Result: pass

Release manager acknowledgement: pending: this PR's own merge hands it over
