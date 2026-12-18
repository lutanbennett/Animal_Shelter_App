# Feature test plan: rqoth-schema


---

## Header

| | |
|---|---|
| Feature | Schema half of a second-shelter request: `shelter_access_requests` |
| Backlog item | `docs/backlog.md` → #rqoth t6 |
| Branch / worktree | `claude/rqoth-schema` @ `C:\Development\Animal_Shelter_rqoth-schema` |
| Dev server | not started: no UI surface |
| PR | pending: number known once opened |
| Tested by / date | Claude / 2026-12-18 |
| Carries a migration? | yes: `0567_shelter_access_requests.sql` |
| Tested at SHA | `e1c29bb02` |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for — one new service-role-only table, as the spec says
- [x] Files/areas touched listed (routes, `worker/`, `supabase/migrations/`, shared libs) — 0567 migration, harness, decision file, registry entry, `worker/uat-refresh-plan.mjs`, backlog-tasks
- [x] Cards affected identified (the cards whose behaviour changes; who holds them today is labelled context only), plus whether admin and the signed-out public are affected — none: no card, no code reads it yet; admin and signed-out unaffected
- [x] Anything explicitly **out of scope** written down, so the release manager is not surprised — the app half (t3), `src/`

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

- [x] `node scripts/worktree.mjs sync` — `origin/main` merged in cleanly — merged clean
- [x] `node scripts/gates.mjs` all four exit 0:

```
=== gates: typecheck exited 0 after 17s
=== gates: lint exited 0 after 174s
=== gates: test exited 0 after 110s
=== gates: build exited 0 after 90s
gates: typecheck=0 lint=0 test=0 build=0
```
- [ ] CI green on the PR (runs the same four gates, among its other checks). **This on — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data — *skip if no migration*

Per `CLAUDE.md`, schema lands as its own PR before the feature.

- [x] Migration number is one above the highest on `main`, and no other in-flight branch carries one — 0567 against highest 0566, `check-migration-numbers --base origin/main` ok
- [x] `node scripts/apply-migrations.mjs --status` reviewed before applying — 567 applied, 1 pending before apply
- [x] `node scripts/apply-migrations.mjs --dry-run` reviewed — ok
- [x] Applied to **dev** (`qxkmhwybjggxvsfxsxbd`) and recorded in `schema_migrations` — applied; the `definer_all` block was then run on dev by hand and added to the file, same statements
- [x] File is re-runnable (`if not exists` / `or replace` / `drop … if exists`) — if not exists / drop policy if exists
- [x] Existing rows still read correctly after the change (checked against real dev data) — new table, nothing existing touched
- [x] **Constraints and defaults exercised against real rows** in a `begin; … rollback;` harness — the `do $$ … $$` block CLAUDE.md describes under "Database migrations", whose `raise exception` assertions surface as errors. Say what was asserted, not merely that it ran: typically that checks reject invalid values, that `null` means "not set" rather than zero, that values round-trip at full precision, and that nothing was silently back-filled. This is usually the most valuable single thing done to a migration, and it signs under **Automated checks** — it is scripted and repeatable, not a person looking at a screen — `supabase/harness/0567_shelter_access_requests_harness.sql`, with role, `request.jwt.claims` and x-shelter-id set: authenticated at both shelters and anon are refused select and insert (insufficient_privilege); a service-side row exists; a duplicate (user, shelter) pair is refused. Result: HARNESS PASSED. NOT proved: a card-holder reading it, because by the spec no client role may
- [x] Down-migration written, or the reason one is not needed is stated — not needed: drop the table, nothing reads it
- [x] Production apply plan stated for the release manager (which file, which project, when) — `0567` on `dbkodyyxxhtygxcxmfcu` with the next release, any time

## 4. Functional checks

- [ ] Happy path works end to end — n/a: no UI surface, schema only
- [ ] Data persists — reload the page and the change is still there — n/a: no UI surface, schema only
- [ ] Create / edit / delete all exercised (whichever the feature has) — n/a: no UI surface, schema only
- [ ] Empty state renders sensibly (no rows yet) — n/a: no UI surface, schema only
- [ ] Invalid input is rejected with a readable message, not a crash — n/a: no UI surface, schema only
- [ ] Boundary cases checked (long text, zero, negative, missing optional fields, date — n/a: no UI surface, schema only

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
| admin | n/a | n/a: no UI | n/a |
| any card | table | refused (grants): proved in the harness | pass |
| any card | table | refused (grants): proved in the harness | pass |
| signed out | table | refused: proved in the harness (anon) | pass |

- [ ] Every login above tested — n/a: no UI surface, schema only
- [ ] A login that should not have access is blocked server-side (hitting the URL dire — n/a: no UI surface, schema only

## 5. Cross-cutting

- [ ] Nav entry correct (`src/app/NavLinks.tsx`) — appears for the right cards, no dea — n/a: no UI surface, schema only
- [ ] Manual updated (`src/lib/manual/en.ts`) and the topic reads correctly at `/manua — n/a: no UI surface, schema only
- [ ] Translatable strings go through the translation path, checked at `/management/tr — n/a: no UI surface, schema only
- [ ] Mobile viewport (375px) — no overflow, controls reachable — n/a: no UI surface, schema only
- [ ] Browser console clean — no errors or React warnings — n/a: no UI surface, schema only
- [ ] Network clean — no unexpected 4xx/5xx on the feature's pages — n/a: no UI surface, schema only

## 6. Regression

- [ ] The pages nearest the change still work (list the ones checked) — n/a: no UI surface, schema only
- [ ] Any shared file touched (`NavLinks.tsx`, `manual/en.ts`, shared libs) checked fr — n/a: no UI surface, schema only
- [ ] Nothing merged from `main` during `sync` was broken by this branch — n/a: no UI surface, schema only

## 7. Documentation

- [x] Backlog item ticked in `docs/backlog.md` **on this branch** (follow-ups go on the `backlog` branch instead) — t6 ticked in `docs/backlog-tasks.json` (the item stays open for t3, t7)
- [x] Non-obvious design choices added as a new file in `docs/decisions/` (`<date>-<slug>.md`) — spec appended to `docs/decisions/2026-12-18-second-shelter-request-shape.md`
- [x] `README.md` still accurate — unaffected
- [ ] **Release notes.** Would a shelter user notice this change, **or would an Admin  — n/a: no shelter user or Admin would notice; no screen reads the table
- [x] Commit messages say why, not just what — say why
- [x] **Claims in commit messages and `docs/decisions.md` were measured, not reasoned.** No gate reads prose: `typecheck`, `lint`, `build` and this checklist all pass with a confidently wrong explanation in the commit that ships the fix, and the wrong explanation is what the next person inherits. Worth real attention on timezone, concurrency and floating-point work, where intuition is unusually unreliable and a plausible story is easy to tell — harness result and check outputs were run, not reasoned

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

- [ ] Tested SHA recorded in the header, and it is the tip of `main` at deploy time — deferred: release manager at deploy
- [ ] Deployed SHA matches the tested SHA — deferred: release manager at deploy

### On the deployed build

- [ ] Deployed to test: `npm run deploy:test` — deferred: release manager at deploy
- [ ] Smoke-tested on `test.lannacare.org` — deferred: release manager at deploy
- [ ] **Timezone-sensitive behaviour proved, not observed at a convenient hour.** Workers run in — deferred: release manager at deploy
  - *Does the logic handle the boundary?* Where the code lets an instant be injected, assert it rather than waiting for the clock: run the **real exported** function against fixed instants — both sides of 17:00Z, the 00:00 and 06:59 Thai ends of the broken window, month-end, year-end, a leap day — and then the same suite under `TZ=UTC`, which is the Workers case. Deterministic, and it does not depend on what hour you happened to be testing. Prefer this where it is available, and never re-type the logic into the test; a copy proves only that the copy works
  - *Does the deployed build behave as the source does?* A different claim, and only `test.lannacare.org` answers it — during 00:00–07:00 Thai, when the two dates differ. If you cannot be there at that hour, put it in **Left for manual verification** rather than ticking it
- [ ] **For a boundary or banding change, the assertions cover both edges of the band and both s — deferred: release manager at deploy
- [ ] **Evidence pasted into this plan is the tool's actual output, unedited.** A hand-maintaine — deferred: release manager at deploy
- [ ] Public pages (`/`, `/adopt`, `/our-work`, `/donate`) re-checked after a cache purge or a 1 — deferred: release manager at deploy

### Deploy safety

- [ ] `deploy: production → Supabase project <ref>` line read and the ref **matches production** — deferred: release manager at deploy
- [ ] `strip-baked-env: removed N env var(s) from the Worker bundle` seen in the deploy output — deferred: release manager at deploy
- [ ] Any new secret/env var exists in the production Cloudflare environment — deferred: release manager at deploy

### Migration ordering — *skip if no migration*

- [ ] **Does this PR contain both a migration and code that reads it?** If yes, the production a — deferred: release manager at deploy
- [ ] `node scripts/apply-migrations.mjs --env production --dry-run` run and clean — deferred: release manager at deploy
- [ ] For a **destructive or rewriting** migration only: a production backup exists and is fresh — deferred: release manager at deploy
- [ ] Apply plan stated: which file, which project, and whether it runs before or after the depl — deferred: release manager at deploy

### Rollback

- [ ] Rollback position stated, **including what it does not cover**. Production is served by th — deferred: release manager at deploy

## Defects found

| # | Severity | What | Status |
|---|---|---|---|
| 1 | none | no defects | n/a |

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
| 1 | nothing for a person to look at | n/a |

## Sign-off

Two signatures, because they certify different things and neither covers the
other. A sign-off line that does not correspond to someone having actually
looked is worse than no sign-off, because it turns an unknown into a false
assurance.

### Automated and scripted checks

Gates, scripts, server-side behaviour, and any browser check that was actually
driven rather than assumed. Signed by whoever ran them — Claude may sign this.

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed — run
- [x] Nothing is ticked that was not actually executed — true

Automated checks by: Claude  Date: 2026-12-18

### Manual verification


A red `test-plan` that says what it is waiting for is a red people act on. An
illegible one is a red people learn to ignore.

- [x] The manual list above is empty, or every item in it was checked by a person. **If the list is empty, whoever filled the plan may tick this** and write `n/a: <reason>` on the signature below — there is nothing for a person to look at, so nothing is being signed for. If the list is not empty, only the person who looked may tick it — empty: nothing for a person to look at

Manual verification by: n/a: schema only, nothing to look at

### Result

- [x] Open defects are either fixed or explicitly accepted above — none
- [ ] Checklist pasted into the PR — n/a: pending release manager
- [ ] Handed to the production release manager — n/a: pending release manager

Result: pass

Release manager acknowledgement: pending: at release
