# Feature test plan: the release email carries each shelter's own logo

## Header

| | |
|---|---|
| Feature | release-mail-logo |
| Backlog item | `docs/backlog.md` → `#rmaud` (the `#mlogo` rule, applied to the one mail that did not use it) |
| Branch / worktree | `claude/release-mail-logo` @ `C:\Development\Animal_Shelter_release-mail-logo` |
| Dev server | none started: the change is in a deploy script, no page |
| PR | |
| Tested by / date | Claude (Sonnet 5.5), 2026-12-13 |
| Carries a migration? | no |
| Tested at SHA | 3cd0ef2bf (code), plus this plan |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for — the release email shows each shelter's own logo, and the product mark where a shelter has none
- [x] Files/areas touched listed (routes, `worker/`, `supabase/migrations/`, shared libs) — `scripts/deploy.mjs`, new `scripts/lib/release-mail-logo.mjs`, `src/lib/release-mail-routing.ts` and its test, `src/lib/releases.ts` (one note), backlog task `rmaud.t10`, a decision file
- [x] Cards affected identified (the cards whose behaviour changes; who holds them today is labelled context only), plus whether admin and the signed-out public are affected — no card. Only the mail to admins of each shelter (`roles.is_admin`) changes; product administrators' mail and the public site do not
- [x] Anything explicitly **out of scope** written down, so the release manager is not surprised — no layout change, no inlining or attachment, no auth-mail secrets, no `docs/release-procedure.md` edit (`rmaud.t9` still owed), no change to the four app mail paths

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — `origin/main` merged in cleanly (merge `3cd0ef2bf`)
- [x] `node scripts/gates.mjs` ends with every gate `0`. Run at `3cd0ef2bf`; the later merge of `main` (`390b51b3a`) brought backlog files only.

```
=== gates: typecheck exited 0 after 68s
=== gates: lint exited 0 after 137s
=== gates: test exited 0 after 95s
=== gates: build exited 0 after 208s
gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data — *skip if no migration*

- [ ] Migration checks — n/a: no migration

## 4. Functional checks

- [x] Happy path works end to end — the logo choice run against the dev database with the real helper (output below); no mail was sent
- [ ] Data persists — n/a: nothing is written
- [ ] Create / edit / delete all exercised — n/a: nothing is created, edited or deleted
- [x] Empty state renders sensibly (no rows yet) — a shelter with no logo gets the product mark (28 of 30 dev shelters)
- [ ] Invalid input is rejected with a readable message, not a crash — n/a: no input; a failed read gives the product mark (`mail-layout.test.mjs`)
- [x] Boundary cases checked — tests: no logo, no shelter id, host resolving to another shelter, failed read, shelter with and without `logoUrl` in one send

### Role access matrix

- [ ] Every login above tested — n/a: no page, action or permission changes
- [ ] A login that should not have access is blocked server-side — n/a: no page, action or permission changes; no new route and no new service-role file (`check-hard-coded-security.mjs` prints `no coded security outside the Admin bypass`)

### Evidence: the choice on dev, 2026-12-13 (`withShelterLogos` with the test environment's origin)

Excerpt of the output, unedited lines; the other 27 shelters printed `logo file: no` and the product mark.

```
site origin https://test.lannacare.org
test-shelter-2 | logo file: yes | hosts: test-shelter-2.cooperjaidee-test.lannacare.org 
   -> https://test-shelter-2.cooperjaidee-test.lannacare.org/api/shelter-logo?v=1jC0QDKzNQqb6Rcz0K6MC50m92vWTCpSI
lanna | logo file: yes | hosts: test.lannacare.org,lanna.cooperjaidee-test.lannacare.org,lannacareforanimals.org,www.test.lannacare.org 
   -> https://test.lannacare.org/api/shelter-logo?v=1Xh7pjXykji0XZrimQz8ylXdQhzU7mTaq
demo | logo file: no | hosts: demo.cooperjaidee-test.lannacare.org 
   -> https://test.lannacare.org/icon-192.png
GET https://test.lannacare.org/icon-192.png -> 200 image/png 5417 bytes
GET https://test-shelter-2.cooperjaidee-test.lannacare.org/api/shelter-logo?v=1jC0QDKzNQqb6Rcz0K6MC50m92vWTCpSI -> 200 image/png 8095 bytes
GET https://test.lannacare.org/api/shelter-logo?v=1Xh7pjXykji0XZrimQz8ylXdQhzU7mTaq -> 200 image/png 122967 bytes
```

Production, read signed out the same day: the logo on `/login` answered `200 image/png`, 19322 bytes.

## 5. Cross-cutting

- [ ] Nav entry correct — n/a: no page
- [ ] Manual updated — n/a: the manual does not describe the release email's picture
- [ ] Translatable strings go through the translation path — n/a: no interface string; no Thai wording is added: the release email is English only, and the release note says so
- [ ] Mobile viewport — n/a: no page; the mail layout is unchanged
- [ ] Browser console clean — n/a: no page
- [ ] Network clean — n/a: no page

## 6. Regression

- [x] The pages nearest the change still work — no page; `release-mail-routing.test.mjs` and `mail-layout.test.mjs` 19 of 19 pass, and `node scripts/deploy.mjs --env test --plan` loads and prints its plan
- [ ] Any shared file touched checked from a second page — n/a: `release-mail-routing.ts` is used only by `deploy.mjs`
- [x] Nothing merged from `main` during `sync` was broken by this branch — gates all `0` after the first merge; the second brought backlog files only, and `check-backlog-tasks` passes

## 7. Documentation

- [x] Backlog item: `rmaud.t10` added for the delivered-mail check. `#mlogo` was already ticked on `main` before this branch and is left as it is; `#rmaud` stays open
- [x] Non-obvious design choices added as a new file in `docs/decisions/` — `2026-12-13-release-mail-shelter-logo.md`
- [ ] `README.md` still accurate — n/a: it says nothing about the release email's picture
- [x] **Release notes.** One line in `unreleased`, untagged; the deploy script runs from the checkout, so no step is outstanding before the next mailing release uses it
- [x] Commit messages say why, not just what
- [x] Claims in commit messages and `docs/decisions/` were measured, not reasoned

## 8. Pre-production gate

- [ ] Tested SHA is the tip of `main` at deploy time — deferred: release manager
- [ ] Deployed SHA matches the tested SHA — deferred: release manager
- [ ] Deployed to test — n/a: nothing in the Worker changes; the script runs on the development PC, and test cannot mail
- [ ] Smoke-tested on `test.lannacare.org` — n/a: nothing deployed changes
- [ ] Timezone-sensitive behaviour — n/a: nothing reads a date
- [ ] Boundary or banding change — n/a: no threshold
- [x] Evidence pasted into this plan is the tool's actual output, unedited (an excerpt, said so above)
- [ ] Public pages re-checked — n/a: not touched
- [ ] `deploy: production → Supabase project <ref>` line read — deferred: release manager
- [ ] `strip-baked-env` seen — deferred: release manager
- [ ] New secret/env var — n/a: none
- [ ] Migration ordering — n/a: no migration
- [x] Rollback position stated — revert the commit; it affects only mail sent by later deploys, and a mail already sent cannot be recalled

## Defects found

| # | Severity | What | Status (fixed / accepted / deferred to backlog) |
|---|---|---|---|
| | | none | |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| 1 | Each shelter's release email shows its own logo, the product administrators' shows the product mark | the inbox, at the next major release that mails (`rmaud.t10`) |

## Sign-off

### Automated and scripted checks

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude (Sonnet 5.5)  Date: 2026-12-13

### Manual verification

- [ ] The manual list above is empty, or every item in it was checked by a person — pending: item 1, at the next mailing release

Manual verification by: pending: a delivered release mail seen at the next major release that mails

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [ ] Checklist pasted into the PR — n/a: the PR links to this file
- [ ] Handed to the production release manager — n/a: the release manager started this stream and receives its report

Result: pass

Release manager acknowledgement: pending: not yet read
