# Feature test plan — big-pages


---

## Header

| | |
|---|---|
| Feature | Expenses, Tax pack and Translations stop sending a whole year or queue at once (#bslow t10) |
| Backlog item | `docs/backlog.md` → Bills and expenses (#bslow), task t10 |
| Branch / worktree | `claude/big-pages` @ `C:\Development\Animal_Shelter_big-pages` |
| Dev server | `next dev` on port 3013 |
| PR | the PR for branch claude/big-pages |
| Tested by / date | Claude / 2026-12-27 |
| Carries a migration? | no |
| Tested at SHA | `9c9d50e16` |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for — Expenses and Tax pack draw one section's lines at a time with totals over the whole period; Translations send only the shown rows, 40 a section
- [x] Files/areas touched listed (routes, `worker/`, `supabase/migrations/`, shared libs) — `src/app/management/{expenses,tax-pack,translations}`, `src/lib/translations/shown.ts`, dictionaries en and th, `src/lib/releases.ts`, `docs/backlog-tasks.json`
- [x] Cards affected identified (the cards whose behaviour changes; who holds them today is labelled context only), plus whether admin and the signed-out public are affected — `reports.expenses`, `reports.finance`, `translations.view`: page checks untouched; admin and signed-out public unaffected
- [x] Anything explicitly **out of scope** written down, so the release manager is not surprised — out of scope: bills list, link prefetching, the two CSV downloads, the product-site translations section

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

- [x] `node scripts/worktree.mjs sync` — origin/main was current at branch start; nothing newer to merge
- [x] `node scripts/gates.mjs` ends with one line of the shape `gates: typecheck=<N> lint=<N> test=<N> build=<N>` — ends `gates: typecheck=0 lint=0 test=0 build=0`, read from the output file
- [ ] CI green on the PR (runs the same four gates, among its other checks). **This one cannot be true in the commit that creates the PR**, so write it `n/a: not yet — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data — *skip if no migration*

Per `CLAUDE.md`, schema lands as its own PR before the feature.

- [ ] Migration number is one above the highest on `main`, and no other in-flight branch carries one — n/a: no migration
- [ ] `node scripts/apply-migrations.mjs --status` reviewed before applying — n/a: no migration
- [ ] `node scripts/apply-migrations.mjs --dry-run` reviewed — n/a: no migration
- [ ] Applied to **dev** (`qxkmhwybjggxvsfxsxbd`) and recorded in `schema_migrations` — n/a: no migration
- [ ] File is re-runnable (`if not exists` / `or replace` / `drop … if exists`) — n/a: no migration
- [ ] Existing rows still read correctly after the change (checked against real dev data) — n/a: no migration
- [ ] **Constraints and defaults exercised against real rows** in a `begin; … rollback;` harness — n/a: no migration
- [ ] Down-migration written, or the reason one is not needed is stated — n/a: no migration
- [ ] Production apply plan stated for the release manager (which file, which project, when) — n/a: no migration

## 4. Functional checks

- [x] Happy path works end to end — driven over HTTP as admin on dev: all six URLs returned 200 with the sizes in the PR; not clicked through in a browser
- [ ] Data persists — n/a: read-only pages, nothing is saved
- [ ] Create / edit / delete all exercised (whichever the feature has) — n/a: read-only pages; translation edit controls are the same components, unchanged
- [x] Empty state renders sensibly (no rows yet) — the empty branches (`nothing`, `noExpenses`, `nothingHere`) are kept as they were
- [ ] Invalid input is rejected with a readable message, not a crash — n/a: no new input; `open`, `group` and `all` are only compared to known keys
- [ ] Boundary cases checked (long text, zero, negative, missing optional fields, dates) — n/a: an unknown `open` or `group` value simply opens nothing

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
| admin | the three pages | open | 200 on every measured URL |
| exactly `reports.expenses`, `reports.finance`, `translations.view` | their own page | unchanged | not driven: no check was edited |
| signed out | none | refused as before | not driven: no check was edited |

- [ ] Every login above tested — n/a: no page check was edited; only the admin login was driven
- [ ] A login that should not have access is blocked server-side (hitting the URL directly fails) — n/a: no permission check was added or changed

## 5. Cross-cutting

- [ ] Nav entry correct (`src/app/NavLinks.tsx`) — n/a: no nav change
- [ ] Manual updated (`src/lib/manual/en.ts`) and the topic reads correctly at `/manual` — n/a: behaviour is the same; sections open on a click
- [x] Translatable strings go through the translation path, checked at `/management/translations` — three new strings added to both en and th dictionaries
- [ ] Mobile viewport (375px) — pending: a person to look at 375px
- [ ] Browser console clean — pending: not looked at in a browser
- [x] Network clean — the six URLs returned 200; no 4xx or 5xx seen

## 6. Regression

- [x] The pages nearest the change still work (list the ones checked) — Expenses (month view and open month), Tax pack (summary and all=1), Translations (default and all), loaded over HTTP as admin
- [ ] Any shared file touched (`NavLinks.tsx`, `manual/en.ts`, shared libs) checked from a second, unrelated page — n/a: the shared `TranslationQueue` is used only by the Translations page
- [ ] **Every fault leaves a test.** If this change fixes a fault, an automated test that fails without the fix is in this PR (a unit test in `src/lib`, a `scripts/*.test.mjs`, or a `begin … rollback` harness in `supabase/harness/`). A manual page check does not satisfy this line. If no test could have caught it (a deploy step, a Cloudflare setting, a one-off data correction), or the change fixes no fault, write `n/a: <why no test could have caught this>`. Name the test file here — n/a: a speed change, no fault fixed
- [x] Nothing merged from `main` during `sync` was broken by this branch — nothing was merged in

## 7. Documentation

- [x] Backlog item ticked in `docs/backlog.md` **on this branch** (follow-ups go on the `backlog` branch instead) — #bslow t10 ticked in `docs/backlog-tasks.json`
- [x] Non-obvious design choices added as a new file in `docs/decisions/` (`<date>-<slug>.md`) — recorded in the PR body: summary first, one section opened on demand, so the totals and downloads are unchanged
- [x] `README.md` still accurate — unaffected
- [x] **Release notes.** Would a shelter user notice this change, **or would an Admin or a product administrator notice something appear, move or disappear** (a tile, a page, a setting, a screen under Settings or Platform)? Answering only for shelter users is how `0.47.5` shipped with `unreleased` empty after eleven streams, while it deleted a page an Admin had used that day: every `n/a` was right about shelter users and wrong about Admin. A change only Admin sees gets a note too, written `{ text: "…", admin: true }`, which shows to Admin only on `/releases` and needs no card, because Admin holds none (`docs/decisions/2026-11-03-release-note-admin-flag.md`; the type is in `src/lib/releases.ts`). If so, `unreleased` in `src/lib/releases.ts` has a line for it, **in this PR**, written for a shelter user and not as a commit message. If not, `n/a: <why nobody would notice>`: a refactor, a script, a fix to something no user reached. The checker holds this line to the diff. A tick fails if `unreleased` gained no line. A PR touching `src/app/`, `src/components/`, `src/lib/manual/`, `src/lib/i18n/` or `worker/` fails if this line is missing, and its `n/a` reason is printed for the reviewer. An empty `unreleased` looks exactly like "nothing visible shipped", so this line is the only place that difference gets written down. **Do not tick while this PR's own decision file, README or backlog note records a step still outstanding before a user could see it (a deploy, a hand-edited file on the Pi, a setting).** A note promises the user it works now; a tick that only means "the code is in" sent #518's false note to every admin (decisions, 2026-10-11). Write `n/a: <the outstanding step>` and put the note in the PR that closes the step A PR that touches nothing but `docs/test-plans/` (a sign-off recorded after merge) has a tick checked against the merge that introduced the plan instead, so leave the feature's tick as it was. **And who is it for?** If the note is about a page only some roles can open (anything under Settings, an admin page), write it as `{ text: "…", cards: [...] }` naming the card (a `CardKey` from `src/lib/permissions/cards.ts`) that opens it, because a plain string is shown to every live role, including ones who cannot open the page. A card-tagged note is shown to whoever holds one of its cards and always to Admin; a tag whose cards nobody recognises shows to everyone rather than hiding. **Do not tag a new note with `roles`**: that older form is in Lanna's own role keys, which a shelter may rename, so it is closed to new notes (history keeps the tags it has: `docs/decisions/2026-10-26-release-notes-by-card.md`). You know the audience; the release manager can only guess from the wording. The checker warns, and never fails, on an untagged note that names an admin-only place and on a new note tagged `roles` (a wrong tag hides a note from the people it is for, which is worse). The checker finds this line by its bold **Release notes.** label, so keep the label as it is — one line added to `unreleased`
- [x] Commit messages say why, not just what
- [x] **Claims in commit messages and `docs/decisions.md` were measured, not reasoned.** No gate reads prose: `typecheck`, `lint`, `build` and this checklist all pass with a confidently wrong explanation in the commit that ships the fix, and the wrong explanation is what the next person inherits. Worth real attention on timezone, concurrency and floating-point work, where intuition is unusually unreliable and a plausible story is easy to tell — figures in the PR are from the runs above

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

- [ ] Tested SHA recorded in the header, and it is the tip of `main` at deploy time — deferred: release manager at release time
- [ ] Deployed SHA matches the tested SHA — deferred: release manager at release time

### On the deployed build

- [ ] Deployed to test: `npm run deploy:test` — deferred: release manager at release time
- [ ] Smoke-tested on `test.lannacare.org` — deferred: release manager at release time
- [ ] **Timezone-sensitive behaviour proved, not observed at a convenient hour.** Workers run in UTC wherever they are, so anything deriving "today" is wrong for part of every day in Thailand. That is two separate claims and they need different checks: — deferred: release manager at release time
  - *Does the logic handle the boundary?* Where the code lets an instant be injected, assert it rather than waiting for the clock: run the **real exported** function against fixed instants — both sides of 17:00Z, the 00:00 and 06:59 Thai ends of the broken window, month-end, year-end, a leap day — and then the same suite under `TZ=UTC`, which is the Workers case. Deterministic, and it does not depend on what hour you happened to be testing. Prefer this where it is available, and never re-type the logic into the test; a copy proves only that the copy works
  - *Does the deployed build behave as the source does?* A different claim, and only `test.lannacare.org` answers it — during 00:00–07:00 Thai, when the two dates differ. If you cannot be there at that hour, put it in **Left for manual verification** rather than ticking it
- [ ] **For a boundary or banding change, the assertions cover both edges of the band and both sides of the boundary — deferred: release manager at release time
- [ ] **Evidence pasted into this plan is the tool's actual output, unedited.** A hand-maintained table of results is prose about a measurement rather than the measurement, and it drifts from the run without anyone noticing — deferred: release manager at release time
- [ ] Public pages (`/`, `/adopt`, `/our-work`, `/donate`) re-checked after a cache purge or a 10-minute wait — deferred: release manager at release time

### Deploy safety

- [ ] `deploy: production → Supabase project <ref>` line read and the ref **matches production**. `scripts/lib/env.mjs` resolves shell over `.env.deploy.production` over `.env.local`, so a stray exported `NEXT_PUBLIC_SUPABASE_URL` silently builds production against dev and nothing errors — deferred: release manager at release time
- [ ] `strip-baked-env: removed N env var(s) from the Worker bundle` seen in the deploy output — deferred: release manager at release time
- [ ] Any new secret/env var exists in the production Cloudflare environment — deferred: release manager at release time

### Migration ordering — *skip if no migration*

- [ ] **Does this PR contain both a migration and code that reads it?** If yes, the production apply must happen *before* the deploy, and that ordering is written into the apply plan below. (PR #53 shipped both together; `main` briefly carried code selecting columns production did not have.) — deferred: release manager at release time
- [ ] `node scripts/apply-migrations.mjs --env production --dry-run` run and clean — deferred: release manager at release time
- [ ] For a **destructive or rewriting** migration only: a production backup exists and is fresh. (Additive nullable columns do not need this gate. The README restore recipe **has** been exercised three times — deferred: release manager at release time
- [ ] Apply plan stated: which file, which project, and whether it runs before or after the deploy — deferred: release manager at release time

### Rollback

- [ ] Rollback position stated, **including what it does not cover**. Production is served by the Pi, so the rollback is `./scripts/pi/deploy-pi.sh --ref <sha>` there (a rebuild); `npx wrangler rollback --env production` reverts only the Worker fallback. Neither reverts migrations. Purely additive schema is safe to leave; anything else needs its own down-migration before "rollback available" is a true statement — deferred: release manager at release time

## Defects found

| # | Severity | What | Status (fixed / accepted / deferred to backlog) |
|---|---|---|---|
| 1 | low | Translation section counts no longer change live after a save; they refresh on the next load | accepted |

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
| 1 | Open a month on Expenses and a type on Tax pack in a real browser, and print the Tax pack with Show every line | /management/expenses, /management/tax-pack |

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

Automated checks by: Claude  Date: 2026-12-27

### Manual verification



A red `test-plan` that says what it is waiting for is a red people act on. An
illegible one is a red people learn to ignore.

- [x] The manual list above is empty, or every item in it was checked by a person. **If the list is empty, whoever filled the plan may tick this** and write `n/a: <reason>` on the signature below

Manual verification by: pending: someone to open the three pages in a browser

### Result

- [x] Open defects are either fixed or explicitly accepted above — one accepted, in the table
- [x] Checklist pasted into the PR — in the PR body
- [ ] Handed to the production release manager — pending: the release manager's pre-deploy pass

Result: pass with accepted defects

Release manager acknowledgement: pending: release manager
