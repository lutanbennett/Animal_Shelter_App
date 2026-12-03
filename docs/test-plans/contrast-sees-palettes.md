# Test plan: contrast gate sees the scoped palettes

## Header

| | |
|---|---|
| Feature | Contrast gate sees the website and product-page palettes |
| Backlog item | `docs/backlog.md` → |
| Branch / worktree | `claude/contrast-sees-palettes` |
| Dev server | n/a |
| PR | see PR |
| Tested by / date | Claude, 2026-12-02 |
| Carries a migration? | no |
| Tested at SHA | d92f18226 |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog i — scripts/check-theme-contrast.mjs, globals.css comment, decision file, backlog tick; no cards or roles affected; no colour changed
- [x] Files/areas touched listed (routes, worker/, supabase/migrations/, — scripts/check-theme-contrast.mjs, globals.css comment, decision file, backlog tick; no cards or roles affected; no colour changed
- [x] Cards affected identified (the cards whose behaviour changes; who hold — scripts/check-theme-contrast.mjs, globals.css comment, decision file, backlog tick; no cards or roles affected; no colour changed
- [x] Anything explicitly out of scope written down, so the release mana — scripts/check-theme-contrast.mjs, globals.css comment, decision file, backlog tick; no cards or roles affected; no colour changed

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

- [x] sync: origin/main merged in cleanly (Already up to date)
- [x] gates: all four exit 0, run in the foreground; closing lines pasted below
  (My tail -12 kept only the build line and the final line; the typecheck, lint and test per-gate lines were cut from my capture, so only those two are pasted.)

```
=== gates: build exited 0 after 318s
gates: typecheck=0 lint=0 test=0 build=0
```
- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data — *skip if no migration*

Per `CLAUDE.md`, schema lands as its own PR before the feature.

- [ ] Migration number is one above the highest on main, and no other in-f — n/a: no migration
- [ ] node scripts/apply-migrations.mjs --status reviewed before applying — n/a: no migration
- [ ] node scripts/apply-migrations.mjs --dry-run reviewed — n/a: no migration
- [ ] Applied to dev (qxkmhwybjggxvsfxsxbd) and recorded in schema_mi — n/a: no migration
- [ ] File is re-runnable (if not exists / or replace / drop … if exist — n/a: no migration
- [ ] Existing rows still read correctly after the change (checked against r — n/a: no migration
- [ ] Constraints and defaults exercised against real rows in a begin;  — n/a: no migration
- [ ] Down-migration written, or the reason one is not needed is stated — n/a: no migration
- [ ] Production apply plan stated for the release manager (which file, whic — n/a: no migration

## 4. Functional checks

- [ ] Happy path works end to end — n/a: no UI surface; a check script only
- [ ] Data persists — reload the page and the change is still there — n/a: no UI surface; a check script only
- [ ] Create / edit / delete all exercised (whichever the feature has) — n/a: no UI surface; a check script only
- [ ] Empty state renders sensibly (no rows yet) — n/a: no UI surface; a check script only
- [ ] Invalid input is rejected with a readable message, not a crash — n/a: no UI surface; a check script only
- [ ] Boundary cases checked (long text, zero, negative, missing optional fi — n/a: no UI surface; a check script only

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

- [ ] Every login above tested — n/a: no UI surface; a check script only
- [ ] A login that should not have access is blocked server-side (hitting th — n/a: no UI surface; a check script only

## 5. Cross-cutting

- [ ] Nav entry correct (src/app/NavLinks.tsx) — appears for the right car — n/a: no UI surface; a check script only
- [ ] Manual updated (src/lib/manual/en.ts) and the topic reads correctly  — n/a: no UI surface; a check script only
- [ ] Translatable strings go through the translation path, checked at /man — n/a: no UI surface; a check script only
- [ ] Mobile viewport (375px) — no overflow, controls reachable — n/a: no UI surface; a check script only
- [ ] Browser console clean — no errors or React warnings — n/a: no UI surface; a check script only
- [ ] Network clean — no unexpected 4xx/5xx on the feature's pages — n/a: no UI surface; a check script only

## 6. Regression

- [x] The nearest checks re-run: check-theme-contrast.mjs passes in full, all existing themes unchanged
- [ ] Any shared file touched (NavLinks.tsx, manual/en.ts, shared libs)  — n/a: n/a
- [ ] Nothing merged from main during sync was broken by this branch — n/a: n/a

## 7. Documentation

- [x] Backlog item #ctrsc ticked on this branch
- [x] Decision file docs/decisions/2026-12-02-contrast-gate-sees-scoped-palettes.md
- [x] README.md still accurate (does not mention this script)
- [x] README.md still accurate (does not mention this script)
- [x] Commit messages say why
- [x] Claims measured: ratios come from the script's own output; the bite proof was run and reverted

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

- [ ] Tested SHA recorded in the header, and it is the tip of main at depl — deferred: release manager
- [ ] Deployed SHA matches the tested SHA — deploy.mjs prints both the tar — deferred: release manager

### On the deployed build

- [ ] Deployed to test: npm run deploy:test — deferred: release manager
- [ ] Smoke-tested on test.lannacare.org — the happy path works on the dep — deferred: release manager
- [ ] Timezone-sensitive behaviour proved, not observed at a convenient ho — deferred: release manager
  - *Does the logic handle the boundary?* Where the code lets an instant be injected, assert it rather than waiting for the clock: run the **real exported** function against fixed instants — both sides of 17:00Z, the 00:00 and 06:59 Thai ends of the broken window, month-end, year-end, a leap day — and then the same suite under `TZ=UTC`, which is the Workers case. Deterministic, and it does not depend on what hour you happened to be testing. Prefer this where it is available, and never re-type the logic into the test; a copy proves only that the copy works
  - *Does the deployed build behave as the source does?* A different claim, and only `test.lannacare.org` answers it — during 00:00–07:00 Thai, when the two dates differ. If you cannot be there at that hour, put it in **Left for manual verification** rather than ticking it
- [ ] For a boundary or banding change, the assertions cover both edges of — deferred: release manager
- [ ] Evidence pasted into this plan is the tool's actual output, unedited — deferred: release manager
- [ ] Public pages (/, /adopt, /our-work, /donate) re-checked after  — deferred: release manager

### Deploy safety

- [ ] deploy: production → Supabase project <ref> line read and the ref  — deferred: release manager
- [ ] strip-baked-env: removed N env var(s) from the Worker bundle seen in — deferred: release manager
- [ ] Any new secret/env var exists in the production Cloudflare environment — deferred: release manager

### Migration ordering — *skip if no migration*

- [ ] Does this PR contain both a migration and code that reads it? If y — deferred: release manager
- [ ] node scripts/apply-migrations.mjs --env production --dry-run run and — deferred: release manager
- [ ] For a destructive or rewriting migration only: a production backup — deferred: release manager
- [ ] Apply plan stated: which file, which project, and whether it runs befo — deferred: release manager

### Rollback

- [ ] Rollback position stated, including what it does not cover. Produc — deferred: release manager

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
- [ ] **Release notes.** Would a shelter user notice this change — n/a: no shelter user or admin meets a check script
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

- [x] Everything in this checklist that could be verified without human eyes
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude  Date: 2026-12-02

### Manual verification


A red `test-plan` that says what it is waiting for is a red people act on. An
illegible one is a red people learn to ignore.

- [ ] The manual list above is empty — n/a: nothing for a person to look at

Manual verification by: n/a: nothing for a person to look at

### Result

- [x] Open defects: none
- [ ] Checklist pasted into the PR — pending: pasted once the PR exists
- [ ] Handed to the production release manager — pending: release manager takes it at release

Result: pass

Release manager acknowledgement: pending: release pass
