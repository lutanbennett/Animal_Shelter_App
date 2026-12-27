# Feature test plan — trnam-names

## Header

| | |
|---|---|
| Feature | Translations page: record names and card-gated links for six more kinds (#trnam t2) |
| Backlog item | `docs/backlog.md` → **The Translations page shows a code instead of a name for six kinds of record** (ticked) |
| Branch / worktree | `claude/trnam-names` @ `C:\Development\Animal_Shelter_trnam-names` |
| Dev server | `npm run dev -- --port 3007` → `http://localhost:3007` |
| PR | opened from this branch |
| Tested by / date | Claude / 2026-12-27 |
| Carries a migration? | yes, 0648 |
| Tested at SHA | `3efd909ee` |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for — enclosures, appeals, donation channels, fundraising events, merchandise products and shop links get a record name and a link on the Translations page, drawn only when the login's cards open the record
- [x] Files/areas touched listed — `supabase/migrations/0648_translation_queue_names_six_more_kinds.sql`, `src/lib/translations/record-access.ts`, `record-names.test.mjs`, `types.ts`, `src/app/management/translations/page.tsx`, `TranslationQueue.tsx`, `src/lib/releases.ts`, backlog files
- [x] Cards affected identified — no card gains or loses anything; the "open record" link now asks the activity the record's page asks, so a login holding only Translations no longer sees links it could not use; Admin sees every link; the signed-out public is not affected
- [x] Anything explicitly **out of scope** written down — the Product site section of Translations; `worker/`; the labels half of the page (its links were already card-gated)

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — `origin/main` merged in before the gates
- [x] `node scripts/gates.mjs` ends with one line of the shape `gates: typecheck=<N> lint=<N> test=<N> build=<N>` — all four exit 0:

```
=== gates: typecheck exited 0 after 147s
=== gates: lint exited 0 after 346s
=== gates: test exited 0 after 159s
=== gates: build exited 0 after 322s
gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data

- [x] Migration number is one above the highest on `main`, and no other in-flight branch carries one — `check-migration-numbers.mjs` ok for 0648
- [x] `node scripts/apply-migrations.mjs --status` reviewed before applying
- [ ] `node scripts/apply-migrations.mjs --dry-run` reviewed — n/a: a view replacement with unchanged columns, applied straight to dev
- [x] Applied to **dev** and recorded in `schema_migrations`
- [x] File is re-runnable — `create or replace view`
- [x] Existing rows still read correctly after the change — counted on dev: every row of the five kinds that had rows got a label and a path (appeals 2, donation channels 1, enclosures 8, events 10, products 5)
- [x] Constraints and defaults exercised against real rows — no constraints added; the shelter filter was checked with `request.jwt.claims` role=anon: 369 rows visible, 0 of them a shelter's (all platform_content)
- [x] Down-migration written, or the reason one is not needed is stated — re-create the view from 0522; stated in the file header
- [x] Production apply plan stated for the release manager — apply 0648 to production before or with the deploy; either order is safe, since the columns are unchanged

## 4. Functional checks

- [x] Happy path works end to end — driven headless Chrome on dev as Admin: one link each for donation channel, appeal, event, merchandise product and enclosure opened its page with status 200
- [ ] Data persists — n/a: read-only change, nothing is written
- [ ] Create / edit / delete all exercised — n/a: no controls added or changed apart from the link
- [x] Empty state renders sensibly — a row with no record name still falls back to the text to translate (#2820, `heading.test.mjs`)
- [ ] Invalid input is rejected with a readable message — n/a: no input added
- [x] Boundary cases checked — unknown kind, missing path and no permissions give no link (`record-names.test.mjs`)

### Role access matrix

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| admin | `/management/translations` | names and links | pass (338 card links drawn) |
| exactly `translations` | `/management/translations` | names, no record links | pass (32 new-named cards, 0 links) |
| signed out | `/management/translations` | refused as before | n/a: page gate untouched |

- [x] Every login above tested — Admin and the translations-only login
- [ ] A login that should not have access is blocked server-side — n/a: the record pages' own checks are untouched; hiding the link is a courtesy

## 5. Cross-cutting

- [ ] Nav entry correct — n/a: no nav change
- [ ] Manual updated — n/a: the manual does not describe card headings or which kinds link
- [ ] Translatable strings go through the translation path — n/a: no new label; the "open record" text already exists in both dictionaries
- [ ] Mobile viewport (375px) — n/a: same element, different text
- [ ] Browser console clean — n/a: not inspected in the driven run
- [ ] Network clean — n/a: no request added

## 6. Regression

- [x] The pages nearest the change still work — Translations page with `?show=all`, and the record pages opened from it
- [ ] Any shared file touched checked from a second page — n/a: `releases.ts` data only
- [x] Every fault leaves a test — `src/lib/translations/record-names.test.mjs` fails when a kind in `translatable_fields` has no name, link or card rule (it failed against the first, unedited migration)
- [x] Nothing merged from `main` during `sync` was broken by this branch — gates pass after the merge

## 7. Documentation

- [x] Backlog item ticked in `docs/backlog.md` **on this branch**
- [ ] Non-obvious design choices added as a new file in `docs/decisions/` — n/a: recorded in the header of `record-access.ts` and the migration
- [ ] `README.md` still accurate — n/a: not mentioned there
- [x] **Release notes.** a line was added to `unreleased` in `src/lib/releases.ts`
- [x] Commit messages say why, not just what
- [x] **Claims in commit messages and `docs/decisions.md` were measured, not reasoned.** The counts and results above came from dev

## 8. Pre-production gate

### Tested build

- [ ] Tested SHA recorded in the header — deferred: release manager
- [ ] Deployed SHA matches the tested SHA — deferred: release manager

### On the deployed build

- [ ] Deployed to test — deferred: release manager
- [ ] Smoke-tested on `test.lannacare.org` — deferred: release manager
- [ ] Timezone-sensitive behaviour proved — n/a: no dates involved
- [ ] For a boundary or banding change, the assertions cover both edges — n/a: no threshold
- [ ] Evidence pasted into this plan is the tool's actual output, unedited — n/a: the gates block is pasted as printed
- [ ] Public pages re-checked — n/a: no public page touched

### Deploy safety

- [ ] `deploy: production → Supabase project <ref>` line read — deferred: release manager
- [ ] `strip-baked-env` seen in the deploy output — deferred: release manager
- [ ] Any new secret/env var exists in the production Cloudflare environment — n/a: none added

### Migration ordering

- [ ] Does this PR contain both a migration and code that reads it? — deferred: release manager (yes; the code tolerates the old view, which only returns null names, so either order works)
- [ ] `apply-migrations.mjs --env production --dry-run` clean — deferred: release manager
- [ ] Production backup fresh for a destructive migration — n/a: not destructive
- [ ] Apply plan stated — deferred: release manager (apply 0648 with the release)

### Rollback

- [ ] Rollback position stated — n/a: revert the commit; the view can be re-created from 0522

## Defects found

| # | Severity | What | Status |
|---|---|---|---|
| 1 | medium | The first 0648 was applied to dev without the new cases (a text replace missed on CRLF) | fixed: caught by the new test, row forgotten on dev and re-applied |

## Left for manual verification

- Shop links have no rows on dev, so their name and link are proved by the test reading the SQL, not by a live row.

- [x] The manual list above is empty, or every item in it was checked by a person — n/a: nothing needs a person to look; the one limit is stated above

Manual verification by: n/a: nothing for a person to look at beyond the driven check above

Automated checks by: Claude  Date: 2026-12-27

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [ ] Checklist pasted into the PR — n/a: the plan is in the branch
- [ ] Handed to the production release manager — pending: at release time

Result: pass

Release manager acknowledgement: pending: at release time
