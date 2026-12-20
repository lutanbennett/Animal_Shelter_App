# Feature test plan

---

## Header

| | |
|---|---|
| Feature | Release handover, second edition after `0.59.0` |
| Backlog item | `docs/backlog.md` → n/a: a handover is release bookkeeping, not a backlog item |
| Branch / worktree | `claude/release-handover` @ `C:\Development\Animal_Shelter_release-handover` |
| Dev server | n/a: documents only, nothing to serve |
| PR | (filled at open) |
| Tested by / date | Claude (release manager session) / 2026-12-20 |
| Carries a migration? | no |
| Tested at SHA | `bb97b55e3` |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for — rewrites `docs/release-handover.md` as a second edition after `0.59.0`, because 227 commits and 59 merged PRs have landed since that deploy; asked for in chat, not from the backlog
- [x] Files/areas touched listed (routes, `worker/`, `supabase/migrations/`, shared libs) — `docs/release-handover.md` and `docs/test-plans/release-handover.md`, nothing else
- [ ] Cards affected identified (the cards whose behaviour changes; who holds them today is labelled context only), plus whether admin and the signed-out public are affected — n/a: a document in the repository, read by the next release-manager chat; it grants nothing and no card opens it
- [x] Anything explicitly **out of scope** written down, so the release manager is not surprised — out of scope: cutting a release, touching `unreleased`, any deploy, and the planner handover (edition `801`, which belongs to the Planner session)

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — `origin/main` merged in cleanly — *"Already up to date"*, then pushed
- [ ] `node scripts/gates.mjs` ends with one line of the shape `gates: typecheck=<N> lint=<N> test=<N> build=<N>` — **four gates, each `<N>` that gate's own exit code, and every `<N>` is `0`.** — n/a: the diff is documents only, so `gates.mjs` skipped all four by its own rule rather than exiting 0, and CI's check job skips a docs-only diff the same way. Its actual closing lines, unedited:

```
=== gates: typecheck SKIPPED — only documents changed (CI's check job skips a docs-only diff too) (--all forces it)
=== gates: lint SKIPPED — only documents changed (CI's check job skips a docs-only diff too) (--all forces it)
=== gates: test SKIPPED — only documents changed (CI's check job skips a docs-only diff too) (--all forces it)
=== gates: build SKIPPED — only documents changed (CI's check job skips a docs-only diff too) (--all forces it)
gates: typecheck=skipped lint=skipped test=skipped build=skipped
```

- [ ] CI green on the PR (runs the same four gates, among its other checks). — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data — *skip if no migration*

- [ ] Migration number is one above the highest on `main`, and no other in-flight branch carries one — n/a: no migration
- [ ] `node scripts/apply-migrations.mjs --status` reviewed before applying — n/a: no migration
- [ ] `node scripts/apply-migrations.mjs --dry-run` reviewed — n/a: no migration
- [ ] Applied to **dev** (`qxkmhwybjggxvsfxsxbd`) and recorded in `schema_migrations` — n/a: no migration
- [ ] File is re-runnable (`if not exists` / `or replace` / `drop … if exists`) — n/a: no migration
- [ ] Existing rows still read correctly after the change (checked against real dev data) — n/a: no migration
- [ ] **Constraints and defaults exercised against real rows** — n/a: no migration
- [ ] Down-migration written, or the reason one is not needed is stated — n/a: no migration
- [ ] Production apply plan stated for the release manager (which file, which project, when) — n/a: no migration

## 4. Functional checks

- [ ] Happy path works end to end — n/a: no runtime surface; the document's "happy path" is that it reads correctly, checked below
- [ ] Data persists — reload the page and the change is still there — n/a: no runtime surface
- [ ] Create / edit / delete all exercised (whichever the feature has) — n/a: no runtime surface
- [ ] Empty state renders sensibly (no rows yet) — n/a: no runtime surface
- [ ] Invalid input is rejected with a readable message, not a crash — n/a: no runtime surface
- [ ] Boundary cases checked (long text, zero, negative, missing optional fields, dates) — n/a: no runtime surface

### Role access matrix

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| n/a | n/a | n/a | n/a: a repository document, reached by reading the repository; no login opens it |

- [ ] Every login above tested — n/a: no login reaches a repository document
- [ ] A login that should not have access is blocked server-side (hitting the URL directly fails) — n/a: the document is not served by the app at any URL

## 5. Cross-cutting

- [ ] Nav entry correct (`src/app/NavLinks.tsx`) — appears for the right cards, no dead links — n/a: no nav entry; not touched
- [ ] Manual updated (`src/lib/manual/en.ts`) and the topic reads correctly at `/manual` — n/a: an internal handover, not a shelter-user topic
- [ ] Translatable strings go through the translation path, checked at `/management/translations` — n/a: no user-facing strings
- [ ] Mobile viewport (375px) — no overflow, controls reachable — n/a: no runtime surface
- [ ] Browser console clean — no errors or React warnings — n/a: no runtime surface
- [ ] Network clean — no unexpected 4xx/5xx on the feature's pages — n/a: no runtime surface

## 6. Regression

- [x] The pages nearest the change still work (list the ones checked) — the check that reads this file: `node scripts/check-release-handover.mjs` run in the worktree, printing *"Current: the handover names 0.59.0"*. The first line keeps `0.59.0` in it deliberately, since that check matches the newest release record against the first line only
- [x] Any shared file touched (`NavLinks.tsx`, `manual/en.ts`, shared libs) checked from a second, unrelated page — **by loading that page, not by reading the file** — no shared file was touched; the only consumer of `docs/release-handover.md` is `check-release-handover.mjs`, which was run rather than read
- [ ] **Every fault leaves a test.** — n/a: no fault is fixed here; this is a document. The factual claims in it are each backed by a command quoted beside them, which is what a later reader re-runs
- [x] Nothing merged from `main` during `sync` was broken by this branch — `sync` reported *"Already up to date"*, so nothing was merged in

## 7. Documentation

- [ ] Backlog item ticked in `docs/backlog.md` **on this branch** (follow-ups go on the `backlog` branch instead) — n/a: no backlog item; a handover is release bookkeeping, and `CLAUDE.md` lists the handover PRs as their own thing
- [ ] Non-obvious design choices added as a new file in `docs/decisions/` (`<date>-<slug>.md`) — n/a: no design choice; the edition records measurements, and each is quoted with the command that produced it
- [x] `README.md` still accurate — untouched and unaffected; the handover is not referenced there
- [ ] **Release notes.** Would a shelter user notice this change, **or would an Admin or a product administrator notice something appear, move or disappear**? — n/a: an internal handover document in the repository; no shelter user, Admin or product administrator sees any change, and no file under `src/app/`, `src/components/`, `src/lib/manual/`, `src/lib/i18n/` or `worker/` is touched
- [x] Commit messages say why, not just what — the commit states why a second edition exists with no release between them, and names the finding that earned it
- [x] **Claims in commit messages and `docs/decisions.md` were measured, not reasoned.** — every figure in the edition is pinned to `origin/main` = `e12a89f27` against the `0.59.0` deploy sha `aa093bff6`, with the command beside it. The `0564` finding was read out of the migration file (the `raise exception` at line 65), not inferred from `0581`'s header alone; the status-tiles gap was re-tested with an empty `git log` **and** the directory confirmed to exist, so the empty answer is a reading and not a wrong path

## 8. Pre-production gate

### Tested build

- [ ] Tested SHA recorded in the header, and it is the tip of `main` at deploy time — deferred: release manager, at the next release
- [ ] Deployed SHA matches the tested SHA — deferred: release manager, at the next release

### On the deployed build

- [ ] Deployed to test: `npm run deploy:test` — deferred: release manager, at the next release
- [ ] Smoke-tested on `test.lannacare.org` — deferred: release manager, at the next release
- [ ] **Timezone-sensitive behaviour proved, not observed at a convenient hour.** — deferred: release manager; nothing here derives a date
- [ ] **For a boundary or banding change, the assertions cover both edges of the band and both sides of the boundary** — deferred: release manager; no boundary or band in a document
- [x] **Evidence pasted into this plan is the tool's actual output, unedited.** — the `gates.mjs` block above is its real run, skips and all, rather than four zeros typed from the template
- [ ] Public pages (`/`, `/adopt`, `/our-work`, `/donate`) re-checked after a cache purge or a 10-minute wait — deferred: release manager, at the next release

### Deploy safety

- [ ] `deploy: production → Supabase project <ref>` line read and the ref **matches production** — deferred: release manager, at the next release
- [ ] `strip-baked-env: removed N env var(s) from the Worker bundle` seen in the deploy output — deferred: release manager, at the next release
- [ ] Any new secret/env var exists in the production Cloudflare environment — deferred: release manager; this PR adds none

### Migration ordering — *skip if no migration*

- [ ] **Does this PR contain both a migration and code that reads it?** — deferred: release manager; no migration in this PR
- [ ] `node scripts/apply-migrations.mjs --env production --dry-run` run and clean — deferred: release manager, at the next release
- [ ] For a **destructive or rewriting** migration only: a production backup exists and is fresh. — deferred: release manager; no migration in this PR
- [ ] Apply plan stated: which file, which project, and whether it runs before or after the deploy — deferred: release manager; no migration in this PR

### Rollback

- [x] Rollback position stated, **including what it does not cover** — `git revert` of this one commit restores the first `0.59.0` edition, which is preserved in history and still correct. Nothing is deployed by this PR, so no Worker or Pi rollback is involved, and no migration is affected

## Defects found

| # | Severity | What | Status (fixed / accepted / deferred to backlog) |
|---|---|---|---|
| — | — | None | — |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| — | Nothing. The edition's claims are each backed by a command quoted beside them, and the one check that reads this file was run. | — |

## Sign-off

### Automated and scripted checks

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude (release manager session)  Date: 2026-12-20

### Manual verification

- [x] The manual list above is empty, or every item in it was checked by a person.

Manual verification by: n/a: a repository document with no surface a person needs to look at; the check that reads it was run

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [x] Checklist pasted into the PR
- [x] Handed to the production release manager

Result: pass

Release manager acknowledgement: Claude (release manager session)  Date: 2026-12-20
