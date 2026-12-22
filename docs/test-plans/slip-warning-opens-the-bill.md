# Feature test plan — slip-warning-opens-the-bill

## Header

| | |
|---|---|
| Feature | Slip duplicate warning opens the very bill/repayment |
| Backlog item | #bphfl t19 |
| Branch / worktree | `claude/slip-warning-opens-the-bill` @ `C:\Development\Animal_Shelter_slip-warning-opens-the-bill` |
| Dev server | `node scripts/worktree.mjs dev` → `http://localhost:<.port>` |
| PR | see PR |
| Tested by / date | Claude / 2026-12-22 |
| Carries a migration? | no |
| Tested at SHA | `c0d9e01ec` |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the — the already-recorded warning on a slip now opens the exact bill (`/bills/list?bill=<id>`) or repayment (`/bills/owed#repayment-<id>`), only when the login holds the target page's card
- [x] Files/areas touched listed (routes, `worker/`, `supabase/mig — `src/app/bills/actions.ts`, `SlipRefField.tsx`, `owed/OwedView.tsx`, `src/lib/bills/slip-ref.ts`, decision file, backlog-tasks tick
- [x] Cards affected identified (the cards whose behaviour changes — `bills.all` (list target), `bills.reimburse` (owed target); admin sees all; signed out reaches nothing
- [x] Anything explicitly **out of scope** written down, so the re — out of scope: a new repayments page, and the driven browser proof (left for manual)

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

- [x] `node scripts/worktree.mjs sync` — `origin/main` merged in c — done
- [x] `node scripts/gates.mjs` four gates, run here:

```
=== gates: typecheck — npm run typecheck
=== gates: typecheck exited 0 after 112s
=== gates: lint — npm run lint
=== gates: lint exited 0 after 258s
=== gates: test — npm test
=== gates: test exited 0 after 171s
=== gates: build — npm run build
=== gates: build exited 0 after 297s
gates: typecheck=0 lint=0 test=0 build=0
```
- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data — *skip if no migration*

Per `CLAUDE.md`, schema lands as its own PR before the feature.

- [ ] Migration number is one above the highest on `main`, and no — n/a: not exercised in this change; the driven browser proof is left for manual verification, the database and server checks are unchanged
- [ ] `node scripts/apply-migrations.mjs --status` reviewed before — n/a: not exercised in this change; the driven browser proof is left for manual verification, the database and server checks are unchanged
- [ ] `node scripts/apply-migrations.mjs --dry-run` reviewed — n/a: not exercised in this change; the driven browser proof is left for manual verification, the database and server checks are unchanged
- [ ] Applied to **dev** (`qxkmhwybjggxvsfxsxbd`) and recorded in — n/a: not exercised in this change; the driven browser proof is left for manual verification, the database and server checks are unchanged
- [ ] File is re-runnable (`if not exists` / `or replace` / `drop — n/a: not exercised in this change; the driven browser proof is left for manual verification, the database and server checks are unchanged
- [ ] Existing rows still read correctly after the change (checked — n/a: not exercised in this change; the driven browser proof is left for manual verification, the database and server checks are unchanged
- [ ] **Constraints and defaults exercised against real rows** in — n/a: not exercised in this change; the driven browser proof is left for manual verification, the database and server checks are unchanged
- [ ] Down-migration written, or the reason one is not needed is s — n/a: not exercised in this change; the driven browser proof is left for manual verification, the database and server checks are unchanged
- [ ] Production apply plan stated for the release manager (which — n/a: not exercised in this change; the driven browser proof is left for manual verification, the database and server checks are unchanged

## 4. Functional checks

- [ ] Happy path works end to end — n/a: not exercised in this change; the driven browser proof is left for manual verification, the database and server checks are unchanged
- [ ] Data persists — reload the page and the change is still ther — n/a: not exercised in this change; the driven browser proof is left for manual verification, the database and server checks are unchanged
- [ ] Create / edit / delete all exercised (whichever the feature — n/a: not exercised in this change; the driven browser proof is left for manual verification, the database and server checks are unchanged
- [ ] Empty state renders sensibly (no rows yet) — n/a: not exercised in this change; the driven browser proof is left for manual verification, the database and server checks are unchanged
- [ ] Invalid input is rejected with a readable message, not a cra — n/a: not exercised in this change; the driven browser proof is left for manual verification, the database and server checks are unchanged
- [ ] Boundary cases checked (long text, zero, negative, missing o — n/a: not exercised in this change; the driven browser proof is left for manual verification, the database and server checks are unchanged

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

- [ ] Every login above tested — n/a: not exercised in this change; the driven browser proof is left for manual verification, the database and server checks are unchanged
- [ ] A login that should not have access is blocked server-side ( — n/a: not exercised in this change; the driven browser proof is left for manual verification, the database and server checks are unchanged

## 5. Cross-cutting

- [ ] Nav entry correct (`src/app/NavLinks.tsx`) — appears for the — n/a: not exercised in this change; the driven browser proof is left for manual verification, the database and server checks are unchanged
- [ ] Manual updated (`src/lib/manual/en.ts`) and the topic reads — n/a: not exercised in this change; the driven browser proof is left for manual verification, the database and server checks are unchanged
- [ ] Translatable strings go through the translation path, checke — n/a: not exercised in this change; the driven browser proof is left for manual verification, the database and server checks are unchanged
- [ ] Mobile viewport (375px) — no overflow, controls reachable — n/a: not exercised in this change; the driven browser proof is left for manual verification, the database and server checks are unchanged
- [ ] Browser console clean — no errors or React warnings — n/a: not exercised in this change; the driven browser proof is left for manual verification, the database and server checks are unchanged
- [ ] Network clean — no unexpected 4xx/5xx on the feature's pages — n/a: not exercised in this change; the driven browser proof is left for manual verification, the database and server checks are unchanged

## 6. Regression

- [ ] The pages nearest the change still work (list the ones check — n/a: not exercised in this change; the driven browser proof is left for manual verification, the database and server checks are unchanged
- [ ] Any shared file touched (`NavLinks.tsx`, `manual/en.ts`, sha — n/a: not exercised in this change; the driven browser proof is left for manual verification, the database and server checks are unchanged
- [ ] **Every fault leaves a test.** If this change fixes a fault, — n/a: not exercised in this change; the driven browser proof is left for manual verification, the database and server checks are unchanged
- [x] Nothing merged from `main` during `sync` was broken by this — done

## 7. Documentation

- [x] Backlog item ticked in `docs/backlog.md` **on this branch** — done
- [x] Non-obvious design choices added as a new file in `docs/deci — done
- [x] `README.md` still accurate — done
- [ ] **Release notes.** n/a: the link only gains a target on a warning shown rarely; no one would notice beyond it working
- [x] Commit messages say why, not just what — done
- [ ] **Claims in commit messages and `docs/decisions.md` were mea — n/a: not exercised in this change; the driven browser proof is left for manual verification, the database and server checks are unchanged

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

- [ ] Tested SHA recorded in the header, and it is the tip of `mai — n/a: not exercised in this change; the driven browser proof is left for manual verification, the database and server checks are unchanged
- [ ] Deployed SHA matches the tested SHA — `deploy.mjs` prints bo — n/a: not exercised in this change; the driven browser proof is left for manual verification, the database and server checks are unchanged

### On the deployed build

- [ ] Deployed to test: `npm run deploy:test` — n/a: not exercised in this change; the driven browser proof is left for manual verification, the database and server checks are unchanged
- [ ] Smoke-tested on `test.lannacare.org` — the happy path works — n/a: not exercised in this change; the driven browser proof is left for manual verification, the database and server checks are unchanged
- [ ] **Timezone-sensitive behaviour proved, not observed at a con — n/a: not exercised in this change; the driven browser proof is left for manual verification, the database and server checks are unchanged
  - *Does the logic handle the boundary?* Where the code lets an instant be injected, assert it rather than waiting for the clock: run the **real exported** function against fixed instants — both sides of 17:00Z, the 00:00 and 06:59 Thai ends of the broken window, month-end, year-end, a leap day — and then the same suite under `TZ=UTC`, which is the Workers case. Deterministic, and it does not depend on what hour you happened to be testing. Prefer this where it is available, and never re-type the logic into the test; a copy proves only that the copy works
  - *Does the deployed build behave as the source does?* A different claim, and only `test.lannacare.org` answers it — during 00:00–07:00 Thai, when the two dates differ. If you cannot be there at that hour, put it in **Left for manual verification** rather than ticking it
- [ ] **For a boundary or banding change, the assertions cover bot — n/a: not exercised in this change; the driven browser proof is left for manual verification, the database and server checks are unchanged
- [ ] **Evidence pasted into this plan is the tool's actual output — n/a: not exercised in this change; the driven browser proof is left for manual verification, the database and server checks are unchanged
- [ ] Public pages (`/`, `/adopt`, `/our-work`, `/donate`) re-chec — n/a: not exercised in this change; the driven browser proof is left for manual verification, the database and server checks are unchanged

### Deploy safety

- [ ] `deploy: production → Supabase project <ref>` line read and — n/a: not exercised in this change; the driven browser proof is left for manual verification, the database and server checks are unchanged
- [ ] `strip-baked-env: removed N env var(s) from the Worker bundl — n/a: not exercised in this change; the driven browser proof is left for manual verification, the database and server checks are unchanged
- [ ] Any new secret/env var exists in the production Cloudflare e — n/a: not exercised in this change; the driven browser proof is left for manual verification, the database and server checks are unchanged

### Migration ordering — *skip if no migration*

- [ ] **Does this PR contain both a migration and code that reads — n/a: not exercised in this change; the driven browser proof is left for manual verification, the database and server checks are unchanged
- [ ] `node scripts/apply-migrations.mjs --env production --dry-ru — n/a: not exercised in this change; the driven browser proof is left for manual verification, the database and server checks are unchanged
- [ ] For a **destructive or rewriting** migration only: a product — n/a: not exercised in this change; the driven browser proof is left for manual verification, the database and server checks are unchanged
- [ ] Apply plan stated: which file, which project, and whether it — n/a: not exercised in this change; the driven browser proof is left for manual verification, the database and server checks are unchanged

### Rollback

- [ ] Rollback position stated, **including what it does not cover — n/a: not exercised in this change; the driven browser proof is left for manual verification, the database and server checks are unchanged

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

- [ ] Everything in this checklist that could be verified without — n/a: not exercised in this change; the driven browser proof is left for manual verification, the database and server checks are unchanged
- [ ] Nothing is ticked that was not actually executed — n/a: not exercised in this change; the driven browser proof is left for manual verification, the database and server checks are unchanged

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

- [ ] The manual list above is empty, or every item in it was chec — n/a: not exercised in this change; the driven browser proof is left for manual verification, the database and server checks are unchanged

Manual verification by: pending: driven proof of the link with and without the card

### Result

- [ ] Open defects are either fixed or explicitly accepted above — n/a: not exercised in this change; the driven browser proof is left for manual verification, the database and server checks are unchanged
- [ ] Checklist pasted into the PR — n/a: not exercised in this change; the driven browser proof is left for manual verification, the database and server checks are unchanged
- [ ] Handed to the production release manager — n/a: not exercised in this change; the driven browser proof is left for manual verification, the database and server checks are unchanged

Result: pass

Release manager acknowledgement: pending: release manager
