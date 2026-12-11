# Feature test plan


---

## Header

| | |
|---|---|
| Feature | Backlog manager handover, edition `7` |
| Backlog item | none — a handover is not backlog work (`CLAUDE.md`, "Every PR merges on green") |
| Branch / worktree | claude/backlog-handover-7 @ C:/Development/Animal_Shelter_backlog-handover-7 |
| Dev server | not started — documents only |
| PR | filled in at `gh pr create` |
| Tested by / date | Claude (backlog manager session), 2026-12-11 |
| Carries a migration? | no |
| Tested at SHA | the branch tip at `gh pr create` |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for
- [x] Files/areas touched listed (routes, `worker/`, `supabase/migrations/`, shared libs)
- [ ] Cards affected identified (the cards whose behaviour changes; who holds them today is labelled context only), plus whether admin and the signed-out public are affected — n/a: no card, route or guard is touched; the change is one document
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
- [ ] `node scripts/gates.mjs` run, and its closing lines pasted below exactly as it printed them — n/a: all four gates SKIPPED on a docs-only diff, which is what CI's check job does too, so there is no exit code to read; the run's own output is in the fenced block below — n/a: `gates.mjs` skipped all four on a docs-only diff, exactly as CI's check job does; its closing lines are pasted below
- [ ] CI green on the PR (runs the same four gates, among its other checks). **This one cannot be true in the commit that creates the PR**, so write it `n/a: not yet — the PR does not exist at this commit` and **leave it there.** Changed 2026-10-20: ticking it in a follow-up commit used to be the rule, and that commit **invalidated its own evidence** — a new HEAD means a new run, so every PR in this repository paid two full CI cycles to transcribe a result GitHub already records permanently against the commit. A tick here attests to nothing a reader can check better by looking at the PR. **What must still happen, and is a merge step rather than a checklist line: before merging, read the run for your current HEAD (`gh run view <id> --json status,conclusion,headSha`) and confirm its `headSha` matches.** Merging on an older run's strength merges a commit whose CI never finished. **Do not pre-tick this line either** — a green you have not seen is the exact failure this checklist exists to prevent — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data — *skip if no migration*

Per `CLAUDE.md`, schema lands as its own PR before the feature.

- [ ] Migration number is one above the highest on `main`, and no other in-flight branch carries one — n/a: documents only — this PR changes `docs/backlog-handover.md` and adds this plan, and touches no code, schema, route or string
- [ ] `node scripts/apply-migrations.mjs --status` reviewed before applying — n/a: documents only — this PR changes `docs/backlog-handover.md` and adds this plan, and touches no code, schema, route or string
- [ ] `node scripts/apply-migrations.mjs --dry-run` reviewed — n/a: documents only — this PR changes `docs/backlog-handover.md` and adds this plan, and touches no code, schema, route or string
- [ ] Applied to **dev** (`qxkmhwybjggxvsfxsxbd`) and recorded in `schema_migrations` — n/a: documents only — this PR changes `docs/backlog-handover.md` and adds this plan, and touches no code, schema, route or string
- [ ] File is re-runnable (`if not exists` / `or replace` / `drop … if exists`) — n/a: documents only — this PR changes `docs/backlog-handover.md` and adds this plan, and touches no code, schema, route or string
- [ ] Existing rows still read correctly after the change (checked against real dev data) — n/a: documents only — this PR changes `docs/backlog-handover.md` and adds this plan, and touches no code, schema, route or string
- [ ] **Constraints and defaults exercised against real rows** in a `begin; … rollback;` harness — the `do $$ … $$` block CLAUDE.md describes under "Database migrations", whose `raise exception` assertions surface as errors. Say what was asserted, not merely that it ran: typically that checks reject invalid values, that `null` means "not set" rather than zero, that values round-trip at full precision, and that nothing was silently back-filled. This is usually the most valuable single thing done to a migration, and it signs under **Automated checks** — it is scripted and repeatable, not a person looking at a screen — n/a: documents only — this PR changes `docs/backlog-handover.md` and adds this plan, and touches no code, schema, route or string
- [ ] Down-migration written, or the reason one is not needed is stated — n/a: documents only — this PR changes `docs/backlog-handover.md` and adds this plan, and touches no code, schema, route or string
- [ ] Production apply plan stated for the release manager (which file, which project, when) — n/a: documents only — this PR changes `docs/backlog-handover.md` and adds this plan, and touches no code, schema, route or string

## 4. Functional checks

- [ ] Happy path works end to end — n/a: documents only — this PR changes `docs/backlog-handover.md` and adds this plan, and touches no code, schema, route or string
- [ ] Data persists — reload the page and the change is still there — n/a: documents only — this PR changes `docs/backlog-handover.md` and adds this plan, and touches no code, schema, route or string
- [ ] Create / edit / delete all exercised (whichever the feature has) — n/a: documents only — this PR changes `docs/backlog-handover.md` and adds this plan, and touches no code, schema, route or string
- [ ] Empty state renders sensibly (no rows yet) — n/a: documents only — this PR changes `docs/backlog-handover.md` and adds this plan, and touches no code, schema, route or string
- [ ] Invalid input is rejected with a readable message, not a crash — n/a: documents only — this PR changes `docs/backlog-handover.md` and adds this plan, and touches no code, schema, route or string
- [ ] Boundary cases checked (long text, zero, negative, missing optional fields, dates) — n/a: documents only — this PR changes `docs/backlog-handover.md` and adds this plan, and touches no code, schema, route or string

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
| admin | | | |
| exactly `<card key>` | | | |
| exactly `<card key>` | | | |
| signed out | | | |

- [ ] Every login above tested — n/a: documents only — this PR changes `docs/backlog-handover.md` and adds this plan, and touches no code, schema, route or string
- [ ] A login that should not have access is blocked server-side (hitting the URL directly fails) — n/a: documents only — this PR changes `docs/backlog-handover.md` and adds this plan, and touches no code, schema, route or string

## 5. Cross-cutting

- [ ] Nav entry correct (`src/app/NavLinks.tsx`) — appears for the right cards, no dead links — n/a: documents only — this PR changes `docs/backlog-handover.md` and adds this plan, and touches no code, schema, route or string
- [ ] Manual updated (`src/lib/manual/en.ts`) and the topic reads correctly at `/manual` — n/a: documents only — this PR changes `docs/backlog-handover.md` and adds this plan, and touches no code, schema, route or string
- [ ] Translatable strings go through the translation path, checked at `/management/translations` — n/a: documents only — this PR changes `docs/backlog-handover.md` and adds this plan, and touches no code, schema, route or string
- [ ] Mobile viewport (375px) — no overflow, controls reachable — n/a: documents only — this PR changes `docs/backlog-handover.md` and adds this plan, and touches no code, schema, route or string
- [ ] Browser console clean — no errors or React warnings — n/a: documents only — this PR changes `docs/backlog-handover.md` and adds this plan, and touches no code, schema, route or string
- [ ] Network clean — no unexpected 4xx/5xx on the feature's pages — n/a: documents only — this PR changes `docs/backlog-handover.md` and adds this plan, and touches no code, schema, route or string

## 6. Regression

- [ ] The pages nearest the change still work (list the ones checked) — n/a: documents only — this PR changes `docs/backlog-handover.md` and adds this plan, and touches no code, schema, route or string
- [ ] Any shared file touched (`NavLinks.tsx`, `manual/en.ts`, shared libs) checked from a second, unrelated page — **by loading that page, not by reading the file**. Reading proves only that you did not edit it; loading proves the value it still supplies at runtime is the one the other page expects. The weaker reading is the tempting one — n/a: documents only — this PR changes `docs/backlog-handover.md` and adds this plan, and touches no code, schema, route or string
- [ ] Nothing merged from `main` during `sync` was broken by this branch — n/a: documents only — this PR changes `docs/backlog-handover.md` and adds this plan, and touches no code, schema, route or string

## 7. Documentation

- [ ] Backlog item ticked in `docs/backlog.md` **on this branch** (follow-ups go on the `backlog` branch instead) — n/a: a handover closes no backlog item
- [ ] Non-obvious design choices added as a new file in `docs/decisions/` (`<date>-<slug>.md`) — n/a: no design choice; the document records what went wrong this round
- [x] `README.md` still accurate
- [ ] **Release notes.** Would a shelter user notice this change, **or would an Admin or a product administrator notice something appear, move or disappear** (a tile, a page, a setting, a screen under Settings or Platform)? Answering only for shelter users is how `0.47.5` shipped with `unreleased` empty after eleven streams, while it deleted a page an Admin had used that day: every `n/a` was right about shelter users and wrong about Admin. A change only Admin sees gets a note too, written `{ text: "…", admin: true }`, which shows to Admin only on `/releases` and needs no card, because Admin holds none (`docs/decisions/2026-11-03-release-note-admin-flag.md`; the type is in `src/lib/releases.ts`). If so, `unreleased` in `src/lib/releases.ts` has a line for it, **in this PR**, written for a shelter user and not as a commit message. If not, `n/a: <why nobody would notice>`: a refactor, a script, a fix to something no user reached. The checker holds this line to the diff. A tick fails if `unreleased` gained no line. A PR touching `src/app/`, `src/components/`, `src/lib/manual/`, `src/lib/i18n/` or `worker/` fails if this line is missing, and its `n/a` reason is printed for the reviewer. An empty `unreleased` looks exactly like "nothing visible shipped", so this line is the only place that difference gets written down. **Do not tick while this PR's own decision file, README or backlog note records a step still outstanding before a user could see it (a deploy, a hand-edited file on the Pi, a setting).** A note promises the user it works now; a tick that only means "the code is in" sent #518's false note to every admin (decisions, 2026-10-11). Write `n/a: <the outstanding step>` and put the note in the PR that closes the step A PR that touches nothing but `docs/test-plans/` (a sign-off recorded after merge) has a tick checked against the merge that introduced the plan instead, so leave the feature's tick as it was. **And who is it for?** If the note is about a page only some roles can open (anything under Settings, an admin page), write it as `{ text: "…", cards: [...] }` naming the card (a `CardKey` from `src/lib/permissions/cards.ts`) that opens it, because a plain string is shown to every live role, including ones who cannot open the page. A card-tagged note is shown to whoever holds one of its cards and always to Admin; a tag whose cards nobody recognises shows to everyone rather than hiding. **Do not tag a new note with `roles`**: that older form is in Lanna's own role keys, which a shelter may rename, so it is closed to new notes (history keeps the tags it has: `docs/decisions/2026-10-26-release-notes-by-card.md`). You know the audience; the release manager can only guess from the wording. The checker warns, and never fails, on an untagged note that names an admin-only place and on a new note tagged `roles` (a wrong tag hides a note from the people it is for, which is worse). The checker finds this line by its bold **Release notes.** label, so keep the label as it is — n/a: a handover document is read by one chat; no shelter user, Admin or product administrator sees anything appear, move or disappear
- [x] Commit messages say why, not just what
- [ ] **Claims in commit messages and `docs/decisions.md` were measured, not reasoned.** No gate reads prose: `typecheck`, `lint`, `build` and this checklist all pass with a confidently wrong explanation in the commit that ships the fix, and the wrong explanation is what the next person inherits. Worth real attention on timezone, concurrency and floating-point work, where intuition is unusually unreliable and a plausible story is easy to tell — n/a: the claims in this document are quotes from Lutan, commands in this repository, and counts read this session; no reasoning about timezones, concurrency or floating point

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

- [ ] Tested SHA recorded in the header, and it is the tip of `main` at deploy time — n/a: documents only — this PR changes `docs/backlog-handover.md` and adds this plan, and touches no code, schema, route or string
- [ ] Deployed SHA matches the tested SHA — `deploy.mjs` prints both the target project and the short SHA; read that line, do not assume it — n/a: documents only — this PR changes `docs/backlog-handover.md` and adds this plan, and touches no code, schema, route or string

### On the deployed build

- [ ] Deployed to test: `npm run deploy:test` — n/a: documents only — this PR changes `docs/backlog-handover.md` and adds this plan, and touches no code, schema, route or string
- [ ] Smoke-tested on `test.lannacare.org` — the happy path works on the deployed Workers build, not just `next dev` — n/a: documents only — this PR changes `docs/backlog-handover.md` and adds this plan, and touches no code, schema, route or string
- [ ] **Timezone-sensitive behaviour proved, not observed at a convenient hour.** Workers run in UTC wherever they are, so anything deriving "today" is wrong for part of every day in Thailand. That is two separate claims and they need different checks: — n/a: documents only — this PR changes `docs/backlog-handover.md` and adds this plan, and touches no code, schema, route or string
  - *Does the logic handle the boundary?* Where the code lets an instant be injected, assert it rather than waiting for the clock: run the **real exported** function against fixed instants — both sides of 17:00Z, the 00:00 and 06:59 Thai ends of the broken window, month-end, year-end, a leap day — and then the same suite under `TZ=UTC`, which is the Workers case. Deterministic, and it does not depend on what hour you happened to be testing. Prefer this where it is available, and never re-type the logic into the test; a copy proves only that the copy works
  - *Does the deployed build behave as the source does?* A different claim, and only `test.lannacare.org` answers it — during 00:00–07:00 Thai, when the two dates differ. If you cannot be there at that hour, put it in **Left for manual verification** rather than ticking it
- [ ] **For a boundary or banding change, the assertions cover both edges of the band and both sides of the boundary — not only the case the bug report named.** A bug report names the case that was *noticed*, which is rarely the case that *discriminates*, so a test written faithfully from the report can pass while the fault survives. This is not hypothetical: `dueState()` was reported as "a job due today reads as not yet overdue", but due-today behaves identically under both clocks and does not move at all; the cases that moved were due-yesterday and the far end of the due-soon band. Applies to any threshold, rounding rule, retry window, pagination limit or permission cutoff, not only to dates — n/a: documents only — this PR changes `docs/backlog-handover.md` and adds this plan, and touches no code, schema, route or string
- [ ] **Evidence pasted into this plan is the tool's actual output, unedited.** A hand-maintained table of results is prose about a measurement rather than the measurement, and it drifts from the run without anyone noticing — which is precisely what the evidence was there to prevent. Regenerate it; do not tidy it — n/a: documents only — this PR changes `docs/backlog-handover.md` and adds this plan, and touches no code, schema, route or string
- [ ] Public pages (`/`, `/adopt`, `/our-work`, `/donate`) re-checked after a cache purge or a 10-minute wait — anonymous GETs are edge-cached per data centre, so a stale page can look like a defect that isn't one, or hide one that is — n/a: documents only — this PR changes `docs/backlog-handover.md` and adds this plan, and touches no code, schema, route or string

### Deploy safety

- [ ] `deploy: production → Supabase project <ref>` line read and the ref **matches production**. `scripts/lib/env.mjs` resolves shell over `.env.deploy.production` over `.env.local`, so a stray exported `NEXT_PUBLIC_SUPABASE_URL` silently builds production against dev and nothing errors — n/a: documents only — this PR changes `docs/backlog-handover.md` and adds this plan, and touches no code, schema, route or string
- [ ] `strip-baked-env: removed N env var(s) from the Worker bundle` seen in the deploy output — without it the bundle still carries a snapshot of `.env.local`, shipping dev credentials as silent fallbacks — n/a: documents only — this PR changes `docs/backlog-handover.md` and adds this plan, and touches no code, schema, route or string
- [ ] Any new secret/env var exists in the production Cloudflare environment — n/a: documents only — this PR changes `docs/backlog-handover.md` and adds this plan, and touches no code, schema, route or string

### Migration ordering — *skip if no migration*

- [ ] **Does this PR contain both a migration and code that reads it?** If yes, the production apply must happen *before* the deploy, and that ordering is written into the apply plan below. (PR #53 shipped both together; `main` briefly carried code selecting columns production did not have.) — n/a: documents only — this PR changes `docs/backlog-handover.md` and adds this plan, and touches no code, schema, route or string
- [ ] `node scripts/apply-migrations.mjs --env production --dry-run` run and clean — it executes the real DDL inside `begin…rollback` against production's actual schema, which has drifted from dev — n/a: documents only — this PR changes `docs/backlog-handover.md` and adds this plan, and touches no code, schema, route or string
- [ ] For a **destructive or rewriting** migration only: a production backup exists and is fresh. (Additive nullable columns do not need this gate. The README restore recipe **has** been exercised three times — `#q2vp7` locally, `#xa1jk` into a real Supabase project with a sign-in on 2026-10-19, `#rg7pv` into UAT's own project on 2026-11-09 — so what this line asks for is a fresh backup, not confidence in an unproven recipe. `docs/decisions/2026-11-09-restore-risk-settled.md`.) — n/a: documents only — this PR changes `docs/backlog-handover.md` and adds this plan, and touches no code, schema, route or string
- [ ] Apply plan stated: which file, which project, and whether it runs before or after the deploy — n/a: documents only — this PR changes `docs/backlog-handover.md` and adds this plan, and touches no code, schema, route or string

### Rollback

- [ ] Rollback position stated, **including what it does not cover**. Production is served by the Pi, so the rollback is `./scripts/pi/deploy-pi.sh --ref <sha>` there (a rebuild); `npx wrangler rollback --env production` reverts only the Worker fallback. Neither reverts migrations. Purely additive schema is safe to leave; anything else needs its own down-migration before "rollback available" is a true statement — n/a: documents only — this PR changes `docs/backlog-handover.md` and adds this plan, and touches no code, schema, route or string

```
=== gates: typecheck SKIPPED — only documents changed (CI's check job skips a docs-only diff too) (--all forces it)

=== gates: lint SKIPPED — only documents changed (CI's check job skips a docs-only diff too) (--all forces it)

=== gates: test SKIPPED — only documents changed (CI's check job skips a docs-only diff too) (--all forces it)

=== gates: build SKIPPED — only documents changed (CI's check job skips a docs-only diff too) (--all forces it)

gates: typecheck=skipped lint=skipped test=skipped build=skipped
```

## Defects found

None. The document itself records this round's defects, which are in the backlog manager's work rather than in the product.


| # | Severity | What | Status (fixed / accepted / deferred to backlog) |
|---|---|---|---|
| | | | |

## Left for manual verification

Nothing. A handover document has no runtime behaviour for a person to look at.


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
| | | |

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

Automated checks by: Claude (backlog manager session)  Date: 2026-12-11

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

- [x] The manual list above is empty, or every item in it was checked by a person. **If the list is empty, whoever filled the plan may tick this** and write `n/a: <reason>` on the signature below — there is nothing for a person to look at, so nothing is being signed for. If the list is not empty, only the person who looked may tick it

Manual verification by: n/a: nothing to look at — one document, no runtime behaviour, and the Left-for-manual-verification list is empty  Date: 2026-12-11

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [ ] Checklist pasted into the PR — pending: pasted when the PR is opened
- [ ] Handed to the production release manager — n/a: nothing to release; a handover ships no user-visible change and no deploy

Result: pass

**Automated checks by:** Claude (backlog manager session), 2026-12-11 — `gates.mjs` run, output pasted above unedited.

**Manual verification by:** n/a: nothing to look at — the change is one document and the Left-for-manual-verification list is empty.

Release manager acknowledgement: n/a: a handover ships nothing and is not part of a release  Date: 2026-12-11
