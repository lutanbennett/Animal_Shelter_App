# Feature test plan

## Header

| | |
|---|---|
| Feature | Move a shelter's Google Drive onto the platform account (`drive-move-to-platform-account.mjs`) |
| Backlog item | `docs/backlog.md` → `#eqzfp` (the storage decision this follows from); not ticked — see §7 |
| Branch / worktree | `claude/drive-to-platform` @ `C:\Development\Animal_Shelter_drive-to-platform` |
| Dev server | n/a: no UI surface; this is an operator script run from a keyboard |
| PR | opened after this commit; number added by the PR body, not re-edited here |
| Tested by / date | Claude (backlog-manager session) / 2026-12-06 |
| Carries a migration? | no |
| Tested at SHA | `a4ba73549` — the commit the gates above actually ran against. The only commit after it is the one that writes this block into this file, which changes no code |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for — a script that copies a shelter's Drive tree from the `GOOGLE_OAUTH_*` account to the `BACKUP_GOOGLE_OAUTH_*` (platform) account and then repoints the database at it, so a shelter is not limited by one person's 15 GB
- [x] Files/areas touched listed — `scripts/drive-move-to-platform-account.mjs` (new), `.gitignore` (one rule). No route, no component, no shared lib, no `worker/`, no migration
- [x] Cards affected identified — **none.** The script runs from a keyboard with the environment's own credentials and `SUPABASE_ACCESS_TOKEN`; it has no page, no action and no RPC, so there is nothing for a card to govern. Admin and the signed-out public are unaffected by the code; both see the *result* of running it, which is the shelter's files being served from a different Google account
- [x] Anything explicitly **out of scope** written down — (a) the Drive-space tile still reports the whole platform account's 400 GB rather than the shelter's allocation; that is filed as `#shqta` and is deliberately not fixed here. (b) The two `platform_content.drive_file_id` rows are left on the source account on purpose (`#pdsit`) — see §6. (c) The storage abstraction itself (`#eqzfp`) is untouched; this is the interim answer, not that work

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — `origin/main` merged in cleanly (20 files changed, 914 insertions, no conflicts; pushed)
- [x] `node scripts/gates.mjs` ends with one line of the shape `gates: typecheck=<N> lint=<N> test=<N> build=<N>`

```
=== gates: typecheck — npm run typecheck
=== gates: typecheck exited 0 after 28s
=== gates: lint — npm run lint
=== gates: lint exited 0 after 232s
=== gates: test — npm test
=== gates: test exited 0 after 109s
=== gates: build — npm run build
=== gates: build exited 0 after 165s
gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data — *skip if no migration*

- [ ] Migration number is one above the highest on `main` — n/a: no migration
- [ ] `node scripts/apply-migrations.mjs --status` reviewed before applying — n/a: no migration
- [ ] `node scripts/apply-migrations.mjs --dry-run` reviewed — n/a: no migration
- [ ] Applied to **dev** and recorded in `schema_migrations` — n/a: no migration
- [ ] File is re-runnable — n/a: no migration
- [ ] Existing rows still read correctly after the change — n/a: no migration. The script *writes* rows, and that write is covered in §4
- [ ] **Constraints and defaults exercised against real rows** in a `begin; … rollback;` harness — n/a: no migration. The script's own database write is a single statement batch, verified by reading the row back; see §4
- [ ] Down-migration written, or the reason one is not needed is stated — n/a: no migration. The undo for a *run* is the id map, which is kept beside the checkout and is what `--prior` consumes
- [ ] Production apply plan stated for the release manager — n/a: no migration

## 4. Functional checks

This script was run for real against **production** on 2026-12-06, which is
stronger evidence than any rehearsal and is what these ticks rest on.

- [x] Happy path works end to end — dry run, `--apply` and `--go-live` all run against production for shelter `lanna`: 365 folders and 1,015 files copied (1.12 GB), `Copied N files this run; 0 failed`, then 1,381 id pairs remapped and the row read back
- [x] Data persists — reload the page and the change is still there — the System status page, loaded fresh after go-live, reports *Photo storage (Google Drive): Connected: a fresh token was issued and the root folder can be read* and *Drive space: 1.2 GB of 400 GB used*, which is the platform account. Both are live calls made on page load, not cached values
- [x] Create / edit / delete all exercised (whichever the feature has) — the script creates (folders and files in the destination), updates (the id columns, the root, the credentials row) and does **not** delete anything by design: the source copy is left intact as a safety net. Deleting it is a separate, later step
- [x] Empty state renders sensibly — resuming into an already-complete map copies nothing and says so; a second dry run after the copy reported all 1,381 already mapped and offered no work
- [x] Invalid input is rejected with a readable message, not a crash — exercised for real: a backup 6.94 hours old was refused against the 6-hour limit before the run, and the typed-confirmation guard refuses a phrase that does not match. Also refuses when source and destination are the same account, when a credential triple is missing, when `DRIVE_CREDENTIALS_KEY` is unset, and when `--go-live` is given with items still uncopied
- [x] Boundary cases checked — the map was validated independently of the script: 1,381 lines, 1,381 valid id pairs, 0 malformed, 1,381 **distinct** destinations (no collision), and the join onto the prior map resolved 1,381 of 1,381 with **no** use of the `?? from` fallback, so every pair written was a real previous-destination id and not a guess

### Role access matrix

n/a: this is a command-line operator script with no page, no server action and no
RPC. It authenticates with the environment's own Google credentials and
`SUPABASE_ACCESS_TOKEN` from `.env.deploy.production`, which is a file on one
machine, not an app login. There is no URL for a login to reach and therefore
nothing a card could grant or refuse. The table is left empty rather than filled
with rows that would all read the same.

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| n/a | n/a | n/a | n/a |

- [ ] Every login above tested — n/a: no login surface, as above
- [ ] A login that should not have access is blocked server-side — n/a: no URL exists to hit. The equivalent guard is possession of `.env.deploy.production` plus a sentence typed at the keyboard, and both were exercised

## 5. Cross-cutting

- [ ] Nav entry correct (`src/app/NavLinks.tsx`) — n/a: no page, so no nav entry
- [ ] Manual updated (`src/lib/manual/en.ts`) — n/a: the manual is written for shelter users, and no shelter user runs this. The operator steps live in `docs/drive-move-production-run.md`
- [ ] Translatable strings go through the translation path — n/a: the script's output is operator console text in English, never shown to a user
- [ ] Mobile viewport (375px) — n/a: no UI
- [ ] Browser console clean — n/a: no UI
- [ ] Network clean — no unexpected 4xx/5xx on the feature's pages — n/a: no pages. The script's own HTTP is checked instead: every Drive call is status-checked and retried three times, and 0 of 1,015 file copies failed

## 6. Regression

- [x] The pages nearest the change still work — the System status page loads and its three Google tiles (Photo storage, Drive space, Shelter calendar) are all green after go-live; the public pages `/`, `/adopt` and `/our-work` all answer 200
- [x] Any shared file touched checked from a second, unrelated page — **by loading that page.** The one shared thing this run changes is the shelter's stored Drive credentials, which the product site also resolves through. The two `platform_content.drive_file_id` rows were deliberately left on the source account (`#pdsit`), and `check-drive-leftovers.mjs` confirms exactly those two and nothing else: `platform_content.drive_file_id: 2 not a copy (2 still the original id)`. **Its exit 1 is the correct answer here and its suggested remedy (`drive-remap-ids.mjs --apply`) must not be run — it would repoint those two rows at ids the product site cannot read, which is how the product site broke on 2026-12-05**
- [x] Nothing merged from `main` during `sync` was broken by this branch — `sync` brought in 20 files including `0489_blood_test_due.sql` and the staged-orphan sweep; none touches Drive credentials, the photo route or the id columns, and the gates pass on the merged tree

One regression that was **investigated and is not one**: `/api/photos/<id>`
answers 307 to `/login` for an anonymous caller. That is designed behaviour, not
damage from the move — `LOCKED_PUBLIC_PATHS` in `src/lib/public-paths.ts`
deliberately omits `/api/photos/` so that a shelter whose website setting is off
shows only the static logo. Lanna is in that state and was before the move.

One **temporary** consequence, recorded so it is not mistaken for a fault:
`readCachedPhoto` and `readMirroredFile` are both keyed by Drive file id, and
every id changed tonight, so the Pi's existing copies miss and reads go to Drive
until the nightly mirror re-runs. It corrects itself in one night and needs no
action.

## 7. Documentation

- [ ] Backlog item ticked in `docs/backlog.md` **on this branch** — n/a: nothing closes. `#rqv5c` (move to the shelter's own account) was already ticked on 2026-12-05; `#eqzfp` is the storage **abstraction**, which this does not build — it is the interim answer Lutan chose instead. The record of tonight's run belongs on `#eqzfp`'s body, which is a `backlog`-branch edit, not a tick here
- [x] Non-obvious design choices added as a new file in `docs/decisions/` — `docs/decisions/2026-12-06-drive-move-to-platform-account.md`
- [x] `README.md` still accurate — unchanged; it describes no Drive-move script, and this adds a sibling to one it already does not list
- [ ] **Release notes.** — n/a: this PR adds an operator script and one `.gitignore` rule, and touches none of `src/app/`, `src/components/`, `src/lib/manual/`, `src/lib/i18n/` or `worker/`. What a user could notice — the Drive-space tile now reading 400 GB — came from **running** the script against production, not from merging it, and that figure is itself wrong for a shelter and is filed as `#shqta`. A note saying "your storage changed" would promise a correct number that the code does not yet produce, which is the trap `#518` fell into. The note belongs in the PR that closes `#shqta`
- [x] Commit messages say why, not just what — the commit explains why `--prior` exists at all (the database holds a *previous* move's destination ids, so without it a second move rewrites nothing and the files go dark) and why `prior*.jsonl` had to be ignored
- [x] **Claims in commit messages and `docs/decisions.md` were measured, not reasoned** — every figure in the commit, the decision file and this plan comes from a command's own output: the map counts from parsing the map, the join from a script that reported `1381 of 1381, 0 not in prior`, the leftovers from `check-drive-leftovers.mjs`, the live state from the System status page. The one claim I could not measure is in **Left for manual verification** rather than ticked

## 8. Pre-production gate

**This section is unusual for this PR and the reason matters: the production run
already happened.** The script was run against production on 2026-12-06 before
this PR existed, because the shelter's files had to move that night. So the
deploy-time checks below are not pending — most are `n/a`, because this change
ships no build.

### Tested build

- [ ] Tested SHA recorded in the header, and it is the tip of `main` at deploy time — n/a: this PR ships no build. The script runs from a checkout, not from a deployed bundle
- [ ] Deployed SHA matches the tested SHA — n/a: nothing is deployed by this PR

### On the deployed build

- [ ] Deployed to test: `npm run deploy:test` — n/a: no deployable surface; the script is not part of the Worker bundle
- [ ] Smoke-tested on `test.lannacare.org` — n/a: as above. The equivalent rehearsal was done on UAT for the sibling script (2026-11-23, 912/912 files) and this one was exercised against production directly
- [ ] **Timezone-sensitive behaviour proved** — n/a: the script derives no date. Its only time-dependent logic is the backup freshness check, which is a difference between two instants and has no "today"
- [ ] **For a boundary or banding change, the assertions cover both edges** — n/a: no boundary or band. The one threshold is the 6-hour backup age, and both sides of it were seen for real: a 6.94-hour file was refused, a 5-minute file accepted
- [x] **Evidence pasted into this plan is the tool's actual output, unedited** — the gates block above and the `check-drive-leftovers.mjs` line in §6 are the commands' own output
- [ ] Public pages re-checked after a cache purge or a 10-minute wait — n/a: the shelter's public website is in its locked state, so its public pages render no Drive photos at all (see §6)

### Deploy safety

- [x] `deploy: production → Supabase project <ref>` line read and the ref **matches production** — the script prints and checks this itself before writing: `Environment: production (production), project dbkodyyxxhtygxcxmfcu`, and `checkEnvironment()` refuses when the resolved app environment and the project ref disagree with the named one
- [ ] `strip-baked-env: removed N env var(s) from the Worker bundle` — n/a: no Worker bundle is built by this PR
- [ ] Any new secret/env var exists in the production Cloudflare environment — n/a: no new secret. The script reads `GOOGLE_OAUTH_*`, `BACKUP_GOOGLE_OAUTH_*`, `DRIVE_CREDENTIALS_KEY` and `SUPABASE_ACCESS_TOKEN`, all of which already existed

### Migration ordering — *skip if no migration*

- [ ] **Does this PR contain both a migration and code that reads it?** — n/a: no migration
- [ ] `node scripts/apply-migrations.mjs --env production --dry-run` run and clean — n/a: no migration
- [x] For a **destructive or rewriting** migration only: a production backup exists and is fresh — the run **rewrites** 1,381 ids across every `drive_*_id` column, so this applies even without a migration file. A fresh backup was taken immediately before go-live (`lannacare-production-2026-12-05T2340Z.dump.age`, 2.41 MB, written to `C:\Backups`, outside the repo) and the script refused to start until it had one under six hours old
- [x] Apply plan stated: which file, which project, and whether it runs before or after the deploy — not a migration, but the equivalent is recorded: one statement batch against `dbkodyyxxhtygxcxmfcu`, run by hand, already done on 2026-12-06. The ids, the root folder and the credentials row change in a **single** request so no read can observe half of it

### Rollback

- [x] Rollback position stated, **including what it does not cover** — the forward map (`drive-move-map.production.lanna.platform.jsonl`, 1,381 pairs) is kept beside the checkout, so the id rewrite is reversible by running the pairs the other way, and the source account still holds every file. **What it does not cover:** the script itself will not do this — it is directional and refuses once the destination row is live, so a reversal is a deliberate piece of work, not a flag. And the reversal is only available while the source copy exists; deleting the Director's copy closes it. That is why the deletion is a separate, later step rather than part of this run

## Defects found

| # | Severity | What | Status (fixed / accepted / deferred to backlog) |
|---|---|---|---|
| 1 | low | Three folder-progress `console.log()` calls were written empty — the shell that created the file ate the template literals, so a long copy printed blank lines instead of `N of M folders made…` | fixed in this PR, before the PR was opened |
| 2 | low | `prior.jsonl` was not gitignored. An id map is a list of real production Drive file ids and this repo is public; only the `drive-move-map.*` name was matched, so a map carried into the next run under its usual `--prior` name was untracked and committable | fixed in this PR — `.gitignore` now matches `prior*.jsonl` |
| 3 | medium | The Drive-space tile reports the whole platform account (400 GB) rather than the shelter's share, so once a second shelter joins each shelter's tile will count the other's bytes | deferred to backlog — `#shqta`, filed 2026-12-06 with the fault located and two routes costed |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| 1 | Open a resident and confirm the **photograph renders**. The status tile proves the new credentials issue a token and the root folder reads; it does not prove a *file* downloads. I could not check this myself — it needs a signed-in production session, and I do not sign in as anyone on production | `lannacareforanimals.org`, any resident with a photo |
| 2 | Confirm an **upload** lands in the new account — add one photo and see it appear. Writes go through the same credentials as reads, but only a write proves the destination folder is writable by the app rather than only by the script | `lannacareforanimals.org`, any resident |

## Sign-off

### Automated and scripted checks

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude (backlog-manager session)  Date: 2026-12-06

### Manual verification

- [ ] The manual list above is empty, or every item in it was checked by a person — pending: the list is not empty, and only the person who looks may tick this (rows 1 and 2)

Manual verification by: pending: a signed-in look at a resident photo and one upload on production (rows 1 and 2 above)

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [ ] Checklist pasted into the PR — pending: the PR does not exist at this commit
- [ ] Handed to the production release manager — pending: this PR ships no build, so there is nothing to deploy; the production run it describes is already done

Result: pass with accepted defects
