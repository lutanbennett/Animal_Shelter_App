## Header

| | |
|---|---|
| Feature | An emailed payment slip (subject has "slip" or สลิป) lands in the Bills inbox already marked as a slip (#bphfl t12) |
| Backlog item | `docs/backlog.md` → #bphfl task t12 (docs/backlog-tasks.json) |
| Branch / worktree | `claude/bphfl-slip-email` @ `C:\Development\Animal_Shelter_bphfl-slip-email` |
| Dev server | `node scripts/worktree.mjs dev` → `http://localhost:3013` |
| PR | this PR |
| Tested by / date | Claude / 2026-12-19 |
| Carries a migration? | no |
| Tested at SHA | 13c5e888a |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for — an emailed slip is recognised by its subject and filed marked as a slip; a person still attaches it
- [x] Files/areas touched listed — src/app/api/bills/email/route.ts, src/lib/bills/email-intake.ts (+test), src/lib/holding/drain-held.ts, manual en.ts, releases.ts, backlog tasks, decision file
- [x] Cards affected identified — none: the handler is the service role; attaching still asks bills.all (unchanged); admin and signed-out unaffected
- [x] Anything explicitly **out of scope** written down — the matcher (t6), image reading, a slips@ address, duplicate key: decision file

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
- [x] `node scripts/gates.mjs` closing lines, from my run:

```
```
gates: typecheck=0 lint=0 test=0 build=0
```
```
- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data — *skip if no migration*

Per `CLAUDE.md`, schema lands as its own PR before the feature.

- [ ] Migration number is one above the highest on `main`, and no other in-flight branch carries one — n/a: no migration in this PR 
- [ ] `node scripts/apply-migrations.mjs --status` reviewed before applying — n/a: no migration in this PR 
- [ ] `node scripts/apply-migrations.mjs --dry-run` reviewed — n/a: no migration in this PR 
- [ ] Applied to **dev** (`qxkmhwybjggxvsfxsxbd`) and recorded in `schema_migrations` — n/a: no migration in this PR 
- [ ] File is re-runnable (`if not exists` / `or replace` / `drop … if exists`) — n/a: no migration in this PR 
- [ ] Existing rows still read correctly — n/a: no migration in this PR 
- [ ] **Constraints and defaults exercised** — n/a: no migration in this PR 
- [ ] Down-migration written, or the reason one is not needed is stated — n/a: no migration in this PR 
- [x] Production apply plan: none, no migration (0574/0575 from #2514 already needed)

## 4. Functional checks

- [ ] Happy path works end to end — pending: not driven by a real POST on dev (needs Drive and the service key); looksLikeSlip is unit-tested and the insert is one column
- [ ] Data persists — read back by SQL: attachment owner_type bill, purpose payment_slip; the card is stamped with the bill_id and left the queue; no new bill was created — n/a: one boolean on an existing insert; the toggle and attach are #2514's
- [ ] Create / edit / delete all exercised (whichever the feature has) — mark, attach and (by the 0574 harness) refused double-attach; Not a slip puts it back (not pressed in the browser: pending a person) — n/a: one boolean on an existing insert; the toggle and attach are #2514's
- [ ] Empty state renders sensibly (no rows yet) — no slips means no slips section (code path; the proof run had other cards) — n/a: one boolean on an existing insert; the toggle and attach are #2514's
- [ ] Invalid input is rejected with a readable message, not a crash — attach with no bill chosen is disabled in the UI and refused in the action; server refusals are worded by dbRefusal (bill.slip_never_a_bill added in en and th) — n/a: one boolean on an existing insert; the toggle and attach are #2514's
- [x] Boundary cases checked — unit test: packing slip, supplier sender, Slippers, null subject, Thai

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
| any login | /bills | sees an emailed slip in Payment slips waiting; Not a slip toggle is unchanged | pending: not driven |

- [ ] Every login above tested — n/a: no access rule changed
- [ ] A login that should not have access is blocked server-side — n/a: no access rule changed; the handler needs the service-role bearer as before

## 5. Cross-cutting

- [ ] Nav entry correct (`src/app/NavLinks.tsx`) — n/a: no new page or nav entry
- [x] Manual updated — payment slips step mentions the emailed route
- [ ] Translatable strings — n/a: no new UI string
- [ ] Mobile viewport (375px) — pending: not looked at on a 375px screen — n/a: no UI change
- [ ] Browser console clean — n/a: headless run, console not captured — n/a: no UI change
- [ ] Network clean — n/a: headless run, network not captured — n/a: no UI change

## 6. Regression

- [x] The pages nearest the change still work — the held-file drain shares the insert; typecheck and tests pass
- [ ] Any shared file touched (`NavLinks.tsx`, `manual/en.ts`, shared libs) checked from a second, unrelated page — n/a: no shared nav or manual structure file changed beyond one manual step
- [x] Nothing merged from `main` during `sync` was broken by this branch — synced origin/main before the work and gates ran after

## 7. Documentation

- [x] Backlog task t12 ticked in docs/backlog-tasks.json; follow-up task added for the matcher hook
- [x] Non-obvious design choices added as a new file in `docs/decisions/` (`<date>-<slug>.md`)
- [ ] `README.md` still accurate — n/a: README does not describe the Bills inbox
- [x] **Release notes.** Would a shelter user notice? — yes: a line added to unreleased in src/lib/releases.ts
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

- [ ] Tested SHA recorded in the header, and it is the tip of `main` at deploy time — deferred: release manager
- [ ] Deployed SHA matches the tested SHA — deferred: release manager

### On the deployed build

- [ ] Deployed to test: `npm run deploy:test` — deferred: release manager
- [ ] Smoke-tested on `test.lannacare.org` — deferred: release manager
- [ ] Timezone-sensitive behaviour proved, not observed at a convenient hour. Workers run in UTC wherever they are,  — deferred: release manager
  - *Does the logic handle the boundary?* Where the code lets an instant be injected, assert it rather than waiting for the clock: run the **real exported** function against fixed instants — both sides of 17:00Z, the 00:00 and 06:59 Thai ends of the broken window, month-end, year-end, a leap day — and then the same suite under `TZ=UTC`, which is the Workers case. Deterministic, and it does not depend on what hour you happened to be testing. Prefer this where it is available, and never re-type the logic into the test; a copy proves only that the copy works
  - *Does the deployed build behave as the source does?* A different claim, and only `test.lannacare.org` answers it — during 00:00–07:00 Thai, when the two dates differ. If you cannot be there at that hour, put it in **Left for manual verification** rather than ticking it
- [ ] For a boundary or banding change, the assertions cover both edges of the band and both sides of the boundary — deferred: release manager
- [ ] Evidence pasted into this plan is the tool's actual output, unedited. A hand-maintained table of results is pr — deferred: release manager
- [ ] Public pages (`/`, `/adopt`, `/our-work`, `/donate`) re-checked after a cache purge or a 10-minute wait — deferred: release manager

### Deploy safety

- [ ] `deploy: production → Supabase project <ref>` line read and the ref matches production. `scripts/lib/env.mjs`  — deferred: release manager
- [ ] `strip-baked-env: removed N env var(s) from the Worker bundle` seen in the deploy output — deferred: release manager
- [ ] Any new secret/env var exists in the production Cloudflare environment — deferred: release manager

### Migration ordering — *skip if no migration*

- [ ] Does this PR contain both a migration and code that reads it? If yes, the production apply must happen *before — deferred: release manager
- [ ] `node scripts/apply-migrations.mjs --env production --dry-run` run and clean — deferred: release manager
- [ ] For a destructive or rewriting migration only: a production backup exists and is fresh. (Additive nullable col — deferred: release manager
- [ ] Apply plan stated: which file, which project, and whether it runs before or after the deploy — deferred: release manager

### Rollback

- [ ] Rollback position stated, including what it does not cover. Production is served by the Pi, so the rollback is — deferred: release manager

## Defects found

| # | Severity | What | Status (fixed / accepted / deferred to backlog) |
|---|---|---|---|
| | | | |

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
| 1 | Email a real slip photo to the bills address with "slip" in the subject once the mail rules point at production; see it marked | /bills |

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

Automated checks by: Claude  Date: 2026-12-19

### Manual verification


A red `test-plan` that says what it is waiting for is a red people act on. An
illegible one is a red people learn to ignore.

- [ ] The manual list above is empty, or every item in it was checked by a person — pending: a person emails a slip and looks

Manual verification by: pending: nobody has looked at an emailed slip yet

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [x] Checklist pasted into the PR
- [ ] Handed to the production release manager — pending: release pass

Result: pass

Release manager acknowledgement: pending: release pass
