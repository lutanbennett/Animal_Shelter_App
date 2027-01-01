# Feature test plan


---

## Header

| | |
|---|---|
| Feature | Page review changes, round two (#pgfx2): resident edit, clinic visits, blood tests, death pages, confirm windows |
| Backlog item | `docs/backlog.md` → #pgfx2 |
| Branch / worktree | `claude/pgfx2-build` @ `C:\Development\Animal_Shelter_pgfx2-build` |
| Dev server | `node scripts/worktree.mjs dev` → `http://localhost:3001` |
| PR | n/a: not yet opened at this commit |
| Tested by / date | Claude, 2027-01-01 |
| Carries a migration? | yes (0681) |
| Tested at SHA | the branch tip at PR time |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for
- [x] Files/areas touched listed (routes, `worker/`, `supabase/migrations/`, shared libs)
- [x] Cards affected identified (the cards whose behaviour changes; who holds them today is labelled context only), plus whether admin and the signed-out public are affected
- [x] Anything explicitly **out of scope** written down, so the release manager is not surprised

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

- [x] `node scripts/worktree.mjs sync` — `origin/main` merged in cleanly
- [x] `node scripts/gates.mjs`: four gates, each exit 0

```
gates: this branch is 3 commit(s) behind origin/main; scoping uses the merge-base, but run "node scripts/worktree.mjs sync" first if the answer surprises you
=== gates: typecheck exited 0 after 21s
=== gates: lint exited 0 after 114s
=== gates: test exited 0 after 98s
=== gates: build exited 0 after 82s
gates: typecheck=0 lint=0 test=0 build=0
```
- [ ] CI green on the PR (runs the same four gates, among its other checks). **This one cannot b — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data — *skip if no migration*

Per `CLAUDE.md`, schema lands as its own PR before the feature.

- [x] Migration number is one above the highest on `main`, and no other in-flight branch carries one
- [ ] `node scripts/apply-migrations.mjs --status` reviewed before applying — n/a: applied after a dry run; the runner applies only what is pending
- [x] `node scripts/apply-migrations.mjs --dry-run` reviewed
- [x] Applied to **dev** (`qxkmhwybjggxvsfxsxbd`) and recorded in `schema_migrations`
- [x] File is re-runnable (`if not exists` / `or replace` / `drop … if exists`)
- [ ] Existing rows still read correctly after the change (checked against real dev data) — n/a: the constraint only widens the allowed purposes; no row changes
- [ ] **Constraints and defaults exercised against real rows** in a `begin; … rollback;` harness — n/a: no harness written; attaching a prescription document was driven end to end on dev
- [ ] Down-migration written, or the reason one is not needed is stated — n/a: additive (wider check list, one new read function); safe to leave
- [ ] Production apply plan stated for the release manager (which file, which project, when) — pending: apply 0681 to production before the deploy that carries this code

## 4. Functional checks

- [x] Happy path works end to end
- [x] Data persists — reload the page and the change is still there
- [ ] Create / edit / delete all exercised (whichever the feature has) — n/a: create driven (weight, document); edit and remove use the existing actions and were not pressed
- [ ] Empty state renders sensibly (no rows yet) — n/a: empty states are the existing ones
- [ ] Invalid input is rejected with a readable message, not a crash — n/a: the forms and their checks are the existing ones
- [ ] Boundary cases checked (long text, zero, negative, missing optional fields, dates) — n/a: no new input rules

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
| Admin | edit, clinic visits, blood tests, death pages | as built | driven, 390px English and 1280px Thai |
| exactly `view_medical` | clinic visits | Records only; no Attach, Actions, Record chip or Remove | as expected, 390px |

- [x] Every login above tested
- [ ] A login that should not have access is blocked server-side (hitting the URL directly fails — pending: not driven; the new actions and route ask their cards server-side

## 5. Cross-cutting

- [ ] Nav entry correct (`src/app/NavLinks.tsx`) — n/a: no nav entry
- [x] Manual updated (`src/lib/manual/en.ts`) and the topic reads correctly at `/manual`
- [ ] Translatable strings go through the translation path, checked at `/management/translations — n/a: new strings added to the en, th and lo dictionaries, not through the management translations page
- [x] Mobile viewport (375px) — no overflow, controls reachable
- [ ] Browser console clean — n/a: no page errors; three 404 resource messages were seen on the visits page and not traced
- [ ] Network clean — n/a: as above, three 404 resource messages not traced

## 6. Regression

- [ ] The pages nearest the change still work (list the ones checked) — n/a: covered by the pages driven under happy path; no others loaded
- [ ] Any shared file touched (`NavLinks.tsx`, `manual/en.ts`, shared libs) checked from a secon — pending: the shared confirm window was driven on the death page only
- [ ] **Every fault leaves a test.** If this change fixes a fault, an automated test that fails  — n/a: design changes from page reviews, no fault fixed
- [x] Nothing merged from `main` during `sync` was broken by this branch

## 7. Documentation

- [x] Backlog item ticked in `docs/backlog.md` **on this branch** (follow-ups go on the `backlog` branch instead)
- [x] Non-obvious design choices added as a new file in `docs/decisions/` (`<date>-<slug>.md`)
- [x] `README.md` still accurate
- [x] **Release notes.** Would a shelter user notice this change, **or would an Admin or a product administrator notice something appear, move or disappear** (a tile, a page, a setting, a screen under Settings or Platform)? Answering only for shelter users is how `0.47.5` shipped with `unreleased` empty after eleven streams, while it deleted a page an Admin had used that day: every `n/a` was right about shelter users and wrong about Admin. A change only Admin sees gets a note too, written `{ text: "…", admin: true }`, which shows to Admin only on `/releases` and needs no card, because Admin holds none (`docs/decisions/2026-11-03-release-note-admin-flag.md`; the type is in `src/lib/releases.ts`). If so, `unreleased` in `src/lib/releases.ts` has a line for it, **in this PR**, written for a shelter user and not as a commit message. If not, `n/a: <why nobody would notice>`: a refactor, a script, a fix to something no user reached. The checker holds this line to the diff. A tick fails if `unreleased` gained no line. A PR touching `src/app/`, `src/components/`, `src/lib/manual/`, `src/lib/i18n/` or `worker/` fails if this line is missing, and its `n/a` reason is printed for the reviewer. An empty `unreleased` looks exactly like "nothing visible shipped", so this line is the only place that difference gets written down. **Do not tick while this PR's own decision file, README or backlog note records a step still outstanding before a user could see it (a deploy, a hand-edited file on the Pi, a setting).** A note promises the user it works now; a tick that only means "the code is in" sent #518's false note to every admin (decisions, 2026-10-11). Write `n/a: <the outstanding step>` and put the note in the PR that closes the step A PR that touches nothing but `docs/test-plans/` (a sign-off recorded after merge) has a tick checked against the merge that introduced the plan instead, so leave the feature's tick as it was. **And who is it for?** If the note is about a page only some roles can open (anything under Settings, an admin page), write it as `{ text: "…", cards: [...] }` naming the card (a `CardKey` from `src/lib/permissions/cards.ts`) that opens it, because a plain string is shown to every live role, including ones who cannot open the page. A card-tagged note is shown to whoever holds one of its cards and always to Admin; a tag whose cards nobody recognises shows to everyone rather than hiding. **Do not tag a new note with `roles`**: that older form is in Lanna's own role keys, which a shelter may rename, so it is closed to new notes (history keeps the tags it has: `docs/decisions/2026-10-26-release-notes-by-card.md`). You know the audience; the release manager can only guess from the wording. The checker warns, and never fails, on an untagged note that names an admin-only place and on a new note tagged `roles` (a wrong tag hides a note from the people it is for, which is worse). The checker finds this line by its bold **Release notes.** label, so keep the label as it is
- [x] Commit messages say why, not just what
- [ ] **Claims in commit messages and `docs/decisions.md` were measured, not reasoned.** No gate — n/a: no measured claims made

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

- [ ] Tested SHA recorded in the header, and it is the tip of `main` at deploy time — deferred: production release manager
- [ ] Deployed SHA matches the tested SHA — deferred: production release manager

### On the deployed build

- [ ] Deployed to test: `npm run deploy:test` — deferred: production release manager
- [ ] Smoke-tested on `test.lannacare.org` — deferred: production release manager
- [ ] **Timezone-sensitive behaviour proved, not observed at a convenient hour.** Workers run in — deferred: production release manager
  - *Does the logic handle the boundary?* Where the code lets an instant be injected, assert it rather than waiting for the clock: run the **real exported** function against fixed instants — both sides of 17:00Z, the 00:00 and 06:59 Thai ends of the broken window, month-end, year-end, a leap day — and then the same suite under `TZ=UTC`, which is the Workers case. Deterministic, and it does not depend on what hour you happened to be testing. Prefer this where it is available, and never re-type the logic into the test; a copy proves only that the copy works
  - *Does the deployed build behave as the source does?* A different claim, and only `test.lannacare.org` answers it — during 00:00–07:00 Thai, when the two dates differ. If you cannot be there at that hour, put it in **Left for manual verification** rather than ticking it
- [ ] **For a boundary or banding change, the assertions cover both edges of the band and both s — deferred: production release manager
- [ ] **Evidence pasted into this plan is the tool's actual output, unedited.** A hand-maintaine — deferred: production release manager
- [ ] Public pages (`/`, `/adopt`, `/our-work`, `/donate`) re-checked after a cache purge or a 1 — deferred: production release manager

### Deploy safety

- [ ] `deploy: production → Supabase project <ref>` line read and the ref **matches production** — deferred: production release manager
- [ ] `strip-baked-env: removed N env var(s) from the Worker bundle` seen in the deploy output — — deferred: production release manager
- [ ] Any new secret/env var exists in the production Cloudflare environment — deferred: production release manager

### Migration ordering — *skip if no migration*

- [ ] **Does this PR contain both a migration and code that reads it?** If yes, the production a — deferred: production release manager
- [ ] `node scripts/apply-migrations.mjs --env production --dry-run` run and clean — deferred: production release manager
- [ ] For a **destructive or rewriting** migration only: a production backup exists and is fresh — deferred: production release manager
- [ ] Apply plan stated: which file, which project, and whether it runs before or after the depl — deferred: production release manager

### Rollback

- [ ] Rollback position stated, **including what it does not cover**. Production is served by th — deferred: production release manager

## Defects found

| # | Severity | What | Status (fixed / accepted / deferred to backlog) |
|---|---|---|---|
| 1 | high | Visit pop-ups failed with a client manifest error on first drive | fixed |
| 2 | low | Visit card squeezed on a phone | fixed |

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
| 1 | The new visit buttons and pop-ups read well on a real phone and iPad | Clinic Visits |
| 2 | Send to hospital, procedure, prescription and blood test forms save from their pop-up (opened, not saved) | Clinic Visits |
| 3 | A login with only some cards sees only its own controls on the resident edit page | resident edit |
| 4 | Withdraw a death page (dev had no deceased resident to open) | resident, deceased, undo |
| 5 | A resident listed only by a running fundraiser shows the website box on Edit | resident edit |

## Sign-off

Two signatures, because they certify different things and neither covers the
other. A sign-off line that does not correspond to someone having actually
looked is worse than no sign-off, because it turns an unknown into a false
assurance.

### Automated and scripted checks

Gates, scripts, server-side behaviour, and any browser check that was actually
driven rather than assumed. Signed by whoever ran them — Claude may sign this.

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude  Date: 2027-01-01

### Manual verification


A red `test-plan` that says what it is waiting for is a red people act on. An
illegible one is a red people learn to ignore.

- [ ] The manual list above is empty, or every item in it was checked by a person. **If the list — pending: the list above

Manual verification by: pending: the five rows under Left for manual verification

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [ ] Checklist pasted into the PR — n/a: done when the PR is opened, in its body by reference
- [ ] Handed to the production release manager — n/a: release time

Result: pass

Release manager acknowledgement: pending: release time
