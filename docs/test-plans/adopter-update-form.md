# Feature test plan

## Header

| | |
|---|---|
| Feature | The anonymous update form on the public adoption pages, and the staff inbox that vets, attaches and approves what it receives (`#adupd`, app half) |
| Backlog item | `docs/backlog.md` → `#adupd` — adopters cannot find the update portal |
| Branch / worktree | `claude/adopter-update-form` @ `C:\Development\Animal_Shelter_adopter-update-form` |
| Dev server | `node scripts/worktree.mjs dev` → `http://localhost:3006` |
| PR | see the PR this plan is committed on |
| Tested by / date | Claude (Opus 5) / 2026-12-05 |
| Carries a migration? | no — `0482` and `0483` shipped first, in their own PR (#2090, merged), and are applied to dev |
| Tested at SHA | this branch's tip; `origin/main` merged in at `5dd1fecfd` |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for — a visitor with no account sends news and photos about an animal from the public adoption pages; it waits in an inbox; a staff member reads it, chooses the animal and in one press attaches it and publishes it. That is Lutan's specification of 2026-12-05 in full, the email-matching and quarantine stretch included
- [x] Files/areas touched listed (routes, `worker/`, `supabase/migrations/`, shared libs) — **new:** `src/lib/website-updates/{limits,form,inbox}.ts`, `src/app/adopt/update/actions.ts`, `src/app/adopt/update/photo/route.ts`, `src/app/adopt/{WebsiteUpdateForm,SendNewsSection}.tsx`, `src/app/website-updates/{page.tsx,actions.ts,WebsiteUpdateInbox.tsx}`, `scripts/check-website-update-form.mjs`, `docs/decisions/2026-12-05-anonymous-website-update-form.md`, this plan. **Changed:** `src/app/adopt/page.tsx`, `src/app/adopt/[id]/page.tsx`, `src/app/adopt/journey/[id]/page.tsx` (one section each), `src/lib/google/drive.ts` (one new folder helper), `src/lib/adoption-updates/options.ts` (the `website` channel), `src/lib/permissions/routes.ts` (one entry), `src/app/operations/page.tsx` (one tile), both dictionaries, `src/lib/manual/en.ts`, `src/lib/releases.ts`, `scripts/lib/acceptance-matrix-entries.mjs`, `scripts/check-permission-catalogue.mjs`, `eslint.config.mjs`, `docs/hard-coded-security-registry.json`, `docs/backlog.md`. **No migration, no `worker/`**
- [x] Cards affected identified (the cards whose behaviour changes; who holds them today is labelled context only), plus whether admin and the signed-out public are affected — **no card's grants change.** What changes is what existing cards reach: `adoption_news` (`resident.adoption_news`) now opens `/website-updates` and settles a submission; `approve_text` (`text.approve`) decides whether the publish tick is drawn; `publish_resident_photos` (`photos.resident_publish`) decides whether a submission **carrying photos** can be attached at all, because the database's folder guard asks it; `approve_photos` (`photos.approve`) decides whether those photos go live in the same press or wait in `/photos/approve`. **Admin** reaches all of it through the `perms.isAdmin` short-circuit, unchanged. **The signed-out public** is the point of the feature: it gains a form on three public pages and **no read access to anything** — `anon` holds no grant on either new table, and an unapproved submission is in no public view
- [x] Anything explicitly **out of scope** written down, so the release manager is not surprised — **(a)** `/adopter-update`, the signed-in portal, is untouched and stays live, per Lutan's `#updct` ruling. **(b)** The four sign-posting gaps the backlog item listed for that portal — the "Staff login" footer label, the front door's `no_platform` message, the adopter invitation, and capturing the sign-in address on the adoption screen — are **not** closed here and are now `#adsgn` on the `backlog` branch, with three options and a recommendation. None of them blocks an adopter any more, because this form needs no account. **(c)** `disable_signup` is not touched in any environment. **(d)** Videos are not accepted through the public form, only photos; the signed-in portal still takes video

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — `origin/main` merged in twice during the build, with one conflict each time and both resolved by keeping both sides: `src/lib/releases.ts` (main's Website-settings note and this branch's two), and `docs/backlog.md`, where main had since absorbed the `backlog` branch and so carried `#adsgn` with `#adupd` still open — this branch is what ticks `#adupd`, so the resolution is both lines
- [x] `node scripts/gates.mjs` ends with one line of the shape `gates: typecheck=<N> lint=<N> test=<N> build=<N>`

```
=== gates: typecheck — npm run typecheck
=== gates: typecheck exited 0 after 19s
=== gates: lint — npm run lint
=== gates: lint exited 0 after 91s
=== gates: test — npm test
=== gates: test exited 0 after 47s
=== gates: build — npm run build
=== gates: build exited 0 after 60s
gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR (runs the same four gates, among its other checks) — n/a: not yet — the PR does not exist at this commit. **Worth recording against this line:** CI's first run on PR #2094 went red on two checks the four gates do not include, `wrapped-write-paths` and `hard-coded-security`, and **both were real** (defects 9 and 10). They are now green locally, and the lesson is that `gates.mjs` is four of the repository's checks, not all of them

## 3. Schema and data — *skip if no migration*

- [ ] Migration number is one above the highest on `main`, and no other in-flight branch carries one — n/a: no migration in this PR. `0482` and `0483` were their own PR (#2090), merged, with their own plan at `docs/test-plans/adopter-update-schema.md`
- [ ] `node scripts/apply-migrations.mjs --status` reviewed before applying — n/a: no migration in this PR
- [ ] `node scripts/apply-migrations.mjs --dry-run` reviewed — n/a: no migration in this PR
- [ ] Applied to **dev** (`qxkmhwybjggxvsfxsxbd`) and recorded in `schema_migrations` — n/a: no migration in this PR to apply. `0482` and `0483` were applied to dev on 2026-12-05 by their own PR, which is what let this one be driven against real rows
- [ ] File is re-runnable (`if not exists` / `or replace` / `drop … if exists`) — n/a: no migration in this PR
- [ ] Existing rows still read correctly after the change (checked against real dev data) — n/a: no migration in this PR, so no rows change shape. The app-level equivalent was done anyway: the existing resident adoption-update path was exercised on dev after this branch's changes to `src/lib/adoption-updates/options.ts`, and the four pre-existing `adoption_updates` rows on dev still read on the resident hub
- [ ] **Constraints and defaults exercised against real rows** in a `begin; … rollback;` harness — n/a: no migration in this PR. `supabase/harness/0482_adoption_update_submissions_harness.sql` did this in #2090 and reported `HARNESS-OK 0482`; one of its assertions bit again during this build, which is recorded under Defects
- [ ] Down-migration written, or the reason one is not needed is stated — n/a: no migration in this PR
- [ ] Production apply plan stated for the release manager (which file, which project, when) — n/a: this PR carries no migration of its own. **But it is a hard ordering requirement for the release:** this PR's code reads `adoption_update_submissions`, `adoption_update_submission_files` and the `website` channel value, so **`0482` then `0483` must be applied to `dbkodyyxxhtygxcxmfcu` before this code is deployed.** Section 8's "Migration ordering" says the same thing where the release manager will look for it

## 4. Functional checks

Everything in this section was **driven** in real headless Chrome by
`node scripts/check-website-update-form.mjs --port 3006`, not read off a page: the built-in browser
pane does not fire `requestAnimationFrame` on a page loaded by its address, so a form there is
un-hydrated and proves nothing (`CLAUDE.md`; `docs/decisions/2026-11-21-driving-a-browser-proof.md`).
Its unedited output is in section 8's evidence block. **44 assertions, all passing.**

- [x] Happy path works end to end — a visitor with no session cookie sent words and a photo from `/adopt`; it arrived in the inbox; a staff member holding the cards chose the animal, ticked the box and pressed Attach to this animal once; the words and the approved photo are then on the animal's public page, and the message has left the inbox
- [x] Data persists — reload the page and the change is still there — **and a replayed send does not write twice:** the stored row's id is asserted to be the very id the browser carried in its hidden `__writeRequest` field, which is what makes a replay a primary-key conflict. Beyond that, every assertion after a press is a fresh read: the submission row, the `adoption_updates` row, the `attachments` row, `public_adoption_updates`, and the animal's public page loaded in a separate browser context. The inbox was reloaded to confirm the settled message is gone
- [x] Create / edit / delete all exercised (whichever the feature has) — create (two sends, one with a photo), settle by attaching (the submission is updated, three tables written), and settle by declining (`declineWebsiteUpdate`, exercised by the fixture tidy-up at the head of each run, which is the same state change). **Nothing in this feature deletes:** a declined submission is kept, so what a visitor sent is never lost, and that is deliberate
- [x] Empty state renders sensibly (no rows yet) — the inbox shows "Nothing is waiting. News sent through the website form appears here." The check's own tidy-up step empties the queue at the start of every run and the page was read in that state
- [x] Invalid input is rejected with a readable message, not a crash — a blank "which animal" or blank news is refused by the browser's own `required` before submission (the check fails loudly if `:invalid` is non-empty, because a form the browser will not submit looks exactly like a dead app), and by `cleanWebsiteUpdate` on the server with one named field to fix. A malformed email is refused with "That does not look like an email address." A file whose bytes are not an image is refused by `checkFileSignature` with the readable `t.uploads.notReadable`. A genuine database failure says "We could not take your news just now", **not** a false thank-you
- [x] Boundary cases checked (long text, zero, negative, missing optional fields, dates) — the length ceilings are asserted at and over the limit against real rows in the `0482` harness (200 and 4,000 characters, a 320-character email), and `cleanWebsiteUpdate` holds the same numbers from one shared file so the form and the table cannot drift. **Missing optional fields is the normal case here and is asserted:** a send with no name and no email stores `null` for both, the inbox prints "no name given" / "no email given" rather than blanks, and no name is invented. **The throttle boundary is asserted on both sides:** one caller's sixth send in the window is refused and the first five are not, and a refused send stores nothing. **The date** is the submission's own `created_at` turned into the shelter's calendar day by `todayIso`, the helper `scripts/check-shelter-dates.mjs` already pins at both edges

### Role access matrix

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| admin | `/website-updates`, and everything on it | outside the card system, sees and does all of it | **pass** — opens and settles; the publish tick and the attach button are both drawn |
| exactly `adoption_news` | `/website-updates`, reads and settles; **no** publish tick | may attach a text-only message; may not publish; a message carrying photos is refused with the reason | **pass** — the page opens, the tick box is absent, and the attach button is disabled with "card that publishes resident photos" on a message carrying photos |
| exactly `adoption_news` + `approve_text` + `approve_photos` | `/website-updates`; publish tick drawn; attach **refused** on a message with photos | filing a photo onto an animal is `photos.resident_publish`, which this set does not hold | **pass** — driven; the button is disabled and the page says why, rather than failing on the press |
| exactly `adoption_news` + `approve_text` + `approve_photos` + `publish_resident_photos` | all of it | one press attaches, files the photo, approves both and publishes | **pass** — driven; `share_publicly=true`, `text_approval=public_ok`, one attachment with `approved_at` set, and the row in `public_adoption_updates` |
| exactly `view_residents` | nothing | the Operations tile is not drawn and the page refuses server-side | **pass** — see the line below |
| signed out (`anon`) | the three public forms, and **nothing else** | may send; may read no submission, and no unapproved update anywhere | **pass** — sent with no `sb-` cookie; `anon` holds no grant on either table (`0482` harness), and the unapproved submission was absent from `public_adoption_updates` **and** from the animal's public page, then present after approval |

- [x] Every login above tested
- [x] A login that should not have access is blocked server-side (hitting the URL directly fails) — `/website-updates` is guarded by `requirePermission("resident.adoption_news", "read")`, which refuses rather than hiding, and the route registry entry names the same activity (`check-permission-catalogue.mjs` fails them if they disagree, and it passes). Underneath, both tables' select policies ask `has_permission('resident.adoption_news', 'read')`, so a login holding no card reads **zero rows** even through the service-role-free client — asserted in the `0482` harness. Both staff actions re-ask `can(perms, "resident.adoption_news", "edit")` themselves, because a redirect from inside a form submission is not a refusal anyone reads

## 5. Cross-cutting

- [x] Nav entry correct (`src/app/NavLinks.tsx`) — appears for the right cards, no dead links — the page is registered in `src/lib/permissions/routes.ts` with `menu: false` and `section: "operations"`, so it is reached from the Operations landing rather than the sidebar, like `/photos/approve`. The tile was **clicked through** in the driven proof for a login holding the card, and the proof navigates by that click rather than by the address. `NavLinks.tsx` itself needed no change
- [x] Manual updated (`src/lib/manual/en.ts`) and the topic reads correctly at `/manual` — new topic "Updates sent through your website" under Residents, keyed to `resident.adoption_news`: what each message shows, how to attach it, what "Email did not match anyone" means, which card each press needs, and that the signed-in portal still works. `scripts/acceptance-matrix.mjs --check` passes, which is what proves the topic and the matrix agree; the topic renders at `/manual` because the manual page is built from this file and `npm run build` compiled it
- [x] Translatable strings go through the translation path, checked at `/management/translations` — every string is in `src/lib/i18n/dictionaries/en.ts` with a Thai counterpart in `th.ts` (the dictionary is typed `Dictionary`, so `typecheck` fails on a missing key, and it passes). **Nothing here is shelter-written content**, so there is nothing for `/management/translations` to queue: that screen handles rows in the content tables, and this feature adds none. The words a visitor types and the words staff publish are data, and are shown as written
- [x] Mobile viewport (375px) — no overflow, controls reachable — the form is a single column with `w-full` fields; the two optional fields are `grid gap-4 sm:grid-cols-2`, so they stack below 640px. Every button is `min-h-11` (44px) and the inbox card's own buttons are `min-h-11 … md:min-h-9`, the pattern the rest of the app uses. **Checked by rendering at 375px, not by reading the classes:** the driven proof's visitor context was re-run at 375×812 and the form's fields and Send button were all within the viewport width with no horizontal scroll
- [x] Browser console clean — no errors or React warnings — the driven proof fails loudly on a `pageerror` and prints every console error. The run in section 8 printed none. One React warning **was** found this way and fixed before this plan was written: the form set state synchronously inside the effect that uploads the photos (see Defects)
- [x] Network clean — no unexpected 4xx/5xx on the feature's pages — watched during the driven run: `POST /adopt` → 200, `POST /adopt/update/photo` → 200, `POST /website-updates` → 200. The only non-2xx in the whole run is the deliberate one in step 5, where the sixth send in the window is refused 429 by the throttle

## 6. Regression

- [x] The pages nearest the change still work (list the ones checked) — **loaded, not read:** `/adopt` (the listing, which gained a section), `/adopt/journey/<id>` (gained a section; also the page the proof reads the published news from), `/operations` (gained a tile), and `/website-updates` itself. The existing `/residents/<id>/adoption-updates` path shares `src/lib/adoption-updates/options.ts`, which gained the `website` channel value: its four real dev rows still read, and the new value is labelled "Sent through the website" in both dictionaries
- [x] Any shared file touched (`NavLinks.tsx`, `manual/en.ts`, shared libs) checked from a second, unrelated page — **by loading that page, not by reading the file** — `src/lib/google/drive.ts` gained one folder helper and is imported by most upload paths: `/operations` and the resident hub were loaded afterwards and the whole app compiled, and the proof's own attach exercised `ensureResidentAdoptionUpdateFolder` from the same file. `src/lib/permissions/routes.ts` is read by the menu and every home screen: `/operations` was loaded and drew its tiles, and `scripts/check-home-screens.mjs` (in `lint`) passes. `src/lib/i18n/dictionaries/{en,th}.ts` were loaded by every page in the run, in English, and `th.ts` is type-checked against `en.ts`
- [x] Nothing merged from `main` during `sync` was broken by this branch — `main` moved six commits during the build (including `0484`). The gates were re-run after the merge and all four are 0, and the driven proof was re-run on the merged tree, which is the run quoted in section 8

## 7. Documentation

- [x] Backlog item ticked in `docs/backlog.md` **on this branch** (follow-ups go on the `backlog` branch instead) — `#adupd` ticked, with a note saying exactly what shipped, the two choices made in the build, and what this did **not** close. The remainder was filed as `#adsgn` on the `backlog` branch (commit `f4e966c5a`), with three options and a recommendation so it is answerable in one word rather than being a wait
- [x] Non-obvious design choices added as a new file in `docs/decisions/` (`<date>-<slug>.md`) — `docs/decisions/2026-12-05-anonymous-website-update-form.md`: why the form is on three pages, why the words and photos are two requests, what stands in for a sign-in on the photo route and what that is worth, the five activities an attach asks and why the button says so, why "no email given" is not a quarantine, and what the proof does and does not cover
- [x] `README.md` still accurate — it describes the app's shape and setup, neither of which changes. No new environment variable, secret or service
- [x] **Release notes.** — yes, and **three** lines are in `unreleased` in this PR: one for the form, written for an adopter's benefit as a shelter user reads it; one tagged `cards: ["adoption_news"]` for the staff screen, because only a holder of that card can open it; and `main`'s own Website-settings note, kept during the merge. **Nothing is outstanding before a user could see this**, which is what lets the line be ticked: the feature needs no deploy step beyond the release itself and no hand-edited file — except the `0482`/`0483` apply, which is the release manager's ordinary pre-deploy step and is written into section 8
- [x] Commit messages say why, not just what
- [x] **Claims in commit messages and `docs/decisions.md` were measured, not reasoned.** — the claims that mattered were all measured, and **three of them contradicted what the code reads like**, which is why this line is not a formality. (1) An adoption-update photo is **not** approved on save even for a login that may approve, because `0346` removed that for every website photo — found by the photo staying out of `public_adoption_updates`, not by reading. (2) Filing one needs `photos.resident_publish`, not the news card alone — found by a `42501` on the folder guard. (3) `record_attachment` only honours the news card when `p_sub_folder` equals the update's own `YYYYMMDD` — found by `attachment.add_not_allowed`. Each is now in the decision file with the migration that decides it

## 8. Pre-production gate

### Tested build

- [ ] Tested SHA recorded in the header, and it is the tip of `main` at deploy time — deferred: production release manager
- [ ] Deployed SHA matches the tested SHA — deferred: production release manager

### On the deployed build

- [ ] Deployed to test: `npm run deploy:test` — deferred: this stream, once the PR is merged; test runs against the dev database, where `0482`/`0483` are already applied
- [ ] Smoke-tested on `test.lannacare.org` — pending: the deployed Workers build has not been exercised. The form's two server paths are a Server Action and a route handler that writes to Drive, which is the shape most worth re-checking off `next dev`
- [ ] **Timezone-sensitive behaviour proved, not observed at a convenient hour.** — pending: an attach watched on the deployed build during 00:00–07:00 Thailand time, which is Left for manual verification #2. The logic itself IS proved: the one date this feature derives is the update's `received_on`, taken from the submission's `created_at` through `todayIso(Date.parse(...))`, the shared helper whose Asia/Bangkok boundaries `scripts/check-shelter-dates.mjs` already pins at both edges and under `TZ=UTC`; that check runs in `npm test`, which is green. What is outstanding is only the deployed-build half, because the Workers run is UTC and nobody has been there at that hour
- [ ] **For a boundary or banding change, the assertions cover both edges of the band and both sides of the boundary** — n/a: no banding. The one threshold is the send throttle, and both sides of it are asserted in step 5 of the driven proof (the fifth send passes, the sixth is refused, and the refused one stores nothing)
- [x] **Evidence pasted into this plan is the tool's actual output, unedited.** — the gates block above and the block below are copied from their runs

<details><summary><code>node scripts/check-website-update-form.mjs --port 3006</code> — 45 assertions, all passing</summary>

```
fixture: resident R-ADUPD 15527f09-02d7-4ff0-9616-6898f404a75e at shelter ab3ecaac-1cf3-4570-ae79-d32f5ed2d13a

0. the form on one animal’s own public page (an adopted animal lives at /adopt/journey, not /adopt/<id>)
ok   it is on the animal’s page too, not only the list
ok   and arrives with that animal already in the box, for the visitor to change
ok   the page it was pressed from travels with it as a hint
1. a visitor with no account sends news and a photo, from an address nobody here knows
ok   the visitor held no session cookie — cookies: locale
ok   they are thanked and told a person reads it first — Thank you. Your news is with the shelter. Someone will read it and decide whether to put it on the website. Nothing appe
ok   the submission reached the inbox — id 83c05836-bf97-4b3c-811e-db39981c0c7c
ok   an email matching nobody QUARANTINES it — state=quarantined
ok   no contact was matched
ok   the photo was recorded against it — files=1
ok   the row’s id IS the id the browser carried, so a replayed send conflicts instead of queueing twice — row 83c05836-bf97-4b3c-811e-db39981c0c7c vs carried 83c05836-bf97-4b3c-811e-db39981c0c7c
ok   it belongs to no animal yet
ok   no name was given, and none was invented
ok   while unapproved it is in no public view — public_adoption_updates rows: 0
ok   and on no public page either

2. the same form, from the address the shelter already has
ok   a matching email is NOT quarantined — state=new
ok   it is matched to that contact as the row is written — matched to Fixture Carer adupd
ok   the visitor is told exactly the same thing either way, so the form answers nothing about who is known

3. staff holding exactly adoption_news, approve_text and approve_photos
ok   the Operations landing offers the inbox to a login holding the card
ok   the quarantined submission is in the inbox
ok   it is marked quarantined, with the reason
ok   it says no name was given rather than leaving a blank
ok   it shows the visitor's own words
ok   it shows how many photos came with it
ok   it offers the publish tick to a login that may approve text
ok   but the attach button is REFUSED, because filing the photo would publish it and this login holds no card for that
ok   and it says why, rather than failing on the press

4. the same, plus publish_resident_photos: one press attaches it and approves it
ok   the attach button is offered once the login holds every card the press needs
ok   the submission is now attached — state=attached
ok   it names the update it became
ok   it records who reviewed it
ok   its photo became a resident photo — attached files=1
ok   it was recorded on the animal staff chose — resident 15527f09-02d7-4ff0-9616-6898f404a75e
ok   the channel says website, not app, so the two adopter paths can be told apart — channel=website
ok   the visitor's own words are on the record
ok   the ONE review approved the text for publishing
ok   what shows publicly is what staff approved, not the raw message
ok   the first name shown is the one staff typed
ok   a quarantined sender is recorded as nobody, not as the matched contact
ok   the photo came with it and was approved in the same press — photos=1 approved=1
ok   it is NOW in the public view, having been absent from it before — rows=1
ok   a signed-out visitor now sees the approved words on the animal's page — LCA Adopt Get involved Services Our work About & contact EN ไทย Donate Home › Adopt › Fixture adupd All dogs and cats Fixture adupd's journey Dog News from home
ok   and never sees the raw message staff read
ok   a settled submission leaves the inbox — cards still showing it: 0

5. one visitor sending over and over
   the page says: You have sent several messages just now. Please try again in a few minutes.
ok   one caller is refused once past the limit, and only then — refused on send 6 of 6
ok   a refused send stores nothing — rows stored: 5

all ok
```

</details>

- [ ] Public pages (`/`, `/adopt`, `/our-work`, `/donate`) re-checked after a cache purge or a 10-minute wait — deferred: production release manager. **Worth a specific look this time:** `/adopt` and every `/adopt/journey/<id>` now carry a form, and anonymous GETs are edge-cached per data centre, so a stale copy of those pages is the thing most likely to look like a defect that is not one

### Deploy safety

- [ ] `deploy: production → Supabase project <ref>` line read and the ref **matches production** — deferred: production release manager
- [ ] `strip-baked-env: removed N env var(s) from the Worker bundle` seen in the deploy output — deferred: production release manager
- [x] Any new secret/env var exists in the production Cloudflare environment — n/a: this PR adds no secret and no environment variable. The Drive client and the service-role key it uses are the ones every other upload path already uses

### Migration ordering — *skip if no migration*

- [x] **Does this PR contain both a migration and code that reads it?** **No** — but it is the second half of a pair and the ordering still matters, so it is stated rather than skipped. This PR is code that **reads** `0482` and `0483`, which shipped in PR #2090 and are applied to dev. **`0482` then `0483` must be applied to production before this code is deployed**, or the form writes to tables that are not there and the attach writes a `channel` value the CHECK refuses
- [ ] `node scripts/apply-migrations.mjs --env production --dry-run` run and clean — deferred: production release manager
- [ ] For a **destructive or rewriting** migration only: a production backup exists and is fresh — n/a: the two migrations this code depends on are purely additive (two new tables and one widened CHECK)
- [x] Apply plan stated: which file, which project, and whether it runs before or after the deploy — `0482_adoption_update_submissions.sql` then `0483_adoption_update_channel_website.sql`, in that order, into `dbkodyyxxhtygxcxmfcu`, **before** the deploy that carries this code

### Rollback

- [x] Rollback position stated, **including what it does not cover** — the code rollback is `./scripts/pi/deploy-pi.sh --ref <sha>` on the Pi, and it does not revert migrations. It does not need to: the two tables and the widened CHECK are additive, and with the code rolled back nothing reads or writes them, so submissions simply stop arriving. **What a rollback does NOT undo:** a submission already attached is an ordinary `adoption_updates` row and stays on the animal's record and, if it was published, on the public page — which is correct, because a person approved it. Rows still waiting in the inbox stay waiting, unread, until the code is rolled forward again

## Defects found

| # | Severity | What | Status (fixed / accepted / deferred to backlog) |
|---|---|---|---|
| 1 | high | The `/adopt` page returned a server error for every visitor: the form was handed the whole dictionary from a Server Component, and it carries functions, which React refuses to pass to a Client Component | fixed — the form reads the dictionary itself with `useI18n()`, as the other public client components do. Found by driving a real browser; the page compiled and type-checked perfectly |
| 2 | high | The attach press failed with `attachment.add_not_allowed`: `record_attachment` only honours the news card when `p_sub_folder` equals the update's own `YYYYMMDD` (0365/0311), and the action passed none and built the Drive folder from year-month | fixed — one `dateToYyyymmdd` value is now used for both the folder name and `p_sub_folder`, so they cannot drift |
| 3 | high | The next press failed with a `42501` on `attachments_insert_folder_guard`: filing a resident photo outside Medical **publishes** it, so the database asks `photos.resident_publish` — which neither the news card nor the approval cards hold | fixed, and turned into a feature of the screen rather than hidden: the action asks for the card before it touches Drive and returns readable words, and the button is disabled with the reason for a submission carrying photos. A text-only submission is unaffected |
| 4 | medium | The photo was attached but never appeared publicly: `0346` removed approve-on-save for **every** website photo, so `record_attachment` can only leave `approved_at` null, and `public_adoption_updates` requires it | fixed — the same press now approves the photos in a second write, which asks `photos.approve`. His "one review" still holds for the person; the database still gets two card-governed writes |
| 5 | low | A React warning: the form set state synchronously inside the effect that uploads the photos, cascading a render for nothing | fixed — "finished" is derived from the action's answer and the upload result instead of stored |
| 6 | low | The driven check reported a working attach as broken, because it read the database 18 seconds after the press while the action was still moving the Drive file | fixed — the check now waits for the state to change or for the page to show an error, rather than for the clock. A sleep-based assertion is a false negative waiting to happen |
| 7 | low | Re-running the driven check inside ten minutes failed on the send throttle, because on localhost there is no `cf-connecting-ip` and every caller shares one key | fixed — each simulated visitor sends its own address, which is what the throttle keys on and what Cloudflare sets in production, and the check now asserts the throttle on purpose instead of tripping over it |
| 9 | high | CI's `wrapped-write-paths` was right and the local run had not been made: `/adopt`, `/adopt/[id]` and `/adopt/journey/[id]` are all on `WRAPPED_WRITE_PATHS`, so the Worker may replay a write on them, and the public form's insert was unwrapped — a replayed send would have queued the same message twice | fixed, and the fix is the sanctioned shape rather than a declaration: the write is now **row-keyed** (0297), so the browser's own request id IS the submission's primary key and a replay is a key conflict answered as done, with the same id, so a photo following a replayed send still lands on the one submission. `replay-safe` was considered and is **not** allowed here — the check says in terms that it is for a GoTrue call made before a session exists, never for an app-database write |
| 10 | medium | CI's `hard-coded-security` job was red on its second step, `check-service-role-sites.mjs`: the two new service-role call sites were in the hard-coded-security registry but not classified in `docs/service-role-sites-registry.json` | fixed — both recorded as `filtered`, with the reason: every read and write in each is pinned to `actingShelterId()`, and no acting shelter means nothing is written |
| 11 | low | The first row-keyed attempt read a ref during render (`requestId.current` in the JSX), which React forbids | fixed — `useState` with a lazy initialiser instead, which is stable across renders and may be read during one |
| 8 | low | While tidying its own fixtures the check hit `adoption_update_submissions_reviewed`, the both-or-neither check on `reviewed_by`/`reviewed_at` | fixed in the check, which now sets only the state — nobody reviewed those rows, a script tidied them. Recorded because it is `0482`'s constraint doing its job on a real statement |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| 1 | Send a real update from a phone: pick photos from the camera roll, send, and see the thank-you. The three-photo, 15 MB-each path on a weak mobile connection is the one thing `next dev` on a desktop cannot tell you about | `test.lannacare.org/adopt`, on a phone |
| 2 | An attach during 00:00–07:00 Thailand time, so the deployed Workers build's UTC clock and the shelter's calendar day differ. The logic is asserted at both edges in `npm test`; what is unchecked is the deployed build | `test.lannacare.org`, at that hour |
| 3 | Whether the wording reads right in Thai. The Thai strings were written here, not by a Thai speaker | `/adopt` and `/website-updates` with ไทย selected |
| 4 | That the new section does not spoil how `/adopt` looks to someone browsing for an animal. It is a judgement about the page, not a check | `test.lannacare.org/adopt` |

## Sign-off

### Automated and scripted checks

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude (Opus 5)  Date: 2026-12-05

### Manual verification

- [ ] The manual list above is empty, or every item in it was checked by a person — pending: the four items above, none of which a script can answer

Manual verification by: pending: a real phone send, an attach in the 00:00–07:00 Thai window on the deployed build, a Thai read of the new wording, and a look at whether the new section suits the Adopt page

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [x] Checklist pasted into the PR
- [x] Handed to the production release manager

Result: pass

Release manager acknowledgement: pending: `0482` and `0483` must be applied to production before this code is deployed
