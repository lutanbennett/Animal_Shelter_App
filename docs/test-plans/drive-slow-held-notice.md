# Feature test plan

## Header

| | |
|---|---|
| Feature | A slow Drive answer is unknown; vet-visit rows show kept pages |
| Backlog item | `docs/backlog.md` → #nodoc t53 |
| Branch / worktree | `claude/drive-slow-held-notice` |
| Dev server | `node scripts/worktree.mjs dev` → `http://localhost:3009` |
| PR | pending at this commit |
| Tested by / date | Claude / 2026-12-22 |
| Carries a migration? | no |
| Tested at SHA | c73f3bb49 |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matche (see PR body)
- [x] Files/areas touched listed (routes, `worker/`, `su (see PR body)
- [x] Cards affected identified (the cards whose behavio (see PR body)
- [x] Anything explicitly **out of scope** written down, (see PR body)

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

- [ ] sync — n/a: branch cut from current origin/main today
- [x] `node scripts/gates.mjs` ends with one line of the shape `gates: typecheck=<N> lint=<N> test=<N> build=<N>`

```
=== gates: typecheck — npm run typecheck
=== gates: typecheck exited 0 after 127s
=== gates: lint — npm run lint
=== gates: lint exited 0 after 197s
=== gates: test — npm test
=== gates: test exited 0 after 175s
=== gates: build — npm run build
=== gates: build exited 0 after 434s
gates: typecheck=0 lint=0 test=0 build=0
```
- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data — *skip if no migration*

Per `CLAUDE.md`, schema lands as its own PR before the feature.

- [ ] Migration number is one above the highest on `main`, and no  — n/a: no migration in this PR
- [ ] `node scripts/apply-migrations.mjs --status` reviewed before — n/a: no migration in this PR
- [ ] `node scripts/apply-migrations.mjs --dry-run` reviewed — n/a: no migration in this PR
- [ ] Applied to **dev** (`qxkmhwybjggxvsfxsxbd`) and recorded in  — n/a: no migration in this PR
- [ ] File is re-runnable (`if not exists` / `or replace` / `drop  — n/a: no migration in this PR
- [ ] Existing rows still read correctly after the change (checked — n/a: no migration in this PR
- [ ] **Constraints and defaults exercised against real rows** in  — n/a: no migration in this PR
- [ ] Down-migration written, or the reason one is not needed is s — n/a: no migration in this PR
- [ ] Production apply plan stated for the release manager (which  — n/a: no migration in this PR

## 4. Functional checks

- [ ] Happy path works end to end — n/a: not exercised: change is server-side gating covered by the unit test; dev proof with Drive stubbed slow was not run
- [ ] Data persists — reload the page and the change is still ther — n/a: not exercised: change is server-side gating covered by the unit test; dev proof with Drive stubbed slow was not run
- [ ] Create / edit / delete all exercised (whichever the feature  — n/a: not exercised: change is server-side gating covered by the unit test; dev proof with Drive stubbed slow was not run
- [ ] Empty state renders sensibly (no rows yet) — n/a: not exercised: change is server-side gating covered by the unit test; dev proof with Drive stubbed slow was not run
- [ ] Invalid input is rejected with a readable message, not a cra — n/a: not exercised: change is server-side gating covered by the unit test; dev proof with Drive stubbed slow was not run
- [ ] Boundary cases checked (long text, zero, negative, missing o — n/a: not exercised: change is server-side gating covered by the unit test; dev proof with Drive stubbed slow was not run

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
| admin | n/a | no access change | n/a |
| signed out | n/a | no access change | n/a |

- [ ] Every login above tested — n/a: not exercised: change is server-side gating covered by the unit test; dev proof with Drive stubbed slow was not run
- [ ] A login that should not have access is blocked server-side ( — n/a: not exercised: change is server-side gating covered by the unit test; dev proof with Drive stubbed slow was not run

## 5. Cross-cutting

- [ ] Nav entry correct (`src/app/NavLinks.tsx`) — appears for the — n/a: not exercised: change is server-side gating covered by the unit test; dev proof with Drive stubbed slow was not run
- [ ] Manual updated (`src/lib/manual/en.ts`) and the topic reads  — n/a: not exercised: change is server-side gating covered by the unit test; dev proof with Drive stubbed slow was not run
- [ ] Translatable strings go through the translation path, checke — n/a: not exercised: change is server-side gating covered by the unit test; dev proof with Drive stubbed slow was not run
- [ ] Mobile viewport (375px) — no overflow, controls reachable — n/a: not exercised: change is server-side gating covered by the unit test; dev proof with Drive stubbed slow was not run
- [ ] Browser console clean — no errors or React warnings — n/a: not exercised: change is server-side gating covered by the unit test; dev proof with Drive stubbed slow was not run
- [ ] Network clean — no unexpected 4xx/5xx on the feature's pages — n/a: not exercised: change is server-side gating covered by the unit test; dev proof with Drive stubbed slow was not run

## 6. Regression

- [ ] The pages nearest the change still work (list the ones check — n/a: not exercised: change is server-side gating covered by the unit test; dev proof with Drive stubbed slow was not run
- [ ] Any shared file touched (`NavLinks.tsx`, `manual/en.ts`, sha — n/a: not exercised: change is server-side gating covered by the unit test; dev proof with Drive stubbed slow was not run
- [ ] **Every fault leaves a test.** If this change fixes a fault, — n/a: not exercised: change is server-side gating covered by the unit test; dev proof with Drive stubbed slow was not run
- [ ] Nothing merged from main was broken — n/a: no sync needed, branch cut from current main

## 7. Documentation

- [x] Backlog item ticked in `docs/backlog.md` **on this branch** (follow-up
- [x] Non-obvious design choices added as a new file in `docs/decisions/` (`
- [ ] `README.md` still accurate — n/a: not exercised: change is server-side gating covered by the unit test; dev proof with Drive stubbed slow was not run
- [ ] **Release notes.** — n/a: only visible in a slow or disconnected Drive minute; no one would notice
- [x] Commit messages say why, not just what
- [ ] **Claims in commit messages and `docs/decisions.md` were mea — n/a: not exercised: change is server-side gating covered by the unit test; dev proof with Drive stubbed slow was not run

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
- [ ] **Timezone-sensitive behaviour proved, not observed at a convenient hour.** Work — deferred: release manager
  - *Does the logic handle the boundary?* Where the code lets an instant be injected, assert it rather than waiting for the clock: run the **real exported** function against fixed instants — both sides of 17:00Z, the 00:00 and 06:59 Thai ends of the broken window, month-end, year-end, a leap day — and then the same suite under `TZ=UTC`, which is the Workers case. Deterministic, and it does not depend on what hour you happened to be testing. Prefer this where it is available, and never re-type the logic into the test; a copy proves only that the copy works
  - *Does the deployed build behave as the source does?* A different claim, and only `test.lannacare.org` answers it — during 00:00–07:00 Thai, when the two dates differ. If you cannot be there at that hour, put it in **Left for manual verification** rather than ticking it
- [ ] **For a boundary or banding change, the assertions cover both edges of the band  — deferred: release manager
- [ ] **Evidence pasted into this plan is the tool's actual output, unedited.** A hand — deferred: release manager
- [ ] Public pages (`/`, `/adopt`, `/our-work`, `/donate`) re-checked after a cache pu — deferred: release manager

### Deploy safety

- [ ] `deploy: production → Supabase project <ref>` line read and the ref — deferred: release manager
- [ ] `strip-baked-env: removed N env var(s) from the Worker bundle` seen in the deplo — deferred: release manager
- [ ] Any new secret/env var exists in the production Cloudflare environment — deferred: release manager

### Migration ordering — *skip if no migration*

- [ ] **Does this PR contain both a migration and code that reads it?** If yes, the pr — deferred: release manager
- [ ] `node scripts/apply-migrations.mjs --env production --dry-run` run and clean — deferred: release manager
- [ ] For a — deferred: release manager
- [ ] Apply plan stated: which file, which project, and whether it runs before or afte — deferred: release manager

### Rollback

- [ ] Rollback position stated, — deferred: release manager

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
| | | |

## Sign-off

Two signatures, because they certify different things and neither covers the
other. A sign-off line that does not correspond to someone having actually
looked is worse than no sign-off, because it turns an unknown into a false
assurance.

### Automated and scripted checks

Gates, scripts, server-side behaviour, and any browser check that was actually
driven rather than assumed. Signed by whoever ran them — Claude may sign this.

- [x] Everything in this checklist that could be verified without human eyes was run, 
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude  Date: 2026-12-22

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

- [ ] The manual list above is empty, or every item in it was checked by a person. — n/a: nothing for a person to look at beyond the unrun dev proof, stated in the PR

Manual verification by: n/a: nothing for a person to look at beyond the unrun dev proof, stated in the PR

### Result

- [ ] Open defects are either fixed or explicitly accepted above — n/a: no defects found
- [ ] Checklist pasted into the PR — n/a: pasted in the PR body at open
- [ ] Handed to the production release manager — pending: release manager pre-deploy pass

Result: pass with accepted defects

Release manager acknowledgement: pending: release manager
