# Feature test plan

---

## Header

| | |
|---|---|
| Feature | Record that the document-recognition capability is not here yet, and that designs made now must not foreclose it |
| Backlog item | `docs/backlog.md` → none, on purpose: it extends the guiding vision Lutan gave as *"not a backlog item in its own right"* (PR #2372) |
| Branch / worktree | `claude/document-first-design` @ `C:\Development\Animal_Shelter_document-first-design` |
| Dev server | not started — no runtime surface in this change |
| PR | see the PR this plan is committed on |
| Tested by / date | Claude (document-first-design session) / 2026-12-14 |
| Carries a migration? | no |
| Tested at SHA | the tip of `claude/document-first-design` at merge |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for — it adds one subsection to `docs/decisions/2026-12-14-document-first.md` and two bullets to the `CLAUDE.md` *Document first* section, recording Lutan's point of 2026-12-14 that the recognition hangs off `#z04wr` plus a hardware purchase and that designs made now must assume the capability arrives
- [x] Files/areas touched listed — `CLAUDE.md` (two bullets appended to the existing *Document first* section) and `docs/decisions/2026-12-14-document-first.md` (one new subsection after *What it means in practice*). No routes, no `worker/`, no migrations, no shared libs
- [x] Cards affected identified — none: no code, no page and no permission is touched. Admin and the signed-out public are unaffected
- [x] Anything explicitly **out of scope** written down — nothing is built and no backlog item is filed; the five points are written as design instructions to check when in the relevant file, explicitly **not** as claims about what the code does today, because none of them was verified against the codebase in this PR

## 2. Automated gates

- [ ] `node scripts/worktree.mjs sync` — n/a: the worktree was cut from the merge commit of PR #2372, which is `origin/main`'s tip for the files this PR touches, and `git log -1` confirmed it; nothing has merged since
- [x] `node scripts/gates.mjs` — all four gates reported, each skipped **by the gates script itself** on a docs-only diff, which is also what CI's check job does. Run output, unedited:

```
=== gates: typecheck SKIPPED — only documents changed (CI's check job skips a docs-only diff too) (--all forces it)
=== gates: lint SKIPPED — only documents changed (CI's check job skips a docs-only diff too) (--all forces it)
=== gates: test SKIPPED — only documents changed (CI's check job skips a docs-only diff too) (--all forces it)
=== gates: build SKIPPED — only documents changed (CI's check job skips a docs-only diff too) (--all forces it)
gates: typecheck=skipped lint=skipped test=skipped build=skipped
```

  Worth recording rather than hiding: this worktree's `npm ci` was interrupted when the session that created it ended, so `node_modules/.bin/next` is absent. It does not affect the line above — the skip is on the docs-only diff, not on a missing install, and no gate needed `node_modules` because none ran. CI installs its own. **If a later change on this branch touches code, run `npm ci` first**, because a half-installed tree is exactly the trap that reads as a passing gate.

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data

- [ ] Migration number is one above the highest on `main` — n/a: no migration
- [ ] `node scripts/apply-migrations.mjs --status` reviewed before applying — n/a: no migration
- [ ] `node scripts/apply-migrations.mjs --dry-run` reviewed — n/a: no migration
- [ ] Applied to **dev** and recorded in `schema_migrations` — n/a: no migration
- [ ] File is re-runnable — n/a: no migration
- [ ] Existing rows still read correctly after the change — n/a: no migration, and no code reads any row differently
- [ ] Constraints and defaults exercised against real rows — n/a: no migration
- [ ] Down-migration written, or the reason one is not needed is stated — n/a: no migration
- [ ] Production apply plan stated for the release manager — n/a: no migration

## 4. Functional checks

- [ ] Happy path works end to end — n/a: no runtime behaviour changes; the deliverable is prose in two documents
- [ ] Data persists — n/a: nothing is written at runtime
- [ ] Create / edit / delete all exercised — n/a: no feature surface
- [ ] Empty state renders sensibly — n/a: no feature surface
- [ ] Invalid input is rejected with a readable message — n/a: no input
- [ ] Boundary cases checked — n/a: no input

### Role access matrix

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| n/a | n/a: no page, route or permission is touched | unchanged | unchanged |

- [ ] Every login above tested — n/a: no page, route or permission is touched by this change
- [ ] A login that should not have access is blocked server-side — n/a: no page, route or permission is touched by this change

## 5. Cross-cutting

- [ ] Nav entry correct — n/a: `src/app/NavLinks.tsx` untouched
- [ ] Manual updated — n/a: nothing a shelter user does changes, so there is no manual topic to write
- [ ] Translatable strings go through the translation path — n/a: no user-facing strings
- [ ] Mobile viewport (375px) — n/a: no rendered surface
- [ ] Browser console clean — n/a: no rendered surface
- [ ] Network clean — n/a: no rendered surface

## 6. Regression

- [x] The pages nearest the change still work — n/a by nature, so instead both documents were re-read after writing: `grep -n "^## "` on the decision file shows the new subsection sitting between *What it means in practice* and *Where we actually are, measured 2026-12-14*, with every other heading intact, and the quoted sentence matches his message word for word
- [x] Any shared file touched checked from a second, unrelated page — `CLAUDE.md` is read by sessions, not by the app. The insert anchored on `## Where am I?`, asserted unique before writing, and `grep -n "^## " CLAUDE.md` confirms every other section heading survived; the two bullets sit inside the existing *Document first* section rather than starting a new one, which was the point
- [x] Nothing merged from `main` during `sync` was broken by this branch — the branch adds prose to one document and one section; it touches no file any merged work compiles against

## 7. Documentation

- [ ] Backlog item ticked in `docs/backlog.md` **on this branch** — n/a: Lutan gave the vision explicitly as not a backlog item, so there is nothing to tick; both documents record that framing in his own words so a later session does not file one
- [x] Non-obvious design choices added as a new file in `docs/decisions/` — this PR extends `docs/decisions/2026-12-14-document-first.md` rather than adding a second file, deliberately: a second decision on the same vision two hours later is how an item accumulates six dated notes nobody reads, which `CLAUDE.md` names as its own fault
- [x] `README.md` still accurate — unchanged by this PR and still accurate; it describes how the app is run and deployed, none of which this touches
- [ ] **Release notes.** — n/a: nothing appears, moves or disappears for a shelter user, an Admin or a product administrator. The change is prose in two documents that only Claude sessions read; `src/app/`, `src/components/`, `src/lib/manual/`, `src/lib/i18n/` and `worker/` are untouched
- [x] Commit messages say why, not just what
- [x] **Claims in commit messages and `docs/decisions.md` were measured, not reasoned.** This PR deliberately makes **no** new factual claim about the codebase. The five design points are written as instructions to check when in the relevant file, and both the decision file and the `CLAUDE.md` bullets say so in terms — because provenance, document retention and re-run behaviour were **not** verified here, and asserting them would have been exactly the fault this line guards

## 8. Pre-production gate

### Tested build

- [ ] Tested SHA recorded in the header, and it is the tip of `main` at deploy time — n/a: documents only, nothing is deployed from this PR
- [ ] Deployed SHA matches the tested SHA — n/a: documents only, nothing is deployed from this PR

### On the deployed build

- [ ] Deployed to test — n/a: documents only; no build artifact changes
- [ ] Smoke-tested on `test.lannacare.org` — n/a: documents only; no build artifact changes
- [ ] Timezone-sensitive behaviour proved — n/a: no logic, no dates derived at runtime
- [ ] Boundary or banding change assertions — n/a: no thresholds, bands or boundaries
- [x] Evidence pasted into this plan is the tool's actual output, unedited — the gates block in section 2 is the run's own output, pasted unedited
- [ ] Public pages re-checked after a cache purge — n/a: no public page changes

### Deploy safety

- [ ] `deploy: production → Supabase project <ref>` line read and the ref matches production — n/a: nothing is deployed from this PR
- [ ] `strip-baked-env` seen in the deploy output — n/a: nothing is deployed from this PR
- [ ] Any new secret/env var exists in the production Cloudflare environment — n/a: no new secrets or environment variables

### Migration ordering

- [ ] Does this PR contain both a migration and code that reads it? — n/a: no migration and no code
- [ ] `--env production --dry-run` run and clean — n/a: no migration
- [ ] Production backup fresh for a destructive migration — n/a: no migration
- [ ] Apply plan stated — n/a: no migration

### Rollback

- [x] Rollback position stated, including what it does not cover — reverting the merge commit removes the subsection and the two bullets and nothing else; no schema, no deployed artifact and no user-visible state is involved, so there is nothing a rollback would fail to cover

## Defects found

| # | Severity | What | Status (fixed / accepted / deferred to backlog) |
|---|---|---|---|
| — | — | none | — |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| 1 | That the five design points are the right reading of his sentence. The quote is his; the four concrete forms and the named trap are this session's inference from it, and whether they are what he meant by *"consider in our design how can we make the system capable"* is his call | `docs/decisions/2026-12-14-document-first.md`, section *The recognition is not here yet* |

## Sign-off

### Automated and scripted checks

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude (document-first-design session)  Date: 2026-12-14

### Manual verification

- [ ] The manual list above is empty, or every item in it was checked by a person — pending: Lutan reading back the five design points and saying whether they are the right reading of his sentence

Manual verification by: pending: Lutan to confirm the five design points are the right reading of his sentence

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [x] Checklist pasted into the PR
- [x] Handed to the production release manager — n/a by nature, and stated for them anyway: this PR deploys nothing and carries no migration

Result: pass
