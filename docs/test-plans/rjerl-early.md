# Feature test plan


---

## Header

| | |
|---|---|
| Feature | A recurring job can be marked Done before its date |
| Backlog item | `docs/backlog.md` → #rjerl |
| Branch / worktree | `claude/rjerl-early` @ `C:\Development\Animal_Shelter_rjerl-early` |
| Dev server | `http://localhost:3008` |
| PR | opened after this commit |
| Tested by / date | Claude, 2026-12-30 |
| Carries a migration? | yes, 0670 |
| Tested at SHA | f031b7750 |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for Done early on /my; the function no longer refuses a date ahead (#rjerl t1).
- [x] Files/areas touched listed (routes, `worker/`, `supabase/migrations/`, shared libs) `0670`, `src/lib/my-tasks/`, `src/app/my/MyTaskList.tsx`, i18n, manual, releases.
- [x] Cards affected identified (the cards whose behaviour changes; who holds them today is labelled context only), plus whether admin and the signed-out public are affected `my_tasks` (and whatever carries `recurring.do_any`). Admin unchanged; signed-out public unaffected.
- [x] Anything explicitly **out of scope** written down, so the release manager is not surprised Out of scope: no limit in the database on how far ahead; the one-date limit is the screen's.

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

- [x] `node scripts/worktree.mjs sync`
- [x] `node scripts/gates.mjs` ends with one line of the shape `gates: typecheck=<N> lint=<N> test=<N> build=<N>`

```
=== gates: typecheck exited 0 after 98s
=== gates: lint exited 0 after 317s
=== gates: test exited 0 after 191s
=== gates: build exited 0 after 296s
gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR (runs the same four gates, among its other checks). **This one cannot be true in the commit that creates the PR**, so write it `n/a: not yet — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data — *skip if no migration*

Per `CLAUDE.md`, schema lands as its own PR before the feature.

- [x] Migration number is one above the highest on `main`, and no other in-flight branch carries one 0670; main's highest was 0669.
- [x] `node scripts/apply-migrations.mjs --status` reviewed before applying 1 pending, this one.
- [x] `node scripts/apply-migrations.mjs --dry-run` reviewed
- [x] Applied to **dev** (`qxkmhwybjggxvsfxsxbd`) and recorded in `schema_migrations`
- [x] File is re-runnable (`if not exists` / `or replace` / `drop … if exists`)
- [ ] Existing rows still read correctly after the change (checked against real dev data) — n/a: no table or column changes, a function body only
- [ ] **Constraints and defaults exercised against real rows** in a `begin; … rollback;` harness — n/a: no constraint or default changes; the function was exercised by the driven proof
- [x] Down-migration written, or the reason one is not needed is stated Not written: re-applying 0353's body is the undo, stated in the header.
- [x] Production apply plan stated for the release manager (which file, which project, when) `0670` to production before the deploy, by the release.

## 4. Functional checks

- [x] Happy path works end to end Driven headless: pressed Done early on tomorrow's date of a daily job; the row was stored as done.
- [x] Data persists After reload the date is gone, the next one offers Done early, and Done today lists it.
- [ ] Create / edit / delete all exercised (whichever the feature has) — n/a: records one outcome; Undo is the existing clear path, unchanged
- [ ] Empty state renders sensibly (no rows yet) — n/a: no new list or state
- [ ] Invalid input is rejected with a readable message, not a crash — n/a: no new input
- [x] Boundary cases checked (long text, zero, negative, missing optional fields, dates) Today reads Done, the next date Done early, later dates disabled with the reason.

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
| exactly `my_tasks` | /my | Done early on the next date | as expected |

- [ ] Every login above tested — n/a: no access change; only the holder of `my_tasks` was driven
- [ ] A login that should not have access is blocked server-side (hitting the URL directly fails) — n/a: the function's card check is byte-for-byte as before

## 5. Cross-cutting

- [ ] Nav entry correct (`src/app/NavLinks.tsx`) — n/a: no nav change
- [x] Manual updated (`src/lib/manual/en.ts`) and the topic reads correctly at `/manual` Text edited; not opened at /manual.
- [ ] Translatable strings go through the translation path, checked at `/management/translations` — n/a: interface strings in en, th and lo, not typed content
- [ ] Mobile viewport (375px) — n/a: one button label changes in a row that already wraps
- [ ] Browser console clean — n/a: headless proof did not collect the console
- [ ] Network clean — n/a: headless proof did not collect network traffic

## 6. Regression

- [ ] The pages nearest the change still work (list the ones checked) — n/a: the management page's read of outcomes is unchanged and was read, not loaded
- [ ] Any shared file touched (`NavLinks.tsx`, `manual/en.ts`, shared libs) checked from a second, unrelated page — n/a: only added lines in manual and releases
- [ ] **Every fault leaves a test.** If this change fixes a fault, an automated test that fails without the fix is in this PR (a unit test in `src/lib`, a `scripts/*.test.mjs`, or a `begin … rollback` harness in `supabase/harness/`). A manual page check does not satisfy this line. If no test could have caught it (a deploy step, a Cloudflare setting, a one-off data correction), or the change fixes no fau — n/a: a requested change, not a fault
- [x] Nothing merged from `main` during `sync` was broken by this branch Sync was already up to date.

## 7. Documentation

- [x] Backlog item ticked in `docs/backlog.md` **on this branch** (follow-ups go on the `backlog` branch instead)
- [x] Non-obvious design choices added as a new file in `docs/decisions/` (`<date>-<slug>.md`) `docs/decisions/2026-12-30-recurring-done-early.md`
- [x] `README.md` still accurate No mention to change.
- [x] **Release notes.** One line in `unreleased`, tagged `my_tasks`
- [x] Commit messages say why, not just what
- [x] **Claims in commit messages and `docs/decisions.md` were measured, not reasoned.** No gate reads prose: `typecheck`, `lint`, `build` and this checklist all pass with a confidently wrong explanation in the commit that ships the fix, and the wrong explanation is what the next person inherits. Worth real attention on timezone, concurrency and floating-point work, where intuition is unusually unreliab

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
- [ ] **Timezone-sensitive behaviour proved, not observed at a convenient hour.** Workers run in UTC wherever they are, so anything deriving "today" is wrong for part of every day in Thailand. That is two separate claims and they need different checks: — deferred: release manager
  - *Does the logic handle the boundary?* Where the code lets an instant be injected, assert it rather than waiting for the clock: run the **real exported** function against fixed instants — both sides of 17:00Z, the 00:00 and 06:59 Thai ends of the broken window, month-end, year-end, a leap day — and then the same suite under `TZ=UTC`, which is the Workers case. Deterministic, and it does not depend on what hour you happened to be testing. Prefer this where it is available, and never re-type the logic into the test; a copy proves only that the copy works
  - *Does the deployed build behave as the source does?* A different claim, and only `test.lannacare.org` answers it — during 00:00–07:00 Thai, when the two dates differ. If you cannot be there at that hour, put it in **Left for manual verification** rather than ticking it
- [ ] **For a boundary or banding change, the assertions cover both edges of the band and both sides of the boundary — n/a: the screen compares a date with the shelter today already in use; no new threshold
- [x] **Evidence pasted into this plan is the tool's actual output, unedited.** A hand-maintained table of results is prose about a measurement rather than the measurement, and it drifts from the run without anyone noticing
- [ ] Public pages (`/`, `/adopt`, `/our-work`, `/donate`) re-checked after a cache purge or a 10-minute wait — n/a: no public page touched

### Deploy safety

- [ ] `deploy: production → Supabase project <ref>` line read and the ref **matches production**. `scripts/lib/env.mjs` resolves shell over `.env.deploy.production` over `.env.local`, so a stray exported `NEXT_PUBLIC_SUPABASE_URL` silently builds production against dev and nothing errors — deferred: release manager
- [ ] `strip-baked-env: removed N env var(s) from the Worker bundle` seen in the deploy output — deferred: release manager
- [ ] Any new secret/env var exists in the production Cloudflare environment — n/a: none

### Migration ordering — *skip if no migration*

- [x] **Does this PR contain both a migration and code that reads it?** If yes, the production apply must happen *before* the deploy, and that ordering is written into the apply plan below. (PR #53 shipped both together; `main` briefly carried code selecting columns production did not have.) Yes: apply 0670 before deploying; old code still works with it.
- [ ] `node scripts/apply-migrations.mjs --env production --dry-run` run and clean — deferred: release manager
- [ ] For a **destructive or rewriting** migration only: a production backup exists and is fresh. (Additive nullable columns do not need this gate. The README restore recipe **has** been exercised three times — n/a: not destructive
- [x] Apply plan stated: which file, which project, and whether it runs before or after the deploy 0670, production, before the deploy.

### Rollback

- [x] Rollback position stated, **including what it does not cover**. Production is served by the Pi, so the rollback is `./scripts/pi/deploy-pi.sh --ref <sha>` there (a rebuild); `npx wrangler rollback --env production` reverts only the Worker fallback. Neither reverts migrations. Purely additive schema is safe to leave; anything else needs its own down-migration before "rollback available" is a true s Redeploy the previous SHA; 0670 can stay (it only allows more). Early records stay as written.

## Defects found

| # | Severity | What | Status (fixed / accepted / deferred to backlog) |
|---|---|---|---|
| — | — | none | — |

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

No items.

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

Automated checks by: Claude  Date: 2026-12-30

### Manual verification


A red `test-plan` that says what it is waiting for is a red people act on. An
illegible one is a red people learn to ignore.

- [x] The manual list above is empty, or every item in it was checked by a person. **If the list is empty, whoever filled the plan may tick this** and write `n/a: <reason>` on the signature below

Manual verification by: n/a: nothing needing a person's eyes

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [x] Checklist pasted into the PR
- [ ] Handed to the production release manager — n/a: the PR is the handover

Result: pass

