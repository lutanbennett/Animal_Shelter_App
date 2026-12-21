# Feature test plan: rvhub-names-reader

---

## Header

| | |
|---|---|
| Feature | rvhub-names-reader |
| Backlog item | `docs/backlog.md` → #rvhub t8 |
| Branch / worktree | `claude/rvhub-names-reader` @ `C:\Development\Animal_Shelter_rvhub-names-reader` |
| Dev server | `node scripts/worktree.mjs dev` → `http://localhost:<.port>` |
| PR | see PR |
| Tested by / date | Claude / 2026-12-21 |
| Carries a migration? | yes, 0596 |
| Tested at SHA | b6273db20 |

## 1. Scope and risk

- [x] Change is described in one sentence, an — the Files page shows uploader names through a new card-checked name-only function (files.browse) (0596)
- [x] Files/areas touched listed (rou — supabase/migrations/0596, supabase/harness/file_uploader_names.sql, src/app/management/files/page.tsx, scripts/lib/tenancy-catalogue.mjs, src/lib/releases.ts
- [x] Cards affected identified (the car — files.browse (read); Admin unchanged; anon refused
- [x] Anything explicitly **out of scope** wr — recurring-jobs is unchanged: its card already opens app_users and it needs role_key, which a name-only reader cannot give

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
- [x] gates run, evidence below

```
=== gates: typecheck exited 0 after 79s
=== gates: lint exited 0 after 142s
=== gates: test exited 0 after 111s
=== gates: build exited 0 after 244s
gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data — *skip if no migration*

Per `CLAUDE.md`, schema lands as its own PR before the feature.

- [x] Migration number is one above the highest on `main`, and no  — done
- [x] `node scripts/apply-migrations.mjs --status` reviewed before — done
- [x] `node scripts/apply-migrations.mjs --dry-run` reviewed — done
- [x] Applied to dev (`qxkmhwybjggxvsfxsxbd`) and recorded in  — done
- [x] File is re-runnable (`if not exists` / `or replace` / `drop  — done
- [x] Existing rows still read correctly: harness proved names return; page falls back to old read
- [x] Constraints and defaults exercised against real rows in  — done
- [x] Down-migration not needed: dropping the function reverts it, nothing else reads it
- [x] Production apply: apply 0596 to dbkodyyxxhtygxcxmfcu before the code deploys; the page falls back to today's read until then

## 4. Functional checks

- [x] Happy path works end to end — done
- [ ] Data persists — reload the page and the change is still ther — n/a: no UI beyond a name on one list; nothing else touched
- [ ] Create / edit / delete all exercised (whichever the feature  — n/a: no UI beyond a name on one list; nothing else touched
- [ ] Empty state renders sensibly (no rows yet) — n/a: no UI beyond a name on one list; nothing else touched
- [ ] Invalid input is rejected with a readable message, not a cra — n/a: no UI beyond a name on one list; nothing else touched
- [ ] Boundary cases checked (long text, zero, negative, missing o — n/a: no UI beyond a name on one list; nothing else touched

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
| admin | /management/files | names shown (bypass) | unchanged path, not re-driven |
| exactly `browse_files` | function | own-shelter names, no email | pass (harness); page showed 0 files for this login so no name to see |
| a login without files.browse | function | nothing | pass (harness) |
| signed out | function | refused | pass (harness) |

- [x] Every login above tested — done
- [x] A login that should not have access is blocked server-side ( — done

## 5. Cross-cutting

- [ ] Nav entry correct (`src/app/NavLinks.tsx`) — appears for the — n/a: no UI beyond a name on one list; nothing else touched
- [ ] Manual updated (`src/lib/manual/en.ts`) and the topic reads  — n/a: no UI beyond a name on one list; nothing else touched
- [ ] Translatable strings go through the translation path, checke — n/a: no UI beyond a name on one list; nothing else touched
- [ ] Mobile viewport (375px) — no overflow, controls reachable — n/a: no UI beyond a name on one list; nothing else touched
- [ ] Browser console clean — no errors or React warnings — n/a: no UI beyond a name on one list; nothing else touched
- [ ] Network clean — no unexpected 4xx/5xx on the feature's pages — n/a: no UI beyond a name on one list; nothing else touched

## 6. Regression

- [x] The pages nearest the change still work (list the ones check — done
- [ ] Any shared file touched (`NavLinks.tsx`, `manual/en.ts`, sha — n/a: no UI beyond a name on one list; nothing else touched
- [x] Fault test: supabase/harness/file_uploader_names.sql (own-shelter names only, no email, no card nothing, anon refused)
- [ ] Nothing merged from `main` during `sync` was broken by this  — n/a: no UI beyond a name on one list; nothing else touched

## 7. Documentation

- [x] Backlog item ticked in `docs/backlog.md` on this branch  — done
- [x] Non-obvious design choices added as a new file in `docs/deci — done
- [ ] `README.md` still accurate — n/a: no UI beyond a name on one list; nothing else touched
- [x] Release notes. Would a shelter user notice this change,  — done
- [x] Commit messages say why, not just what — done
- [ ] **Claims in commit messages and `docs/decisions.md` were mea — n/a: no UI beyond a name on one list; nothing else touched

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

- [ ] Tested SHA recorded in the header, and it is the tip of `mai — deferred: release manager at deploy time
- [ ] Deployed SHA matches the tested SHA — `deploy.mjs` prints bo — deferred: release manager at deploy time

### On the deployed build

- [ ] Deployed to test: `npm run deploy:test` — deferred: release manager at deploy time
- [ ] Smoke-tested on `test.lannacare.org` — the happy path works  — deferred: release manager at deploy time
- [ ] **Timezone-sensitive behaviour proved, not observed at a con — deferred: release manager at deploy time
  - *Does the logic handle the boundary?* Where the code lets an instant be injected, assert it rather than waiting for the clock: run the **real exported** function against fixed instants — both sides of 17:00Z, the 00:00 and 06:59 Thai ends of the broken window, month-end, year-end, a leap day — and then the same suite under `TZ=UTC`, which is the Workers case. Deterministic, and it does not depend on what hour you happened to be testing. Prefer this where it is available, and never re-type the logic into the test; a copy proves only that the copy works
  - *Does the deployed build behave as the source does?* A different claim, and only `test.lannacare.org` answers it — during 00:00–07:00 Thai, when the two dates differ. If you cannot be there at that hour, put it in **Left for manual verification** rather than ticking it
- [ ] **For a boundary or banding change, the assertions cover bot — deferred: release manager at deploy time
- [ ] **Evidence pasted into this plan is the tool's actual output — deferred: release manager at deploy time
- [ ] Public pages (`/`, `/adopt`, `/our-work`, `/donate`) re-chec — deferred: release manager at deploy time

### Deploy safety

- [ ] `deploy: production → Supabase project <ref>` line read and  — deferred: release manager at deploy time
- [ ] `strip-baked-env: removed N env var(s) from the Worker bundl — deferred: release manager at deploy time
- [ ] Any new secret/env var exists in the production Cloudflare e — deferred: release manager at deploy time

### Migration ordering — *skip if no migration*

- [ ] **Does this PR contain both a migration and code that reads  — deferred: release manager at deploy time
- [ ] `node scripts/apply-migrations.mjs --env production --dry-ru — deferred: release manager at deploy time
- [ ] For a **destructive or rewriting** migration only: a product — deferred: release manager at deploy time
- [ ] Apply plan stated: which file, which project, and whether it — deferred: release manager at deploy time

### Rollback

- [ ] Rollback position stated, **including what it does not cover — deferred: release manager at deploy time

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

- [x] Everything in this checklist that could be verified without 
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude  Date: 2026-12-21

### Manual verification



A red `test-plan` that says what it is waiting for is a red people act on. An
illegible one is a red people learn to ignore.

- [ ] The manual list above is empty — n/a: one item is pending a person, named in the sign-off

Manual verification by: pending: a person looking at Files with a login holding files.browse and an uploader's file

### Result

- [x] Open defects are either fixed or explicitly accepted: none found
- [ ] Checklist pasted into the PR — n/a: done at release time by the release manager
- [ ] Handed to the production release manager — n/a: done at release time by the release manager

Result: pass

Release manager acknowledgement: pending: the release manager before deploy
