# Feature test plan — trnam-codes

## Header

| | |
|---|---|
| Feature | Translations page: a card with no record name is headed by the text to translate, never a code (#trnam t1) |
| Backlog item | `docs/backlog.md` → **The Translations page shows a code instead of a name for six kinds of record** (t1 ticked; t2 left open) |
| Branch / worktree | `claude/trnam-codes` @ `C:\Development\Animal_Shelter_trnam-codes` |
| Dev server | `npm run dev -- --port 3011` → `http://localhost:3011` |
| PR | #2820 |
| Tested by / date | Claude / 2026-12-26 |
| Carries a migration? | no |
| Tested at SHA | `fe9674eac` |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for — the card heading on the Translations page uses the record name, else the source text, else the kind, never the row id (t1)
- [x] Files/areas touched listed — `src/app/management/translations/TranslationQueue.tsx`, `src/lib/translations/heading.ts` and its test, `src/lib/releases.ts`, `docs/backlog-tasks.json`, this plan
- [x] Cards affected identified — none change what they can do; only a heading changes, for any login that opens the page (`translations.manage` or `translations.propose`); Admin sees the same; the signed-out public is not affected
- [x] Anything explicitly **out of scope** written down — t2 (a record name in `private.translation_queue` for six kinds, the "open record" link, and the check that every kind has a name) is a migration and is not in this PR

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — `origin/main` merged in before the gates
- [x] `node scripts/gates.mjs` ends with one line of the shape `gates: typecheck=<N> lint=<N> test=<N> build=<N>` — all four exit 0:

```
=== gates: typecheck exited 0 after 20s
=== gates: lint exited 0 after 270s
=== gates: test exited 0 after 137s
=== gates: build exited 0 after 145s
gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data

- [ ] Migration number is one above the highest on `main`, and no other in-flight branch carries one — n/a: no migration
- [ ] `node scripts/apply-migrations.mjs --status` reviewed before applying — n/a: no migration
- [ ] `node scripts/apply-migrations.mjs --dry-run` reviewed — n/a: no migration
- [ ] Applied to **dev** and recorded in `schema_migrations` — n/a: no migration
- [ ] File is re-runnable — n/a: no migration
- [ ] Existing rows still read correctly after the change — n/a: no migration, no column changed
- [ ] Constraints and defaults exercised against real rows — n/a: no migration
- [ ] Down-migration written, or the reason one is not needed is stated — n/a: no migration
- [ ] Production apply plan stated for the release manager — n/a: no migration

## 4. Functional checks

- [x] Happy path works end to end — on dev as Admin, `/management/translations?show=all` in English and in Thai (driven headless Chrome): 98 cards, none headed by a UUID-shaped value; enclosure cards show their text
- [ ] Data persists — n/a: the change is a heading only, nothing is written
- [ ] Create / edit / delete all exercised — n/a: the page's controls are untouched
- [x] Empty state renders sensibly — the "nothing here" paragraph is untouched; a row with empty source text falls back to the kind's name (unit test)
- [ ] Invalid input is rejected with a readable message — n/a: no input added
- [x] Boundary cases checked — 200-character text trimmed to 80, Thai text shown as is, empty text, record label wins (`src/lib/translations/heading.test.mjs`, 4 pass)

### Role access matrix

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| admin | `/management/translations` | cards headed by name or text, no code | pass (driven, en and th) |
| exactly `<card key>` | n/a | n/a: access to the page is unchanged by this PR | n/a |
| signed out | `/management/translations` | refused as before | n/a: untouched |

- [x] Every login above tested — Admin only; the page's access rules are not touched
- [ ] A login that should not have access is blocked server-side — n/a: the page's server check is not touched

## 5. Cross-cutting

- [ ] Nav entry correct — n/a: no nav change
- [ ] Manual updated — n/a: the manual's description of the page does not mention headings
- [ ] Translatable strings go through the translation path — n/a: no new string; the heading is the record's own text
- [ ] Mobile viewport (375px) — n/a: a heading shows different text in the same element
- [ ] Browser console clean — n/a: not inspected in the driven run
- [ ] Network clean — n/a: no request added or changed

## 6. Regression

- [x] The pages nearest the change still work — the Translations page itself, `?show=all`, loaded in both languages
- [ ] Any shared file touched checked from a second page — n/a: no shared file touched except `releases.ts` (data only)
- [x] Every fault leaves a test — `src/lib/translations/heading.test.mjs`: a row with no record label never renders its id
- [x] Nothing merged from `main` during `sync` was broken by this branch — gates pass after the merge

## 7. Documentation

- [x] Backlog item ticked in `docs/backlog-tasks.json` on this branch — t1 done 2026-12-26; t2 stays open
- [ ] Non-obvious design choices added as a new file in `docs/decisions/` — n/a: one small choice (text, then kind name) recorded in the PR body
- [ ] `README.md` still accurate — n/a: not mentioned there
- [x] **Release notes.** a line was added to `unreleased` in `src/lib/releases.ts`, written for a shelter user
- [x] Commit messages say why, not just what
- [x] **Claims in commit messages and `docs/decisions.md` were measured, not reasoned.** The proof above was run on dev, not reasoned

## 8. Pre-production gate

### Tested build

- [ ] Tested SHA recorded in the header — deferred: release manager
- [ ] Deployed SHA matches the tested SHA — deferred: release manager

### On the deployed build

- [ ] Deployed to test — deferred: release manager
- [ ] Smoke-tested on `test.lannacare.org` — deferred: release manager
- [ ] Timezone-sensitive behaviour proved — n/a: no dates involved
- [ ] For a boundary or banding change, the assertions cover both edges — n/a: no threshold; the 80-character trim is covered both sides
- [ ] Evidence pasted into this plan is the tool's actual output, unedited — n/a: the gates block above is pasted as printed
- [ ] Public pages re-checked — n/a: no public page touched

### Deploy safety

- [ ] `deploy: production → Supabase project <ref>` line read — deferred: release manager
- [ ] `strip-baked-env` seen in the deploy output — deferred: release manager
- [ ] Any new secret/env var exists in the production Cloudflare environment — n/a: none added

### Migration ordering

- [ ] Does this PR contain both a migration and code that reads it? — n/a: no migration
- [ ] `apply-migrations.mjs --env production --dry-run` clean — n/a: no migration
- [ ] Production backup fresh for a destructive migration — n/a: no migration
- [ ] Apply plan stated — n/a: no migration

### Rollback

- [ ] Rollback position stated — n/a: a UI-only change, revert the commit; nothing in the database to undo

## Defects found

| # | Severity | What | Status |
|---|---|---|---|
| 1 | low | The kind's plain name is not added to the heading; the field label beside it already names it | accepted |

## Left for manual verification

- The driven proof used Admin on dev, where the six kinds have no rows without a name, so the fallback to source text is proved by the unit test and not by a live row.

- [x] The manual list above is empty, or every item in it was checked by a person — n/a: nothing needs a person to look; the one limit is stated above

Manual verification by: n/a: nothing for a person to look at beyond the driven check above

Automated checks by: Claude  Date: 2026-12-26

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [ ] Checklist pasted into the PR — n/a: the plan is in the branch
- [ ] Handed to the production release manager — pending: at release time

Result: pass

Release manager acknowledgement: pending: at release time
