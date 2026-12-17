# Feature test plan

<!-- guidance:start -->
Copy this file to the feature branch as `docs/test-plans/<feature>.md`, fill the
header, and tick as you go.

Every line must end up in one of four states, and CI checks this:

- `- [x]` — the check was actually run and passed.
- `- [ ] … — n/a: <reason>` — the check did not apply, and the reason says why.
- `- [ ] … — pending: <what is outstanding>` — the check **does** apply and
  genuinely waits on somebody or something: Lutan's own upload, a deploy, a
  person to look. It passes CI and is printed as *awaiting a person*.
- `- [ ] … — deferred: <owner>` — **section 8 only.** The check cannot be true
  yet, and this names who picks it up.

`pending:` is there so the honest word is also the one that passes. Before
2026-11-05 a checklist line that truly waited on someone had nowhere to say so —
only a tick or an `n/a:` passed — so a stream either went red for telling the
truth or wrote `n/a` for something that was not n/a. The signature lines below
had accepted `pending:` all along; the checklist now does too. **Nothing ships
on a `pending:`**: it is the release manager's pre-deploy pass that resolves it,
exactly as for the signatures.

That fourth state exists because the deploy gates in section 8 cannot be true at
PR time: there is no deployed build to check and no production apply to have run.
Writing them `n/a` is a lie in a box labelled "did not apply", and once that habit
forms people write `n/a` for things they simply did not do. `deferred:` says the
truthful thing and passes, because a PR cannot be held open waiting for a deploy
it precedes. It is confined to section 8 deliberately — anywhere else it would be
a general-purpose escape hatch, which is the one thing this check exists to
prevent — and the checker rejects it elsewhere.

**The reason must follow `n/a:` immediately.** `n/a: no UI surface` passes;
`n/a as a deploy check, because …` reads fine to a human but fails, and that
strictness is deliberate — it is what makes every reason greppable in one pass
across every checklist in the repo. Put any qualifying words after the colon,
not before it.

Never tick something you did not do, and never leave a line untouched. Anything
that failed goes under **Defects**.

**No merge without a signed-off checklist. No exceptions.** CI enforces it: a PR
with no completed `docs/test-plans/<feature>.md` fails. Small changes are not
exempt — they are simply fast, because most lines are honestly `n/a`. Writing the
`n/a` reason *is* the check; that is what says someone looked at everything rather
than at the happy path.

**A half-written plan is not a failure.** The plan is committed early and filled
in as the work proceeds, so CI sees it unfinished on every push in between. Since
2026-11-05 the checker reports an unfilled placeholder, a missing `Result:` line
and an unsigned sign-off as *still being written* and passes, exactly as it has
passed an unsigned plan since 2026-09-24. **Red means the plan is wrong**: a line
nobody addressed at all, an `n/a:` or a `pending:` with no reason, a `deferred:`
outside section 8, a release-notes tick with no release note, `Result: fail`.

Run `node scripts/check-test-plan.mjs` locally before pushing to see what CI will say.

The `test-plan` CI job reports **red without blocking the merge**, and **that is
permanent** — decided by Lutan on 2026-10-20: *"we will NOT make this mandatory
it stays as advisory"* (`docs/decisions/2026-10-20-test-plan-stays-advisory.md`).
It is a deliberate soft gate, not an oversight and not a trial. **Treat a red
`test-plan` as a stop anyway:** the script goes red only when a plan is genuinely
wrong, so a red one is always someone's mistake to fix.
It will **not** become a required check. Earlier wording here said it would
"once we know the checklist is working", which read as a decision still pending
and got him asked for an answer he had already given.
The completed checklist is also pasted into the PR and read by the production
release manager before `npm run deploy:prod`.

Text between the `guidance:start` and `guidance:end` comments is advice, not fields:
the checker does not read it for unfilled `<…>` placeholders, so leave it or delete
it. Everything outside those comments is judged.
<!-- guidance:end -->

---

## Header

| | |
|---|---|
| Feature | Where a signed-in login lands: the adopter scope, the role-less landing page, and the locked site |
| Backlog item | `docs/backlog.md` → `#lkany` (ticked), `#rqoth.t5` (ticked; the story stays open) |
| Branch / worktree | `claude/upbeat-chandrasekhar-fab48c` @ `C:\Development\Animal_Shelter_App-worktrees\upbeat-chandrasekhar-fab48c` |
| Dev server | `npx next dev --port 3020` (and once with `PUBLIC_SITE=locked` for the lock checks) |
| PR | see the PR this plan is committed on |
| Tested by / date | Claude (driven headless Chrome) / 2026-12-17 |
| Carries a migration? | no |
| Tested at SHA | `39a33b9fb` |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for — a signed-in login is sent where its cards say it may go: the adopter page only for a real adopter, a page of its own when it has no role here, and the locked website only for a login that enters the app
- [x] Files/areas touched listed (routes, `worker/`, `supabase/migrations/`, shared libs) — `src/lib/adopter/scope.ts`, `src/lib/supabase/proxy.ts`, `src/lib/auth/complete-sign-in.ts`, `src/lib/auth/next-path.ts`, `src/app/login/actions.ts`, `src/app/page.tsx`, `src/app/adopter-update/page.tsx`, new `src/app/access-requested/page.tsx`, `src/lib/public-paths.ts`, both i18n dictionaries, `src/lib/releases.ts`. No `worker/`, no migration
- [x] Cards affected identified (the cards whose behaviour changes; who holds them today is labelled context only), plus whether admin and the signed-out public are affected
- [x] Anything explicitly **out of scope** written down, so the release manager is not surprised — `#rqoth` itself (raising a request at a second shelter) is NOT built here; a person holding a role elsewhere is now told plainly that they cannot ask here yet. Public sign-up is left on. No database policy, function or card was changed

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
- [x] `node scripts/gates.mjs` ends with one line of the shape `gates: typecheck=<N> lint=<N> test=<N> build=<N>` — **four gates, each `<N>` that gate's own exit code, and every `<N>` is `0`.** Run it yourself and paste its closing lines **exactly as your run printed them**, in a fenced block under this line: the `=== gates: <name> exited <N> after <S>s` line for each gate as well as the final `gates:` line. **Never type the final line from this description or copy it from another plan.** The shape here is deliberately not a line you could paste: the per-gate `after <S>s` timings are the part only a real run has. `check-test-plan.mjs` cannot tell a pasted run from a typed one, so this wording is the only guard (`docs/decisions/2026-11-02-gates-line-four-gates.md`). They are the evidence, and running the script again regenerates them

```
=== gates: typecheck — npm run typecheck
=== gates: typecheck exited 0 after 24s
=== gates: lint — npm run lint
=== gates: lint exited 0 after 267s
=== gates: test — npm test
=== gates: test exited 0 after 113s
=== gates: build — npm run build
=== gates: build exited 0 after 130s
gates: typecheck=0 lint=0 test=0 build=0
```

The run before this one ended `gates: typecheck=0 lint=1 test=0 build=0`, and the
lint failure was a real one worth recording: `check-permission-catalogue.mjs`
section F refuses a page that is in no bucket, and `/access-requested` was in
none. It is now EXEMPT with its reason.

- [ ] n/a: not yet — the PR does not exist at this commit. CI green on the PR (runs the same four gates, among its other checks). **This one cannot be true in the commit that creates the PR**, so write it `n/a: not yet — the PR does not exist at this commit` and **leave it there.** Changed 2026-10-20: ticking it in a follow-up commit used to be the rule, and that commit **invalidated its own evidence** — a new HEAD means a new run, so every PR in this repository paid two full CI cycles to transcribe a result GitHub already records permanently against the commit. A tick here attests to nothing a reader can check better by looking at the PR. **What must still happen, and is a merge step rather than a checklist line: before merging, read the run for your current HEAD (`gh run view <id> --json status,conclusion,headSha`) and confirm its `headSha` matches.** Merging on an older run's strength merges a commit whose CI never finished. **Do not pre-tick this line either** — a green you have not seen is the exact failure this checklist exists to prevent

## 3. Schema and data — *skip if no migration*

Per `CLAUDE.md`, schema lands as its own PR before the feature.

- [ ] Migration number is one above the highest on `main`, and no other in-flight branch carries one — n/a: no migration in this PR
- [ ] `node scripts/apply-migrations.mjs --status` reviewed before applying — n/a: no migration in this PR
- [ ] `node scripts/apply-migrations.mjs --dry-run` reviewed — n/a: no migration in this PR
- [ ] Applied to **dev** (`qxkmhwybjggxvsfxsxbd`) and recorded in `schema_migrations` — n/a: no migration in this PR
- [ ] File is re-runnable (`if not exists` / `or replace` / `drop … if exists`) — n/a: no migration in this PR
- [ ] Existing rows still read correctly after the change (checked against real dev data) — n/a: no migration in this PR
- [ ] **Constraints and defaults exercised against real rows** — n/a: no migration in this PR in a `begin; … rollback;` harness — the `do $$ … $$` block CLAUDE.md describes under "Database migrations", whose `raise exception` assertions surface as errors. Say what was asserted, not merely that it ran: typically that checks reject invalid values, that `null` means "not set" rather than zero, that values round-trip at full precision, and that nothing was silently back-filled. This is usually the most valuable single thing done to a migration, and it signs under **Automated checks** — it is scripted and repeatable, not a person looking at a screen
- [ ] Down-migration written, or the reason one is not needed is stated — n/a: no migration in this PR
- [ ] Production apply plan stated for the release manager (which file, which project, when) — n/a: no migration in this PR

## 4. Functional checks

- [x] Happy path works end to end — driven in headless Chrome, both sign-in routes; see the evidence below
- [ ] Data persists — reload the page and the change is still there — n/a: nothing is written by this change; it only decides where a request is answered
- [ ] Create / edit / delete all exercised (whichever the feature has) — n/a: no create, edit or delete surface
- [x] Empty state renders sensibly (no rows yet) — the new page's three states were each rendered: a login holding nothing, one holding a role at another shelter, and the adopter page's own no-residents backstop (now unreachable through the scope)
- [x] Invalid input is rejected with a readable message, not a crash — an address of underscores (`proof-wild-a_____________b@example.invalid`) no longer matches another person's contact row; it lands on `/access-requested` and sees no resident
- [x] Boundary cases checked (long text, zero, negative, missing optional fields, dates) — the wildcard characters `_`, `%` and `*` were each probed against a planted contact, before and after `likeLiteral()`; a genuine `a_b@…` address still matches its own row and nothing else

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
| admin | the locked website: `/` and `/adopt` | previews it (Admin is outside the card system) | `GET /adopt -> 200`, `/` = the website home page |
| exactly `view_residents` | the locked website: `/` and `/adopt` | previews it — one card is enough, because `entersApp()` is "at least one card's access" | `GET /adopt -> 200`, `/` = the website home page |
| no cards at all (a role-less login, which is what an adopter login is) | the locked website | refused exactly as a stranger is | `GET /adopt -> 307 /login?next=%2Fadopt`, `/` = the under-construction landing |
| no cards at all, with a live Adopt placement (an adopter) | its own `/adopter-update` only | reaches its own page, refused the website | lands on `/adopter-update` showing its own resident; `GET /adopt -> 307 /login?next=%2Fadopt` |
| signed out | the locked website | refused (unchanged) | `GET /adopt -> 307 /login?next=%2Fadopt`, `GET /r/R-0001 -> 307 /login?next=%2Fr%2FR-0001` |

**No card changed, and none was created.** The gate asks `entersApp()`, which is already derived from whatever cards a
login holds, so the behaviour of every individual card is untouched. Who holds what today is transient context and is
deliberately not recorded here.

- [x] Every login above tested
- [x] A login that should not have access is blocked server-side (hitting the URL directly fails) — `GET /adopt` was asked directly with the session cookies and redirects not followed: `307 /login?next=%2Fadopt` for a signed-in login with no app access, `200` for staff

### Evidence: the driven runs, as they printed

All of it is headless Chrome through `scripts/lib/driven-session.mjs`, against
`next dev` on port 3020 — the browser pane is not used, because it lies about a
page loaded by its address. Every fixture (login, contact, resident, placement)
is created by the script and deleted by it in a `finally`.

**Fault 1, BEFORE the fix** — the reproduction that answers `#rqoth.t5`. An
address in no `contacts` row, by both sign-in routes:

```
made login repro-unknown-1797523771756@example.invalid
contacts matching: []
user_roles: []
ROUTE 1 (password) landed on: http://localhost:3020/login
   body: … This account doesn’t have access. Ask an administrator to assign you a role, then try again. …
ROUTE 2 (link callback) landed on: http://localhost:3020/login?error=no_role
   body: … This account isn’t set up here yet. No mail is sent about this, so contact the shelter at … 
```

So the reported behaviour does NOT happen for a plain unknown address. The
filter itself was then probed with one planted contact, which is where the
over-match showed up:

```
probe "wildtest-a1797523861081b@example.invalid" -> 1 match(es) [ wildtest-a1797523861081b@example.invalid ]
probe "wildtest-a_____________b@example.invalid" -> 1 match(es) [ wildtest-a1797523861081b@example.invalid ]
probe "wildtest-%@example.invalid"                -> 1 match(es) [ wildtest-a1797523861081b@example.invalid ]
probe "wildtest-a1797523861081*@example.invalid"  -> 1 match(es) [ wildtest-a1797523861081b@example.invalid ]
```

and driven end to end against the unfixed app, with the matched contact holding
an open Adopt placement:

```
FAIL  an address of underscores must not match another person's contact
      landed: /adopter-update  (expected /access-requested)
      page:   Send us news … Sign out Vic…
      sees the other person's resident: true
```

**Fault 1 and 2, AFTER the fix** — the same five cases:

```
PASS  unknown address, password sign-in            landed: /access-requested
PASS  unknown address, emailed-link callback       landed: /access-requested
PASS  a contact who carers for nobody              landed: /access-requested
PASS  a real adopter                               landed: /adopter-update
      shows its own resident: true
PASS  an address of underscores must not match another person's contact
      landed: /access-requested
      sees the other person's resident: false
cleaned up: 4 logins, 3 contacts, 2 residents, 2 placements
ALL PASS
```

**Fault 3, BEFORE the fix** — the same adopter login that Lutan had, with
`PUBLIC_SITE=locked`:

```
adopter login landed on: /adopter-update
GET /adopt  -> 200 (no redirect)
GET "/"     -> LCA Adopt Get involved Services Our work About & contact EN ไทย Sign out Donate LANNA CARE FOR ANIMALS FOUNDATION CHIANG MAI, THAI
```

**Fault 3, AFTER the fix** — same login, same server:

```
adopter login landed on: /adopter-update
GET /adopt  -> 307 /login?next=%2Fadopt
GET "/"     -> EN ไทย Lanna Care for Animals OUR SITE IS UNDER CONSTRUCTION We're busy putting it together, and it will be available soon. Do com
```

and the rest of the locked matrix, with redirects not followed:

```
PASS  signed out, /adopt                            307 /login?next=%2Fadopt
      / for a stranger: … OUR SITE IS UNDER CONSTRUCTION …
      (signed in as a role-less login; it landed on /access-requested)
PASS  signed in with no app access, /adopt          307 /login?next=%2Fadopt
      / for that login: … OUR SITE IS UNDER CONSTRUCTION …
PASS  signed in with no app access does not get the website home
PASS  staff, /adopt                                 200 (no redirect)
      / for staff: LCA Adopt Get involved Services Our work About & contact … Open the app Donate LANNA CARE FOR ANIMALS FOUNDATION CH
PASS  signed out, a scanned resident card /r/R-0001 307 /login?next=%2Fr%2FR-0001
ALL PASS
```

card-shaped, which is how the matrix above was filled:

```
--cards view_residents --port 3020
   GET /adopt -> 200 (no redirect)
   GET /      -> the website home page
admin --port 3020
   GET /adopt -> 200 (no redirect)
   GET /      -> the website home page
```

**The gates run above is the one that matters for the code.** `sync` was run
again afterwards and merged four commits from `main`, all of them documentation
(`docs/decisions/`, `docs/release-procedure.md`, another stream's test plan) —
none of the five sign-in files this change touches was altered by it, confirmed
with `git log --name-only` over that range.

## 5. Cross-cutting

- [ ] Nav entry correct (`src/app/NavLinks.tsx`) — appears for the right cards, no dead links — n/a: `NavLinks.tsx` is untouched; `/access-requested` is chromeless and reached only by a redirect, never from a menu
- [ ] Manual updated (`src/lib/manual/en.ts`) and the topic reads correctly at `/manual` — n/a: the manual is for people who are in the app, and nobody who sees these screens can open it
- [x] Translatable strings go through the translation path, checked at `/management/translations` — the five new strings are in both `en.ts` and `th.ts`; the Thai has not been read by a Thai speaker, which is in the manual list below
- [ ] Mobile viewport (375px) — no overflow, controls reachable — pending: the new page copies `/login/request`'s single-column `max-w-sm` layout, which is already a phone layout, but it was driven at 1024x768 only
- [x] Browser console clean — no errors or React warnings — no page error was raised in any of the driven runs; every landing rendered its own text
- [x] Network clean — no unexpected 4xx/5xx on the feature's pages — the only non-200s seen were the intended 307 redirects, read from the `location` header

## 6. Regression

- [x] The pages nearest the change still work (list the ones checked) — `/login` (both routes), `/adopter-update` (a real adopter still lands there and sees its own resident), `/` open and locked, `/adopt`, `/r/R-0001`
- [x] Any shared file touched (`NavLinks.tsx`, `manual/en.ts`, shared libs) checked from a second, unrelated page — **by loading that page, not by reading the file**. Reading proves only that you did not edit it; loading proves the value it still supplies at runtime is the one the other page expects. The weaker reading is the tempting one
- [x] Nothing merged from `main` during `sync` was broken by this branch — the full unit suite passed (1651 tests)

## 7. Documentation

- [x] Backlog item ticked in `docs/backlog.md` **on this branch** (follow-ups go on the `backlog` branch instead) — `#lkany` ticked with its three tasks; `#rqoth.t5` ticked and the story left open with its four remaining tasks
- [x] Non-obvious design choices added as a new file in `docs/decisions/` (`<date>-<slug>.md`) — `docs/decisions/2026-12-17-signin-landing.md`, which carries the answer to fault 1 and the measurements behind it
- [x] `README.md` still accurate — it says nothing about where a sign-in lands
- [x] **Release notes.** Would a shelter user notice this change, **or would an Admin or a product administrator notice something appear, move or disappear** (a tile, a page, a setting, a screen under Settings or Platform)? Answering only for shelter users is how `0.47.5` shipped with `unreleased` empty after eleven streams, while it deleted a page an Admin had used that day: every `n/a` was right about shelter users and wrong about Admin. A change only Admin sees gets a note too, written `{ text: "…", admin: true }`, which shows to Admin only on `/releases` and needs no card, because Admin holds none (`docs/decisions/2026-11-03-release-note-admin-flag.md`; the type is in `src/lib/releases.ts`). If so, `unreleased` in `src/lib/releases.ts` has a line for it, **in this PR**, written for a shelter user and not as a commit message. If not, `n/a: <why nobody would notice>`: a refactor, a script, a fix to something no user reached. The checker holds this line to the diff. A tick fails if `unreleased` gained no line. A PR touching `src/app/`, `src/components/`, `src/lib/manual/`, `src/lib/i18n/` or `worker/` fails if this line is missing, and its `n/a` reason is printed for the reviewer. An empty `unreleased` looks exactly like "nothing visible shipped", so this line is the only place that difference gets written down. **Do not tick while this PR's own decision file, README or backlog note records a step still outstanding before a user could see it (a deploy, a hand-edited file on the Pi, a setting).** A note promises the user it works now; a tick that only means "the code is in" sent #518's false note to every admin (decisions, 2026-10-11). Write `n/a: <the outstanding step>` and put the note in the PR that closes the step A PR that touches nothing but `docs/test-plans/` (a sign-off recorded after merge) has a tick checked against the merge that introduced the plan instead, so leave the feature's tick as it was. **And who is it for?** If the note is about a page only some roles can open (anything under Settings, an admin page), write it as `{ text: "…", cards: [...] }` naming the card (a `CardKey` from `src/lib/permissions/cards.ts`) that opens it, because a plain string is shown to every live role, including ones who cannot open the page. A card-tagged note is shown to whoever holds one of its cards and always to Admin; a tag whose cards nobody recognises shows to everyone rather than hiding. **Do not tag a new note with `roles`**: that older form is in Lanna's own role keys, which a shelter may rename, so it is closed to new notes (history keeps the tags it has: `docs/decisions/2026-10-26-release-notes-by-card.md`). You know the audience; the release manager can only guess from the wording. The checker warns, and never fails, on an untagged note that names an admin-only place and on a new note tagged `roles` (a wrong tag hides a note from the people it is for, which is worse). The checker finds this line by its bold **Release notes.** label, so keep the label as it is
- [x] Commit messages say why, not just what
- [x] **Claims in commit messages and `docs/decisions.md` were measured, not reasoned.** No gate reads prose: `typecheck`, `lint`, `build` and this checklist all pass with a confidently wrong explanation in the commit that ships the fix, and the wrong explanation is what the next person inherits. Worth real attention on timezone, concurrency and floating-point work, where intuition is unusually unreliable and a plausible story is easy to tell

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

- [ ] deferred: production release manager — Tested SHA recorded in the header, and it is the tip of `main` at deploy time
- [ ] deferred: production release manager — Deployed SHA matches the tested SHA — `deploy.mjs` prints both the target project and the short SHA; read that line, do not assume it

### On the deployed build

- [ ] deferred: production release manager — Deployed to test: `npm run deploy:test`
- [ ] deferred: production release manager — Smoke-tested on `test.lannacare.org` — the happy path works on the deployed Workers build, not just `next dev`
- [ ] deferred: production release manager — **Timezone-sensitive behaviour proved, not observed at a convenient hour.** Workers run in UTC wherever they are, so anything deriving "today" is wrong for part of every day in Thailand. That is two separate claims and they need different checks:
  - *Does the logic handle the boundary?* Where the code lets an instant be injected, assert it rather than waiting for the clock: run the **real exported** function against fixed instants — both sides of 17:00Z, the 00:00 and 06:59 Thai ends of the broken window, month-end, year-end, a leap day — and then the same suite under `TZ=UTC`, which is the Workers case. Deterministic, and it does not depend on what hour you happened to be testing. Prefer this where it is available, and never re-type the logic into the test; a copy proves only that the copy works
  - *Does the deployed build behave as the source does?* A different claim, and only `test.lannacare.org` answers it — during 00:00–07:00 Thai, when the two dates differ. If you cannot be there at that hour, put it in **Left for manual verification** rather than ticking it
- [ ] deferred: production release manager — **For a boundary or banding change, the assertions cover both edges of the band and both sides of the boundary — not only the case the bug report named.** A bug report names the case that was *noticed*, which is rarely the case that *discriminates*, so a test written faithfully from the report can pass while the fault survives. This is not hypothetical: `dueState()` was reported as "a job due today reads as not yet overdue", but due-today behaves identically under both clocks and does not move at all; the cases that moved were due-yesterday and the far end of the due-soon band. Applies to any threshold, rounding rule, retry window, pagination limit or permission cutoff, not only to dates
- [ ] deferred: production release manager — **Evidence pasted into this plan is the tool's actual output, unedited.** A hand-maintained table of results is prose about a measurement rather than the measurement, and it drifts from the run without anyone noticing — which is precisely what the evidence was there to prevent. Regenerate it; do not tidy it
- [ ] deferred: production release manager — Public pages (`/`, `/adopt`, `/our-work`, `/donate`) re-checked after a cache purge or a 10-minute wait — anonymous GETs are edge-cached per data centre, so a stale page can look like a defect that isn't one, or hide one that is

### Deploy safety

- [ ] deferred: production release manager — `deploy: production → Supabase project <ref>` line read and the ref **matches production**. `scripts/lib/env.mjs` resolves shell over `.env.deploy.production` over `.env.local`, so a stray exported `NEXT_PUBLIC_SUPABASE_URL` silently builds production against dev and nothing errors
- [ ] deferred: production release manager — `strip-baked-env: removed N env var(s) from the Worker bundle` seen in the deploy output — without it the bundle still carries a snapshot of `.env.local`, shipping dev credentials as silent fallbacks
- [ ] deferred: production release manager — Any new secret/env var exists in the production Cloudflare environment

### Migration ordering — *skip if no migration*

- [ ] deferred: production release manager — **Does this PR contain both a migration and code that reads it?** If yes, the production apply must happen *before* the deploy, and that ordering is written into the apply plan below. (PR #53 shipped both together; `main` briefly carried code selecting columns production did not have.)
- [ ] deferred: production release manager — `node scripts/apply-migrations.mjs --env production --dry-run` run and clean — it executes the real DDL inside `begin…rollback` against production's actual schema, which has drifted from dev
- [ ] deferred: production release manager — For a **destructive or rewriting** migration only: a production backup exists and is fresh. (Additive nullable columns do not need this gate. The README restore recipe **has** been exercised three times — `#q2vp7` locally, `#xa1jk` into a real Supabase project with a sign-in on 2026-10-19, `#rg7pv` into UAT's own project on 2026-11-09 — so what this line asks for is a fresh backup, not confidence in an unproven recipe. `docs/decisions/2026-11-09-restore-risk-settled.md`.)
- [ ] deferred: production release manager — Apply plan stated: which file, which project, and whether it runs before or after the deploy

### Rollback

- [ ] deferred: production release manager — Rollback position stated, **including what it does not cover**. Production is served by the Pi, so the rollback is `./scripts/pi/deploy-pi.sh --ref <sha>` there (a rebuild); `npx wrangler rollback --env production` reverts only the Worker fallback. Neither reverts migrations. Purely additive schema is safe to leave; anything else needs its own down-migration before "rollback available" is a true statement

## Defects found

| # | Severity | What | Status (fixed / accepted / deferred to backlog) |
|---|---|---|---|
| 1 | High | The adopter contacts lookup escaped no wildcards, so an address containing `_`, `%` or `*` matched OTHER people's contact rows and the scope carried THEIR residents — a login could have posted updates about a stranger's animal | fixed (`likeLiteral()`); reproduced end to end before the fix and re-measured after |
| 2 | Medium | A bare contacts match was an adopter scope, so any staff member, vet, vendor or donor waiting for access was sent to "Send us news" | fixed (the scope now needs a resident) |
| 3 | Medium | A role-less login was signed out with a refusal and never learned it had asked for anything | fixed (`/access-requested`) |
| 4 | Medium | The locked website was locked against signed-out visitors only | fixed (the gate asks `entersApp()`, in the proxy and in `showsLockedLanding()`) |
| 5 | Low | `error=expired` was set for a signed-in login turned away by the locked-site gate, which is not true of its session | fixed in the same condition |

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
| 1 | The Thai wording of the five new strings reads naturally (`accessRequested`: `pageTitle`/`body`, `elsewhereTitle`/`elsewhereBody`, `withdrawnTitle`/`withdrawnBody`) | `src/lib/i18n/dictionaries/th.ts`, or the page with the language toggle set to Thai |
| 2 | `/access-requested` at phone width (375px) — it was driven at 1024x768 only | sign in with an account that has no role |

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

Automated checks by: Claude  Date: 2026-12-17

### Manual verification

<!-- guidance:start -->
The items in **Left for manual verification** above. Signed by the person who
looked. Claude never signs this line on someone else's behalf, unless that person
has looked and explicitly asks in chat; the line then says so, e.g. `<name> —
confirmed in chat; line written by Claude at their request  Date: <yyyy-mm-dd>`.
Three valid states:

- `<name>  Date: <yyyy-mm-dd>` — a person looked. The date is required here.
- `n/a: <reason>` — there was nothing to look at.
- `pending: <what is outstanding>` — the work is done and something genuinely
  needs a person who has not got to it yet. **This does not fail the check**
  (changed 2026-09-24): it is the normal state for most of a PR's life, and a
  check that is permanently red is one people learn to filter. The checker prints
  *awaiting manual verification: <what>* and exits 0, so the outstanding item is
  on the record without drowning the signal. What still fails is a plan that is
  missing, incomplete or self-contradictory. Use `pending:` rather than reaching
  for `n/a` — green is no longer something you have to buy, and an `n/a` over a
  real outstanding item is a false assurance about the one thing you could not
  verify. **Nothing ships on a `pending:`** — the release manager's pre-deploy
  pass is what holds that line, not CI.

`n/a:` and `pending:` take **no `Date:` segment** — there is no date to record, so
write the line and stop. A trailing `Date: —` is accepted too, since existing
plans use it. A bare *name* with no date is still rejected, which is what stops an
empty signature quietly passing.
<!-- guidance:end -->

A red `test-plan` that says what it is waiting for is a red people act on. An
illegible one is a red people learn to ignore.

- [ ] pending: two rows are listed for a person below. The manual list above is empty, or every item in it was checked by a person. **If the list is empty, whoever filled the plan may tick this** and write `n/a: <reason>` on the signature below — there is nothing for a person to look at, so nothing is being signed for. If the list is not empty, only the person who looked may tick it

Manual verification by: pending: the Thai wording of the new page, and the page at phone width

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [x] Checklist pasted into the PR
- [ ] Handed to the production release manager — pending: at the next release cut

Result: pass

Release manager acknowledgement: pending: at the next release cut
