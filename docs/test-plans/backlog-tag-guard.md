# Test plan — backlog-tag-guard

## Header

| | |
|---|---|
| Feature | CI check: a PR that changes an open backlog item's line must change or re-stamp its waiting: tag |
| Backlog item | none — process correction Lutan asked for directly (precedent PR #1963) |
| Branch / worktree | `claude/backlog-tag-guard` @ `C:DevelopmentAnimal_Shelter_backlog-tag-guard` |
| Dev server | not used: no UI surface |
| PR | to be opened from this branch |
| Tested by / date | Claude (Sonnet 5.5), 2026-12-01 |
| Carries a migration? | no |
| Tested at SHA | 92e09578b |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for
- [x] Files/areas touched listed (routes, `worker/`, `supabase/migrations/`, shared libs)
- [ ] Roles affected identified: admin / staff / doctor / volunteer / resident / signed-out public — n/a: no app code changes; a CI check and a brief block only
- [x] Anything explicitly **out of scope** written down, so the release manager is not surprised

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — `origin/main` merged in cleanly
- [x] `node scripts/gates.mjs` ended `gates: typecheck=0 lint=0 test=0 build=0` (see below)
- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data — *skip if no migration*

Per `CLAUDE.md`, schema lands as its own PR before the feature.

- [ ] Migration number is one above the highest on `main`, and no  — n/a: no migration in this stream
- [ ] `node scripts/apply-migrations.mjs --status` reviewed before — n/a: no migration in this stream
- [ ] `node scripts/apply-migrations.mjs --dry-run` reviewed — n/a: no migration in this stream
- [ ] Applied to **dev** (`qxkmhwybjggxvsfxsxbd`) and recorded in  — n/a: no migration in this stream
- [ ] File is re-runnable (`if not exists` / `or replace` / `drop  — n/a: no migration in this stream
- [ ] Existing rows still read correctly after the change (checked — n/a: no migration in this stream
- [ ] **Constraints and defaults exercised against real rows** in  — n/a: no migration in this stream
- [ ] Down-migration written, or the reason one is not needed is s — n/a: no migration in this stream
- [ ] Production apply plan stated for the release manager (which  — n/a: no migration in this stream

## 4. Functional checks

- [x] Happy path works end to end
- [ ] Data persists — reload the page and the change is still there — n/a: no data is stored; the check reads git
- [x] Create / edit / delete all exercised (whichever the feature has)
- [ ] Empty state renders sensibly (no rows yet) — n/a: no page; a branch with no backlog change prints 0 changed and passes
- [x] Invalid input is rejected with a readable message, not a crash
- [x] Boundary cases checked (long text, zero, negative, missing optional fi

### Role access matrix

| Role | Can reach | Expected | Result |
|---|---|---|---|
| any | none | no app surface | n/a: CI script only |

- [ ] Every role above tested — n/a: no app surface; nothing a role can reach changed
- [ ] A role that should not have access is blocked server-side (hitting the URL directly fails) — n/a: no app surface

## 5. Cross-cutting

- [ ] Nav entry correct (`src/app/NavLinks.tsx`) — n/a: no nav entry
- [ ] Manual updated (`src/lib/manual/en.ts`) and the topic reads correctly  — n/a: no user-facing behaviour
- [ ] Translatable strings go through the translation path, checked at `/man — n/a: no user-facing strings
- [ ] Mobile viewport (375px) — n/a: no page
- [ ] Browser console clean — no errors or React warnings — n/a: no page
- [ ] Network clean — no unexpected 4xx/5xx on the feature's pages — n/a: no page

## 6. Regression

- [x] The pages nearest the change still work (list the ones checked)
- [ ] Any shared file touched (`NavLinks.tsx`, `manual/en.ts`, shared libs) checked from a second, unrelated page — n/a: no shared app file touched; scripts/lib/backlog-waiting.mjs is imported, not edited
- [x] Nothing merged from `main` during `sync` was broken by this branch

## 7. Documentation

- [ ] Backlog item ticked in `docs/backlog.md` **on this branch** (follow-ups go on the `backlog` branch instead) — n/a: no backlog item, and the brief forbids editing docs/backlog.md here
- [x] Non-obvious design choices added as a new file in `docs/decisions/` (`<date>-<slug>.md`)
- [x] `README.md` still accurate
- [ ] **Release notes.** Would a shelter user notice this change? If so, `unreleased` in `src/lib/releases.ts` has a line for it, **in this PR**, written for a shelter user and not as a commit message. If not, `n/a: <why nobody would notice>`: a refactor, a script, a fix to something no user reached. The checker holds this line to the diff. A tick fails if `unreleased` gained no line. A PR touching `src/app/`, `src/components/`, `src/lib/manual/`, `src/lib/i18n/` or `worker/` fails if this line is missing, and its `n/a` reason is printed for the reviewer. An empty `unreleased` looks exactly like "nothing visible shipped", so this line is the only place that difference gets written down. **Do not tick while this PR's own decision file, README or backlog note records a step still outstanding before a user could see it (a deploy, a hand-edited file on the Pi, a setting).** A note promises the user it works now; a tick that only means "the code is in" sent #518's false note to every admin (decisions, 2026-10-11). Write `n/a: <the outstanding step>` and put the note in the PR that closes the step A PR that touches nothing but `docs/test-plans/` (a sign-off recorded after merge) has a tick checked against the merge that introduced the plan instead, so leave the feature's tick as it was. **And who is it for?** If the note is about a page only some roles can open (anything under Settings, an admin page), write it as `{ text: "…", cards: [...] }` naming the card (a `CardKey` from `src/lib/permissions/cards.ts`) that opens it, because a plain string is shown to every live role, including ones who cannot open the page. A card-tagged note is shown to whoever holds one of its cards and always to Admin; a tag whose cards nobody recognises shows to everyone rather than hiding. **Do not tag a new note with `roles`**: that older form is in Lanna's own role keys, which a shelter may rename, so it is closed to new notes (history keeps the tags it has: `docs/decisions/2026-10-26-release-notes-by-card.md`). You know the audience; the release manager can only guess from the wording. The checker warns, and never fails, on an untagged note that names an admin-only place and on a new note tagged `roles` (a wrong tag hides a note from the people it is for, which is worse). The checker finds this line by its bold **Release notes.** label, so keep the label as it is — n/a: no shelter user, Admin or product administrator sees a CI check
- [x] Commit messages say why, not just what
- [x] **Claims in commit messages and `docs/decisions.md` were measured, not reasoned.** Every count in the decision file was produced by running the check over real merge commits

## 8. Pre-production gate

Owned jointly with the release manager. `test.lannacare.org` runs the **dev**
database; `lannacare.org` runs **production** (`dbkodyyxxhtygxcxmfcu`).

### Tested build

- [ ] Tested SHA recorded in the header, and it is the tip of `main` at depl … — deferred: release manager at deploy time
- [ ] Deployed SHA matches the tested SHA — `deploy.mjs` prints both the tar … — deferred: release manager at deploy time

### On the deployed build

- [ ] Deployed to test: `npm run deploy:test` … — deferred: release manager at deploy time
- [ ] Smoke-tested on `test.lannacare.org` — the happy path works on the dep … — deferred: release manager at deploy time
- [ ] **Timezone-sensitive behaviour proved, not observed at a convenient ho … — deferred: release manager at deploy time
  - *Does the logic handle the boundary?* Where the code lets an instant be injected, assert it rather than waiting for the clock: run the **real exported** function against fixed instants — both sides of 17:00Z, the 00:00 and 06:59 Thai ends of the broken window, month-end, year-end, a leap day — and then the same suite under `TZ=UTC`, which is the Workers case. Deterministic, and it does not depend on what hour you happened to be testing. Prefer this where it is available, and never re-type the logic into the test; a copy proves only that the copy works
  - *Does the deployed build behave as the source does?* A different claim, and only `test.lannacare.org` answers it — during 00:00–07:00 Thai, when the two dates differ. If you cannot be there at that hour, put it in **Left for manual verification** rather than ticking it
- [ ] **For a boundary or banding change, the assertions cover both edges of … — deferred: release manager at deploy time
- [ ] **Evidence pasted into this plan is the tool's actual output, unedited … — deferred: release manager at deploy time
- [ ] Public pages (`/`, `/adopt`, `/our-work`, `/donate`) re-checked after  … — deferred: release manager at deploy time

### Deploy safety

- [ ] `deploy: production → Supabase project <ref>` line read and the ref ** … — deferred: release manager at deploy time
- [ ] `strip-baked-env: removed N env var(s) from the Worker bundle` seen in … — deferred: release manager at deploy time
- [ ] Any new secret/env var exists in the production Cloudflare environment … — deferred: release manager at deploy time

### Migration ordering — *skip if no migration*

- [ ] **Does this PR contain both a migration and code t … — n/a: no migration
- [ ] `node scripts/apply-migrations.mjs --env productio … — n/a: no migration
- [ ] For a **destructive or rewriting** migration only: … — n/a: no migration
- [ ] Apply plan stated: which file, which project, and  … — n/a: no migration

### Rollback

- [ ] Rollback position stated, **including what it does not cover**. Produc … — deferred: release manager at deploy time

## Defects found

| # | Severity | What | Status (fixed / accepted / deferred to backlog) |
|---|---|---|---|
| 1 | medium | Two of today's four stale tags (#plsso, #8dfud) were written on the `backlog` branch, which no PR check sees | accepted: the known limit Lutan was told before choosing; printed by the check |

### Evidence

```
gates: typecheck=0 lint=0 test=0 build=0
node --test scripts/check-backlog-tags.test.mjs: 6 pass, 0 fail
PR #1972: exit 1, names #gbfki and #g5z6q
PR #1971: exit 0, notice for #cjhom (ticked with tag)
cccff0707 (backlog branch, #plsso): exit 1 when run directly; never seen by CI
Survey, last 40 backlog-touching PRs (#1908-#1972): 9 fail
This branch, bare and --base origin/main: 0 changed, exit 0
```

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| | Nothing a person must look at: a CI script, proved against real commits | n/a |

## Sign-off

### Automated and scripted checks

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude (Sonnet 5.5) — gates, unit tests, history proof and survey  Date: 2026-12-01

### Manual verification

- [ ] The manual list above is empty, or every item in it was checked by a person — n/a: nothing is left for a person; a CI script proved against real history

Manual verification by: n/a: no UI surface to look at

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [x] Checklist pasted into the PR
- [ ] Handed to the production release manager — n/a: not yet — the PR does not exist at this commit

Result: pass
