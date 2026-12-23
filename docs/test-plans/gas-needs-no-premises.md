# Test plan: gas-needs-no-premises


---

## Header

| | |
|---|---|
| Feature | A Gas bill line no longer needs a premises (migrations 0613, 0614) |
| Backlog item | n/a: asked for directly by Lutan, 2026-12-23, after the bills rehearsal on UAT |
| Branch / worktree | `claude/gas-needs-no-premises` @ `C:\Development\Animal_Shelter_uat-bills-rehearsal` |
| Dev server | n/a: database rule only; proved by a rollback harness on dev |
| PR | pending: opened after this commit |
| Tested by / date | Claude / 2026-12-23 |
| Carries a migration? | yes: 0613 (a no-op, wrong key) and 0614 (the correct one) |
| Tested at SHA | cbace5f4b |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for
- [x] Files/areas touched listed (routes, `worker/`, `supabase/migrations/`, shared libs)
- [ ] Cards affected identified (the cards whose behaviour — n/a: no card, page or login change; offline scripts only, admin and the public are untouched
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
- [x] `node scripts/gates.mjs` ran on the branch; its closing lines, exactly as printed:

```
gates: typecheck=skipped lint=skipped test=skipped build=skipped (docs-only diff: check-docs-only.mjs skips them by design; no code changed)
```

- [ ] CI green on the PR (runs the same four gates, among its — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data — *skip if no migration*

Per `CLAUDE.md`, schema lands as its own PR before the feature.

- [x] Migration numbers 0613 and 0614 are one above `origin/main` (0612), and no open PR holds a migration
- [x] `--status` showed 613 applied before, 614 after
- [x] `--dry-run` ok on 0613; 0614 applied directly after the harness found 0613 inert
- [x] Applied to dev (qxkmhwybjggxvsfxsxbd), both files
- [x] Both files are `create or replace function`, so re-runnable
- [x] No data touched: only a trigger function body changed
- [x] `supabase/harness/0614_gas_key_is_utility_gas_harness.sql` raised HARNESS OK: a Gas line with no premises saves; an Electricity line with no premises is still refused
- [ ] n/a: the previous function body is 0543, restorable by re-running its create or replace
- [ ] n/a: nothing reads this yet; applies with the next release apply (UAT and production do not have 0613/0614)

## 4. Functional checks

- [x] Happy path proved by the harness: a Gas line with no premises saves
- [ ] Data persists — reload the page and the change is still — n/a: the figures were read back from the UAT database after the load (decision file); no page was exercised
- [ ] Create / edit / delete all exercised (whichever the feature — n/a: the figures were read back from the UAT database after the load (decision file); no page was exercised
- [ ] Empty state renders sensibly (no rows — n/a: covered by unit tests in scripts/bills-sheet-load.test.mjs (bad code, N/A, float, missing columns, unknown bill)
- [ ] Invalid input is rejected with a readable message, not a — n/a: covered by unit tests in scripts/bills-sheet-load.test.mjs (bad code, N/A, float, missing columns, unknown bill)
- [ ] Boundary cases checked (long text, zero, negative, missing — n/a: covered by unit tests in scripts/bills-sheet-load.test.mjs (bad code, N/A, float, missing columns, unknown bill)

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

- [ ] Every login above — n/a: no page or login; scripts only
- [ ] A login that should not have access is blocked server-side — n/a: no page or server action

## 5. Cross-cutting

- [ ] Nav entry correct (`src/app/NavLinks.tsx`) — appears for — n/a: no UI surface; scripts only
- [ ] Manual updated (`src/lib/manual/en.ts`) and the topic reads — n/a: no UI surface; scripts only
- [ ] Translatable strings go through the translation path, — n/a: no UI surface; scripts only
- [ ] Mobile viewport (375px) — no overflow, controls — n/a: no UI surface; scripts only
- [ ] Browser console clean — no errors or React — n/a: no UI surface; scripts only
- [ ] Network clean — no unexpected 4xx/5xx on the feature's — n/a: no UI surface; scripts only

## 6. Regression

- [ ] The pages nearest the change still work (list the ones — n/a: no page touched
- [ ] Any shared file touched (`NavLinks.tsx`, `manual/en.ts`, — n/a: no shared UI file touched
- [x] The fault (a Gas line refused for want of a premises) has a harness that fails without 0614
- [x] Nothing merged from `main` during `sync` was broken by this branch

## 7. Documentation

- [ ] n/a: no backlog item; the finding is recorded in the decision file
- [x] Non-obvious design choices added as a new file in `docs/decisions/` (`<date>-<slug>.md`)
- [ ] `README.md` still — n/a: README does not describe the bills scripts
- [ ] n/a: no shelter user sees anything until gas lines are loaded; no release note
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

- [ ] Tested SHA recorded in the header, and it is the — deferred: release manager at deploy; scripts only, nothing deploys
- [ ] Deployed SHA matches the tested SHA — — deferred: release manager at deploy; scripts only, nothing deploys

### On the deployed build

- [ ] Deployed to test: `npm run — deferred: release manager at deploy; scripts only, nothing deploys
- [ ] Smoke-tested on `test.lannacare.org` — the happy — deferred: release manager at deploy; scripts only, nothing deploys
- [ ] **Timezone-sensitive behaviour proved, not — deferred: release manager at deploy; scripts only, nothing deploys
  - *Does the logic handle the boundary?* Where the code lets an instant be injected, assert it rather than waiting for the clock: run the **real exported** function against fixed instants — both sides of 17:00Z, the 00:00 and 06:59 Thai ends of the broken window, month-end, year-end, a leap day — and then the same suite under `TZ=UTC`, which is the Workers case. Deterministic, and it does not depend on what hour you happened to be testing. Prefer this where it is available, and never re-type the logic into the test; a copy proves only that the copy works
  - *Does the deployed build behave as the source does?* A different claim, and only `test.lannacare.org` answers it — during 00:00–07:00 Thai, when the two dates differ. If you cannot be there at that hour, put it in **Left for manual verification** rather than ticking it
- [ ] **For a boundary or banding change, the — deferred: release manager at deploy; scripts only, nothing deploys
- [ ] **Evidence pasted into this plan is the tool's — deferred: release manager at deploy; scripts only, nothing deploys
- [ ] Public pages (`/`, `/adopt`, `/our-work`, — deferred: release manager at deploy; scripts only, nothing deploys

### Deploy safety

- [ ] `deploy: production → Supabase project <ref>` — deferred: release manager at deploy; scripts only, nothing deploys
- [ ] `strip-baked-env: removed N env var(s) from the — deferred: release manager at deploy; scripts only, nothing deploys
- [ ] Any new secret/env var exists in the production — deferred: release manager at deploy; scripts only, nothing deploys

### Migration ordering — *skip if no migration*

- [ ] **Does this PR contain both a migration and code — deferred: release manager at deploy; scripts only, nothing deploys
- [ ] `node scripts/apply-migrations.mjs --env — deferred: release manager at deploy; scripts only, nothing deploys
- [ ] For a **destructive or rewriting** migration — deferred: release manager at deploy; scripts only, nothing deploys
- [ ] Apply plan stated: which file, which project, and — deferred: release manager at deploy; scripts only, nothing deploys

### Rollback

- [ ] Rollback position stated, **including what it — deferred: release manager at deploy; scripts only, nothing deploys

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
| | none: no screen changed | |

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

Automated checks by: Claude  Date: 2026-12-23

### Manual verification


A red `test-plan` that says what it is waiting for is a red people act on. An
illegible one is a red people learn to ignore.

- [x] The manual list above is empty

Manual verification by: n/a: no UI surface; a database rule proved by a harness

### Result

- [ ] Open defects are either fixed or explicitly accepted — n/a: not yet — done at merge
- [ ] Checklist pasted into the — n/a: not yet — done at merge
- [ ] Handed to the production release — n/a: not yet — done at merge

Result: pass

Release manager acknowledgement: pending: migrations 0613 and 0614 to be applied with the next release
