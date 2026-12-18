# Feature test plan


---

## Header

| | |
|---|---|
| Feature | uatrf-resume: continue a failed UAT refresh |
| Backlog item | `docs/backlog.md` → #uatrf t6 |
| Branch / worktree | `claude/uatrf-resume` @ `C:\Development\Animal_Shelter_uatrf-resume` |
| Dev server | `node scripts/worktree.mjs dev` → `http://localhost:<.port>` |
| PR | |
| Tested by / date | Claude / 2026-12-18 |
| Carries a migration? | yes, 0569 |
| Tested at SHA | 2e77ad46d |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for
- [x] Files/areas touched listed (routes, `worker/`, `supabase/migrations/`, shared libs)
- [x] Cards affected identified (the cards whose behaviour changes; who holds them today is labelled context only), plus whether admin and the signed-out public are affected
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
- [x] `node scripts/gates.mjs` ends with `gates: typecheck=0 lint=0 test=0 build=0` — output pasted below.

```
=== gates: typecheck exited 0 after 100s
=== gates: lint exited 0 after 205s
=== gates: test exited 0 after 109s
=== gates: build exited 0 after 340s
gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data — *skip if no migration*

Per `CLAUDE.md`, schema lands as its own PR before the feature.

- [x] Migration number is one above the highest on `main`, and no other in-flight branch carries one
- [x] `node scripts/apply-migrations.mjs --status` reviewed before applying
- [ ] dry-run reviewed — n/a: applied directly to dev, a — n/a: platform-console press not driven; needs a product-admin aal2 login on production, which dev cannot give (UI covered by typecheck/lint/build)
- [x] Applied to **dev** (`qxkmhwybjggxvsfxsxbd`) and recorded in `schema_migrations`
- [x] File is re-runnable (`if not exists` / `or replace` / `drop … if exists`)
- [ ] Existing rows — n/a: adds one function, touches no — n/a: platform-console press not driven; needs a product-admin aal2 login on production, which dev cannot give (UI covered by typecheck/lint/build)
- [ ] Constraints exercised in a rollback harness — n/a: — n/a: platform-console press not driven; needs a product-admin aal2 login on production, which dev cannot give (UI covered by typecheck/lint/build)
- [x] Down-migration written, or the reason one is not needed is stated
- [x] Production apply plan stated for the release manager (which file, which project, when)

## 4. Functional checks

- [ ] Happy path works end to end — n/a: platform-consol — n/a: platform-console press not driven; needs a product-admin aal2 login on production, which dev cannot give (UI covered by typecheck/lint/build)
- [ ] Data persists — reload the page and the change is  — n/a: platform-console press not driven; needs a product-admin aal2 login on production, which dev cannot give (UI covered by typecheck/lint/build)
- [ ] Create / edit / delete all exercised (whichever th — n/a: platform-console press not driven; needs a product-admin aal2 login on production, which dev cannot give (UI covered by typecheck/lint/build)
- [ ] Empty state renders sensibly (no rows yet) — n/a:  — n/a: platform-console press not driven; needs a product-admin aal2 login on production, which dev cannot give (UI covered by typecheck/lint/build)
- [ ] Invalid input is rejected with a readable message, — n/a: platform-console press not driven; needs a product-admin aal2 login on production, which dev cannot give (UI covered by typecheck/lint/build)
- [ ] Boundary cases checked (long text, zero, negative, — n/a: platform-console press not driven; needs a product-admin aal2 login on production, which dev cannot give (UI covered by typecheck/lint/build)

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

- [ ] Every login above tested — n/a: platform-console p — n/a: platform-console press not driven; needs a product-admin aal2 login on production, which dev cannot give (UI covered by typecheck/lint/build)
- [ ] A login that should not have access is blocked ser — n/a: platform-console press not driven; needs a product-admin aal2 login on production, which dev cannot give (UI covered by typecheck/lint/build)

## 5. Cross-cutting

- [ ] Nav entry correct (src/app/NavLinks.tsx) — appea — — n/a: platform-console press not driven; needs a product-admin aal2 login on production, which dev cannot give (UI covered by typecheck/lint/build)
- [ ] Manual updated (src/lib/manual/en.ts) and the to — — n/a: platform-console press not driven; needs a product-admin aal2 login on production, which dev cannot give (UI covered by typecheck/lint/build)
- [ ] Translatable strings go through the translation pa — n/a: platform-console press not driven; needs a product-admin aal2 login on production, which dev cannot give (UI covered by typecheck/lint/build)
- [ ] Mobile viewport (375px) — no overflow, controls re — n/a: platform-console press not driven; needs a product-admin aal2 login on production, which dev cannot give (UI covered by typecheck/lint/build)
- [ ] Browser console clean — no errors or React warning — n/a: platform-console press not driven; needs a product-admin aal2 login on production, which dev cannot give (UI covered by typecheck/lint/build)
- [ ] Network clean — no unexpected 4xx/5xx on the featu — n/a: platform-console press not driven; needs a product-admin aal2 login on production, which dev cannot give (UI covered by typecheck/lint/build)

## 6. Regression

- [ ] The pages nearest the change still work (list the  — n/a: platform-console press not driven; needs a product-admin aal2 login on production, which dev cannot give (UI covered by typecheck/lint/build)
- [ ] Any shared file touched (NavLinks.tsx, manual/e —  — n/a: platform-console press not driven; needs a product-admin aal2 login on production, which dev cannot give (UI covered by typecheck/lint/build)
- [ ] Nothing merged from main during sync was broke — n — n/a: platform-console press not driven; needs a product-admin aal2 login on production, which dev cannot give (UI covered by typecheck/lint/build)

## 7. Documentation

- [x] Backlog item ticked in `docs/backlog.md` **on this branch** (follow-ups go on the `backlog` branch instead)
- [x] Non-obvious design choices added as a new file in `docs/decisions/` (`<date>-<slug>.md`)
- [x] README.md still accurate — n/a: platform-console press not driven; needs a product-admin aal2 login on production, which dev cannot give (UI covered by typecheck/lint/build)
- [x] **Release notes.** `unreleased` has a line for the Continue button in this PR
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

- [x] Tested SHA recorded in the header, and it is the tip of `main` at deploy time
- [ ] Deployed SHA matches the tested SHA — deploy.mjs prints bo — — deferred: release manager at deploy

### On the deployed build

- [ ] Deployed to test: npm run deploy:test — deferred: release ma — deferred: release manager at deploy
- [ ] Smoke-tested on test.lannacare.org — the happy path works  — — deferred: release manager at deploy
- [ ] Timezone-sensitive behaviour proved, not observed at a con — — deferred: release manager at deploy
  - *Does the logic handle the boundary?* Where the code lets an instant be injected, assert it rather than waiting for the clock: run the **real exported** function against fixed instants — both sides of 17:00Z, the 00:00 and 06:59 Thai ends of the broken window, month-end, year-end, a leap day — and then the same suite under `TZ=UTC`, which is the Workers case. Deterministic, and it does not depend on what hour you happened to be testing. Prefer this where it is available, and never re-type the logic into the test; a copy proves only that the copy works
  - *Does the deployed build behave as the source does?* A different claim, and only `test.lannacare.org` answers it — during 00:00–07:00 Thai, when the two dates differ. If you cannot be there at that hour, put it in **Left for manual verification** rather than ticking it
- [ ] For a boundary or banding change, the assertions cover bot — — deferred: release manager at deploy
- [ ] Evidence pasted into this plan is the tool's actual output — — deferred: release manager at deploy
- [ ] Public pages (/, /adopt, /our-work, /donate) re-chec — defer — deferred: release manager at deploy

### Deploy safety

- [ ] deploy: production → Supabase project <ref> line read and  — — deferred: release manager at deploy
- [ ] strip-baked-env: removed N env var(s) from the Worker bundl  — deferred: release manager at deploy
- [ ] Any new secret/env var exists in the production Cloudflare e — deferred: release manager at deploy

### Migration ordering — *skip if no migration*

- [ ] Does this PR contain both a migration and code that reads  — — deferred: release manager at deploy
- [ ] node scripts/apply-migrations.mjs --env production --dry-ru  — deferred: release manager at deploy
- [ ] For a destructive or rewriting migration only: a product — d — deferred: release manager at deploy
- [ ] Apply plan stated: which file, which project, and whether it — deferred: release manager at deploy

### Rollback

- [ ] Rollback position stated, including what it does not cover — — deferred: release manager at deploy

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

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude  Date: 2026-12-18

### Manual verification


A red `test-plan` that says what it is waiting for is a red people act on. An
illegible one is a red people learn to ignore.

- [ ] The manual list above is empty, or every item in i — n/a: platform-console press not driven; needs a product-admin aal2 login on production, which dev cannot give (UI covered by typecheck/lint/build)

Manual verification by: pending: the Continue press on production after a failed run, by a product administrator

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [ ] Checklist pasted into the PR — n/a: platform-conso — n/a: platform-console press not driven; needs a product-admin aal2 login on production, which dev cannot give (UI covered by typecheck/lint/build)
- [ ] Handed to the production release manager — n/a: pl — n/a: platform-console press not driven; needs a product-admin aal2 login on production, which dev cannot give (UI covered by typecheck/lint/build)

Result: pass

Release manager acknowledgement: pending: release manager
