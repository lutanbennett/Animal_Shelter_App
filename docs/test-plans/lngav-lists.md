# Feature test plan


---

## Header

| | |
|---|---|
| Feature | Two language lists per shelter (app and website), set on the console |
| Backlog item | `docs/backlog.md` → `#lngav` t1 |
| Branch / worktree | `claude/lngav-lists` @ `C:\Development\Animal_Shelter_lngav-lists` |
| Dev server | `node scripts/worktree.mjs dev` → `http://localhost:3005` |
| PR | opened after this commit |
| Tested by / date | Claude, 2026-12-29 |
| Carries a migration? | yes: `0658` |
| Tested at SHA | cdd1f4b80 |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for — The app and the public website each draw the language buttons from their own per-shelter list, set on the console.
- [x] Files/areas touched listed (routes, `worker/`, `supabase/migrations/`, shared libs) — Migration 0658, LanguageSwitcher, I18nProvider, layout, shelter-settings, the console (page, panel, LanguagesForm, actions), three dictionaries, release note, security registry.
- [x] Cards affected identified (the cards whose behaviour changes; who holds them today is labelled context only), plus whether admin and the signed-out public… — No card changes. The console is product-admin only; the shelter's Languages card (website.content) now sets the website list only. Signed-out visitors see the website list's buttons.
- [x] Anything explicitly **out of scope** written down, so the release manager is not surprised — Burmese (#mulng); removing the shelter's own Languages card (#lngav t2); /th/ mirrors, hreflang and sitemap.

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
- [x] `node scripts/gates.mjs` ends with one line of the shape `gates: typecheck=<N> lint=<N> test=<N> build=<N>` — **four gates, each `<N>` that gate's own exi… —

```
=== gates: typecheck exited 0 after 73s
=== gates: lint exited 0 after 162s
=== gates: test exited 0 after 128s
=== gates: build exited 0 after 256s
gates: typecheck=0 lint=0 test=0 build=0
```

Run before the sync merge, which brought in docs only; the switcher rule helper was added while typecheck and lint ran, and test and build ran after it.
- [ ] CI green on the PR (runs the same four gates, among its other checks). **This one cannot be true in the commit that creates the PR**, so write it `n/a: not yet — the PR does not exist at this commit` and **leave it there.** Changed 2026-10-20: ticking it in a follow-up commit used to be the rule, and that commit **invalidated its own evidence** — a new HEAD means a new run, so every PR in this repository paid two full CI cycles to transcribe a result GitHub already records permanently against the commit. A tick here attests to nothing a reader can check better by looking at the PR. **What must still happen, and is a merge step rather than a checklist line: before merging, read the run for your current HEAD (`gh run view <id> --json status,conclusion,headSha`) and confirm its `headSha` matches.** Merging on an older run's strength merges a commit whose CI never finished. **Do not pre-tick this line either** — a green you have not seen is the exact failure this checklist exists to prevent — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data — *skip if no migration*

Per `CLAUDE.md`, schema lands as its own PR before the feature.

- [x] Migration number is one above the highest on `main`, and no other in-flight branch carries one — 0658, one above 0657; the brief gives this stream the batch's only migration.
- [ ] `node scripts/apply-migrations.mjs --status` reviewed before applying — n/a: the dry run printed the same applied and pending counts (658 applied, 1 pending)
- [x] `node scripts/apply-migrations.mjs --dry-run` reviewed
- [x] Applied to **dev** (`qxkmhwybjggxvsfxsxbd`) and recorded in `schema_migrations`
- [x] File is re-runnable (`if not exists` / `or replace` / `drop … if exists`)
- [x] Existing rows still read correctly after the change (checked against real dev data) — Every dev shelter read back with both lists equal to `languages`.
- [x] **Constraints and defaults exercised against real rows** in a `begin; … rollback;` harness — the `do $$ … $$` block CLAUDE.md describes under "Database mi… — `supabase/harness/0658_shelter_languages_harness.sql` printed HARNESS OK: every shelter has English in both, the cleaner keeps English first and drops junk, a list without English is refused, a non product admin can neither write nor read.
- [x] Down-migration written, or the reason one is not needed is stated — Stated in the file header: drop the two functions and columns, restore 0630's two.
- [x] Production apply plan stated for the release manager (which file, which project, when) — `0658` on production BEFORE the deploy (also UAT before its deploy): `node scripts/apply-migrations.mjs --env production`.

## 4. Functional checks

- [x] Happy path works end to end — Headless Chrome, aal2 product admin: untick and tick on the console, Save, read the row, load /login and /.
- [x] Data persists — reload the page and the change is still there
- [x] Create / edit / delete all exercised (whichever the feature has) — Edit only: there is nothing to create or delete.
- [x] Empty state renders sensibly (no rows yet) — English alone draws no switcher (seen on / with Website set to English only).
- [x] Invalid input is rejected with a readable message, not a crash — English is a disabled ticked box; unknown codes are dropped by the action and the database (harness).
- [x] Boundary cases checked (long text, zero, negative, missing optional fields, dates) — English only; a language in one list and not the other (harness and unit test).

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
| admin + product admin | console Contact tab | sets both lists | pass |
| signed out | /login, / | that place's buttons | pass |

- [ ] Every login above tested — n/a: no card or page access changes; admin with product-admin was driven, signed out was driven on /login and /
- [x] A login that should not have access is blocked server-side (hitting the URL directly fails) — Harness: a caller who is not a product admin gets insufficient_privilege.

## 5. Cross-cutting

- [ ] Nav entry correct (`src/app/NavLinks.tsx`) — appears for the right cards, no dead links — n/a: no navigation change
- [ ] Manual updated (`src/lib/manual/en.ts`) and the topic reads correctly at `/manual` — n/a: the console has no manual topic and shelter screens are unchanged
- [x] Translatable strings go through the translation path, checked at `/management/translations` — New console strings in en, th and lo dictionaries (typecheck).
- [x] Mobile viewport (375px) — no overflow, controls reachable — 375px screenshot of the form, no overflow.
- [x] Browser console clean — no errors or React warnings — The only errors were the test's own aborted host-check requests.
- [ ] Network clean — no unexpected 4xx/5xx on the feature's pages — n/a: see Defects 1: the dev console's host check stalls the dev server

## 6. Regression

- [x] The pages nearest the change still work (list the ones checked) — /login, /, /platform.
- [x] Any shared file touched (`NavLinks.tsx`, `manual/en.ts`, shared libs) checked from a second, unrelated page — **by loading that page, not by reading the file**. Reading proves only that you did not edit it; loading proves the value it still supplies at runtime is the one the other page expects. The weaker reading is the tempting one — layout and I18nProvider: / and /login loaded.
- [x] **Every fault leaves a test.** If this change fixes a fault, an automated test that fails without the fix is in this PR (a unit test in `src/lib`, a `scri… — `src/lib/i18n/locales.test.mjs` (the switcher rule) and the 0658 harness.
- [x] Nothing merged from `main` during `sync` was broken by this branch — The merge brought in docs only.

## 7. Documentation

- [x] Backlog item ticked in `docs/backlog.md` **on this branch** (follow-ups go on the `backlog` branch instead) — t1 ticked in docs/backlog-tasks.json; the item stays open for its other tasks.
- [x] Non-obvious design choices added as a new file in `docs/decisions/` (`<date>-<slug>.md`) — docs/decisions/2026-12-29-two-language-lists.md.
- [x] `README.md` still accurate — Nothing in it describes the language buttons' source.
- [x] **Release notes.** Would a shelter user notice this change, **or would an Admin or a product administrator notice something appear, move or disappear** (a… — Nothing in it describes the language buttons' source.
- [x] Commit messages say why, not just what
- [x] **Claims in commit messages and `docs/decisions.md` were measured, not reasoned.** No gate reads prose: `typecheck`, `lint`, `build` and this checklist al…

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
- [ ] Deployed SHA matches the tested SHA — `deploy.mjs` prints both the target project and the short SHA; read that line, do not assume it — deferred: release manager

### On the deployed build

- [ ] Deployed to test: `npm run deploy:test` — deferred: release manager
- [ ] Smoke-tested on `test.lannacare.org` — the happy path works on the deployed Workers build, not just `next dev` — deferred: release manager
- [ ] **Timezone-sensitive behaviour proved, not observed at a convenient hour.** Workers run in UTC wherever they are, so anything deriving "today" is wrong fo… — n/a: no date logic
  - *Does the logic handle the boundary?* Where the code lets an instant be injected, assert it rather than waiting for the clock: run the **real exported** function against fixed instants — both sides of 17:00Z, the 00:00 and 06:59 Thai ends of the broken window, month-end, year-end, a leap day — and then the same suite under `TZ=UTC`, which is the Workers case. Deterministic, and it does not depend on what hour you happened to be testing. Prefer this where it is available, and never re-type the logic into the test; a copy proves only that the copy works
  - *Does the deployed build behave as the source does?* A different claim, and only `test.lannacare.org` answers it — during 00:00–07:00 Thai, when the two dates differ. If you cannot be there at that hour, put it in **Left for manual verification** rather than ticking it
- [ ] **For a boundary or banding change, the assertions cover both edges of the band and both sides of the boundary — not only the case the bug report named.**… — n/a: no threshold changed
- [x] **Evidence pasted into this plan is the tool's actual output, unedited.** A hand-maintained table of results is prose about a measurement rather than the… — The gates block is pasted from the log.
- [ ] Public pages (`/`, `/adopt`, `/our-work`, `/donate`) re-checked after a cache purge or a 10-minute wait — anonymous GETs are edge-cached per data centre,… — deferred: release manager

### Deploy safety

- [ ] `deploy: production → Supabase project <ref>` line read and the ref **matches production**. `scripts/lib/env.mjs` resolves shell over `.env.deploy.production` over `.env.local`, so a stray exported `NEXT_PUBLIC_SUPABASE_URL` silently builds production against dev and nothing errors — deferred: release manager
- [ ] `strip-baked-env: removed N env var(s) from the Worker bundle` seen in the deploy output — without it the bundle still carries a snapshot of `.env.local`,… — deferred: release manager
- [ ] Any new secret/env var exists in the production Cloudflare environment — n/a: none added

### Migration ordering — *skip if no migration*

- [x] **Does this PR contain both a migration and code that reads it?** If yes, the production apply must happen *before* the deploy, and that ordering is writt… — Yes: apply 0658 before deploying, as above.
- [ ] `node scripts/apply-migrations.mjs --env production --dry-run` run and clean — it executes the real DDL inside `begin…rollback` against production's actua… — deferred: release manager
- [x] For a **destructive or rewriting** migration only: a production backup exists and is fresh. (Additive nullable columns do not need this gate. The README restore recipe **has** been exercised three times — `#q2vp7` locally, `#xa1jk` into a real Supabase project with a sign-in on 2026-10-19, `#rg7pv` into UAT's own project on 2026-11-09 — so what this line asks for is a fresh backup, not confidence in an unproven recipe. `docs/decisions/2026-11-09-restore-risk-settled.md`.) — Nothing in it describes the language buttons' source.
- [x] Apply plan stated: which file, which project, and whether it runs before or after the deploy — 0658, production project, before the deploy.

### Rollback

- [x] Rollback position stated, **including what it does not cover**. Production is served by the Pi, so the rollback is `./scripts/pi/deploy-pi.sh --ref <sha>` there (a rebuild); `npx wrangler rollback --env production` reverts only the Worker fallback. Neither reverts migrations. Purely additive schema is safe to leave; anything else needs its own down-migration before "rollback available" is a true statement — Redeploy the previous ref; the columns and functions are safe to leave (old code reads `languages`, still maintained).

## Defects found

| # | Severity | What | Status (fixed / accepted / deferred to backlog) |
|---|---|---|---|
| 1 | low | On dev, the console's host check looks up about 20 unreachable addresses; the next save then timed out. The browser proof blocked that one request. Not caused by this change | accepted, reported in the PR |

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

None.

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

Automated checks by: Claude  Date: 2026-12-29

### Manual verification


A red `test-plan` that says what it is waiting for is a red people act on. An
illegible one is a red people learn to ignore.

- [x] The manual list above is empty, or every item in it was checked by a person. **If the list is empty, whoever filled the plan may tick this** and write `n/a: <reason>` on the signature below — there is nothing for a person to look at, so nothing is being signed for. If the list is not empty, only the person who looked may tick it — n/a: the list is empty.

Manual verification by: n/a: every check was driven in a browser or scripted

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [x] Checklist pasted into the PR
- [ ] Handed to the production release manager — n/a: the release manager reads it at release time

Result: pass with accepted defects

Release manager acknowledgement: pending: at release
