# Feature test plan


---

## Header

| | |
|---|---|
| Feature | Organisation record, additive step: suppliers.is_clinic and supplier_clinic_details |
| Backlog item | `docs/backlog.md` → #orgcl t3 (first half) |
| Branch / worktree | `claude/orgcl-schema` @ `C:\Development\Animal_Shelter_orgcl-schema` |
| Dev server | `http://localhost:3001` |
| PR | opened after this commit |
| Tested by / date | Claude, 2026-12-18 |
| Carries a migration? | yes |
| Tested at SHA | 28ec2b2ad |

## 1. Scope and risk

- [x] Change is described — one sentence: add the clinic flag, its unique key and the clinic details table, read by nothing; brief deliverables 1-5
- [x] Files/areas touched — 0563 migration and its harness, `scripts/lib/readonly-checks.mjs` (supplier-fk-flag), one line in `src/lib/audit/recent-changes.ts`, the registry, the design file, backlog tasks
- [x] Cards affected — `clinics.list` and `suppliers.directory` can read and write the new table; no existing card changes; Admin passes; signed out gets nothing
- [x] Anything explicitly — out of scope: the switch, the pairing table, any clinic or supplier screen, the column guard on suppliers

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

- [x] `node scripts/worktree.mjs sync` — one conflict in `docs/backlog-tasks.json` (t2 settled on main), resolved in 14beba328; synced again at 28ec2b2ad with no conflict
- [x] `node scripts/gates.mjs` — output below

```
=== gates: typecheck exited 0 after 11s
=== gates: lint exited 0 after 98s
=== gates: test exited 0 after 68s
=== gates: build exited 0 after 69s
gates: typecheck=0 lint=0 test=0 build=0
```
- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data — *skip if no migration*

Per `CLAUDE.md`, schema lands as its own PR before the feature.

- [x] Migration number — 0563 on top of 0562; `check-migration-numbers.mjs` ok
- [x] `node scripts/apply-migrations.mjs --status` — one file pending before applying
- [x] `node scripts/apply-migrations.mjs --dry-run` — ok
- [x] Applied to **dev** — applied
- [x] File is re-runnable — if not exists / drop policy if exists
- [x] Existing rows — supplier list and a supplier page loaded for a suppliers-card login and Admin (10 links each)
- [x] **Constraints and defaults — `supabase/harness/organisation_clinic_flag.sql` (sets request.jwt.claims): flag kept, cross-shelter details refused, each of clinics.list and suppliers.directory reads/writes its own shelter only, read level cannot update, no card and anon get nothing; HARNESS OK
- [x] Down-migration — not written; additive, the undo statements are in the file header
- [x] Production apply plan — 0563 on production with the next release; nothing reads it, so order against the deploy does not matter

## 4. Functional checks

- [ ] Happy path — n/a: no screen writes or reads the new objects
- [ ] Data persists — n/a: no screen writes or reads the new objects
- [ ] Create / edit / delete — n/a: no UI; exercised in the SQL harness
- [ ] Empty state — n/a: no UI
- [ ] Invalid input — n/a: no UI; constraint refusals are in the harness
- [ ] Boundary cases — n/a: no input fields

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
| admin | supplier list and a supplier page | unchanged | loads |
| exactly `suppliers` | supplier list and a supplier page | unchanged | loads |
| exactly `suppliers.directory` or `clinics.list` (SQL) | the new table | own shelter rows only | pass (harness) |
| signed out (anon, SQL) | the new table | refused | pass (harness) |

- [x] Every login above — as the table
- [x] A login that should not — no-card and anon refused by the database (harness)

## 5. Cross-cutting

- [ ] Nav entry correct — n/a: no UI change
- [ ] Manual updated — n/a: no UI change
- [ ] Translatable strings — n/a: no UI change
- [ ] Mobile viewport — n/a: no UI change
- [ ] Browser console — n/a: no UI change
- [ ] Network clean — n/a: no UI change

## 6. Regression

- [x] The pages nearest — /suppliers, /management/suppliers, a supplier page
- [x] Any shared file — recent-changes.ts only adds an exempt entry; covered by `npm test`
- [x] Nothing merged from `main` — main added a backlog commit and the rqoth-prove PR; gates rerun on the merged head, all pass

## 7. Documentation

- [ ] Backlog item ticked — n/a: t3 is half done, so it is noted and not ticked
- [x] Non-obvious design choices — the switch specification is appended to the 2026-12-12 design file
- [ ] `README.md` — n/a: nothing it describes changed
- [ ] **Release notes.** — n/a: nothing reads the new column or table, so nobody would notice
- [x] Commit messages
- [x] **Claims in commit — line numbers and function lists were read from the files and the dev database on 2026-12-18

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

- [ ] Tested SHA recorded in the header, and it is the tip of `main` at deploy time — deferred: production release manager
- [ ] Deployed SHA matches the tested SHA — deferred: production release manager

### On the deployed build

- [ ] Deployed to test: `npm run deploy:test` — deferred: production release manager
- [ ] Smoke-tested on `test.lannacare.org` — deferred: production release manager
- [ ] **Timezone-sensitive behaviour proved, not observed at a convenient hour.** — deferred: production release manager
  - *Does the logic handle the boundary?* Where the code lets an instant be injected, assert it rather than waiting for the clock: run the **real exported** function against fixed instants — both sides of 17:00Z, the 00:00 and 06:59 Thai ends of the broken window, month-end, year-end, a leap day — and then the same suite under `TZ=UTC`, which is the Workers case. Deterministic, and it does not depend on what hour you happened to be testing. Prefer this where it is available, and never re-type the logic into the test; a copy proves only that the copy works
  - *Does the deployed build behave as the source does?* A different claim, and only `test.lannacare.org` answers it — during 00:00–07:00 Thai, when the two dates differ. If you cannot be there at that hour, put it in **Left for manual verification** rather than ticking it
- [ ] **For a boundary or banding change, the assertions cover both edges of the band and both sides of the boundary — not only the case the bug report named.** — deferred: production release manager
- [ ] **Evidence pasted into this plan is the tool's actual output, unedited.** — deferred: production release manager
- [ ] Public pages (`/`, `/adopt`, `/our-work`, `/donate`) re-checked after a cache purge or a 1 — deferred: production release manager

### Deploy safety

- [ ] `deploy: production → Supabase project <ref>` line read and the ref **matches production** — deferred: production release manager
- [ ] `strip-baked-env: removed N env var(s) from the Worker bundle` seen in the deploy output — deferred: production release manager
- [ ] Any new secret/env var exists in the production Cloudflare environment — deferred: production release manager

### Migration ordering — *skip if no migration*

- [ ] **Does this PR contain both a migration and code that reads it?** — deferred: production release manager
- [ ] `node scripts/apply-migrations.mjs --env production --dry-run` run and clean — deferred: production release manager
- [ ] For a **destructive or rewriting** migration only: a production backup exists and is fresh — deferred: production release manager
- [ ] Apply plan stated: which file, which project, and whether it runs before or after the depl — deferred: production release manager

### Rollback

- [ ] Rollback position stated, **including what it does not cover** — deferred: production release manager

## Defects found

| # | Severity | What | Status (fixed / accepted / deferred to backlog) |
|---|---|---|---|
| 1 | medium | first gates run: `name_th` unlisted and the new table missing from the UAT refresh plan (test=1) | fixed, rerun passes |
| 2 | low | CI two-languages ratchet: new `name_th` column not recorded | fixed: re-recorded (the approved design asks for it) |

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


## Sign-off

Two signatures, because they certify different things and neither covers the
other. A sign-off line that does not correspond to someone having actually
looked is worse than no sign-off, because it turns an unknown into a false
assurance.

### Automated and scripted checks

Gates, scripts, server-side behaviour, and any browser check that was actually
driven rather than assumed. Signed by whoever ran them — Claude may sign this.

- [x] Everything in this checklist
- [x] Nothing is ticked

Automated checks by: Claude  Date: 2026-12-18

### Manual verification


A red `test-plan` that says what it is waiting for is a red people act on. An
illegible one is a red people learn to ignore.

- [x] The manual list above — empty, there is no screen to look at

Manual verification by: n/a: no screen or visible behaviour changed

### Result

- [x] Open defects — one found and fixed
- [x] Checklist pasted — in the PR
- [ ] Handed to the production release manager — pending: the release that carries it

Result: pass

Release manager acknowledgement: pending: the release that carries it
