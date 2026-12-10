# Feature test plan

## Header

| | |
|---|---|
| Feature | Restore the dollar-quote delimiter in `0512_views_expose_labels.sql` — one character, `$;` → `$$;`, which makes the file parse again |
| Backlog item | n/a: a release blocker found at the `0.55.2` apply, fixed on Lutan's instruction *"Yes fix it"*. The CI gap it exposes is filed separately on the backlog branch |
| Branch / worktree | `claude/fix-0512-delimiter` @ `C:\Development\Animal_Shelter_cut-release-0-55-2` (the cut's worktree, reused per paperwork rule 2) |
| Dev server | n/a: no page, route or component changes |
| PR | this one |
| Tested by / date | Claude (release manager), 2026-12-10 |
| Carries a migration? | **it REPAIRS one.** No new migration file, and no schema change |
| Tested at SHA | the tip of this branch at gates time, cut from `32e158045` |

## 1. Scope and risk

- [x] Change is described in one sentence — `supabase/migrations/0512_views_expose_labels.sql` line 26 closed `private.labels_keep`'s body with `$;` instead of `$$;`, so Postgres could not parse the file; this restores the second `$`
- [x] Files/areas touched listed — that one file, one line, and this plan. Nothing under `src/`, `worker/` or `scripts/`
- [ ] Cards affected identified — n/a: no card, activity or permission is read or changed. `0512` appends a `labels` column to views and changes no policy
- [x] Anything explicitly **out of scope** written down — **the CI gap is NOT closed here.** No job parses or dry-runs migration SQL, which is why a typo reached `main`; a job that dry-runs pending files against dev would have caught it at the stream's own PR. **That is a backlog item for the planner, not a release's to build** (`docs/release-procedure.md`, *A release cuts what the build gave it*). **`0513`–`0515` are still unproven** against a database — the runner stopped at `0512`, so they were never dry-run; that is what the post-merge dry run is for

## 2. Automated gates

- [x] `node scripts/gates.mjs` — **four gates, every exit code `0`**, read from the command itself and not through a pipe. **`typecheck` at 8s and `build` at 62s are a warm Turbopack cache from the gates run on the cut, which was nearly the same tree — not a gate that skipped.** Each gate's own exit code was read rather than inferred from the closing line:

```
=== gates: typecheck — npm run typecheck
=== gates: typecheck exited 0 after 8s
=== gates: lint — npm run lint
=== gates: lint exited 0 after 123s
=== gates: test — npm test
=== gates: test exited 0 after 78s
=== gates: build — npm run build
=== gates: build exited 0 after 62s
gates: typecheck=0 lint=0 test=0 build=0
```

- [x] `node scripts/check-migration-numbers.mjs` — exit 0; no file is added or renumbered, so the sequence is untouched
- [ ] CI green on the PR — n/a: not yet, the PR does not exist at this commit. Merge-on-green applies

## 3. Schema and data — *skip if no migration*

**No schema change.** `0512` was applied to dev **from the commit that had `$$;`** (`c8dc16e17`), and `git log -p` shows the second `$` was lost later, in `64e3d11b9`, a commit whose subject is *"0512 harness, decision file, test plan, backlog tasks"* — an accidental edit while adding paperwork. **So this does not alter an applied migration; it restores the file to what the applied database actually ran**, and the file and dev agree for the first time since that commit.

- [x] **The failure was read, not inferred.** `apply-migrations.mjs --env uat --dry-run`: `0511` `ok`, then `0512` **FAILED** with `ERROR: 42601: unterminated dollar-quoted string at or near "$$"`, pointing at `LINE 21: as $$`
- [x] **It is a broken file and not a dependent one, and the RUNNER proved that rather than my reading it.** On a dry-run failure the runner re-runs the file with every earlier pending file committed first, to tell one from the other. It reported *"Still fails with 0511_bill_date_precision.sql run first"*, then *"Stopped at 0512; nothing from it was kept"*
- [x] **Nothing reached any database.** Each file runs in its own `begin … rollback` under `--dry-run`, and UAT and production both still read **511 applied, 5 pending**, unchanged
- [x] **A bare `$;` line is unique in the whole of `supabase/migrations/`** — `grep -rn '^\$;$'` over 516 files returns exactly this one line, so there is no wider pattern to chase. `$function$;`, which the same file uses twice, is a legitimate tagged close
- [x] **Dollar-quote balance checked across all five pending files after the fix**, as a cheap structural pre-proof: `0511` `$$ x2 $f$ x2`, `0512` `$$ x2 $function$ x4`, `0513` `$$ x8`, `0514` `$$ x2`, `0515` `$$ x2` — **every tag even**. Before the fix `0512` read `$$ x1`. **This is a necessary condition and NOT a sufficient one**: a balanced count says nothing about the rest of the SQL, so the real proof is the dry run after this merges, and it is named in §8 rather than claimed here
- [x] Apply plan stated — nothing to apply from this PR. After it merges, the release's own `0511`–`0515` are dry-run and applied, **UAT first as the rehearsal, production second**, from the main checkout

## 4. Measurements

```
dry-run 0511_bill_date_precision.sql … ok
dry-run 0512_views_expose_labels.sql … FAILED
Failed to run sql query: ERROR:  42601: unterminated dollar-quoted string at or near "$$
LINE 21: as $$
            ^

Still fails with 0511_bill_date_precision.sql run first (Failed to run sql query: ERROR:  42601: unterminated dollar-quoted string at or near "$$).
Stopped at 0512_views_expose_labels.sql; nothing from it was kept. Fix the file and re-run.
```

The diff, in full:

```
-$;
+$$;
```

## 5. Cross-cutting

- [ ] Nav entry, manual, translations, mobile, console — n/a: nothing user-facing changes. `0512` appends a `labels` column to views and no reader moves onto it in this PR
- [x] **Why no gate caught it, stated so the next person does not re-derive it.** `migration-numbers` checks numbering; `translations-unlisted` reads migration files for `_th` columns; nothing parses SQL. The one database that held `0512` was given the good version before the typo, and `schema_migrations` records a **filename**, not its contents — so dev reported 516 applied, 0 pending and no drift throughout

## 6. Regression

- [x] The file is `create or replace` throughout and additive by design, so re-running it where it already ran is a no-op; dev already holds this exact SQL
- [ ] Any other regression surface — n/a: one character in one SQL file

## 7. Documentation

- [x] Commit message says why, not just what, and names the commit that introduced the typo
- [ ] `docs/decisions/` entry — n/a: no design choice. The reasoning that matters — that this restores rather than alters an applied migration — is in §3, and in the release record
- [x] `README.md` still accurate — unchanged
- [ ] **Release notes.** Would a shelter user notice this change? — n/a: a migration that could not parse had not reached any database a user touches, so nothing a user can see changes. `0512`'s own user-visible effect is still nothing until a reader moves onto `labels`
- [x] **Claims were measured, not reasoned** — every line above is a command's output, `git log -p`, or the file's bytes read with `od -c`. The one claim that is a *reading of a file* rather than a measurement against a database says so in those words (§3, the balance check)

## 8. Pre-production gate

### Tested build

- [x] Tested SHA recorded in the header
- [ ] Deployed SHA matches the tested SHA — deferred: release manager, during `0.55.2`
- [ ] Deployed to test — deferred: release manager
- [ ] Smoke-tested — deferred: release manager
- [ ] Timezone-sensitive behaviour proved — n/a: none
- [ ] Boundary or banding change — n/a: none
- [x] **Evidence pasted into this plan is the tool's actual output, unedited**
- [ ] Public pages re-checked after a cache purge — deferred: release manager, as part of `0.55.2`

### Deploy safety

- [x] Any new secret or env var — **none**
- [ ] `strip-baked-env` and the project line read — deferred: release manager, as part of `0.55.2`

### Migration ordering — *skip if no migration*

- [x] **Does this PR contain both a migration and code that reads it?** No. It repairs a migration and ships no reader
- [ ] `--env uat --dry-run` and `--env production --dry-run` re-run after this merges — **deferred: release manager. THIS IS THE REAL PROOF of the fix**, and it is deliberately not claimed above. Expected: `0511`, `0512`, `0513` `ok`; **`0514` and `0515` FAIL naming `date_precision` or `bill_period`**, which is the runner rolling each file back before the next rather than a defect — and the runner's own dependency retry should say so in words for each
- [x] Destructive or rewriting migration — no. `0512` writes no rows
- [x] Apply plan stated — §3

### Rollback

- [x] Rollback position stated, including what it does not cover — reverting this commit returns `main` to a `0512` that cannot be applied, so **the rollback for this PR is not a useful position**: the release is blocked either way until the file parses. **What it does not cover:** nothing, because nothing is applied or deployed by this PR

## Defects found

| # | What | Where | Decision |
|---|---|---|---|
| 1 | **A one-character typo in an already-applied migration reached `main` and blocked a release.** `$$;` → `$;`, introduced by `64e3d11b9` after the file had been applied to dev from `c8dc16e17` | `supabase/migrations/0512_views_expose_labels.sql:26` | **Fixed here** |
| 2 | **No gate parses migration SQL, so nothing could have caught defect 1.** `schema_migrations` records a filename rather than its contents, so the one database holding `0512` kept reporting 516 applied, 0 pending and no drift | CI (`.github/workflows/ci.yml`) | **Found, not fixed.** A job that dry-runs pending migrations against dev would catch it at the stream's own PR. **Filed on the backlog branch for the planner** — a release ships the commits already on `main` and writes none beyond its own cut and this unblocking fix |
| 3 | **My own release prediction was wrong about `0512`, and the reason is worth keeping.** The written prediction said `0514` and `0515` would fail the dry run as the runner's per-file-transaction artefact, and that `0511`–`0513` would pass. `0512` failed for an unrelated reason because the pre-apply reading looked for **statements and data writes** and never asked whether the file **parsed** | `docs/test-plans/cut-release-0-55-2.md` §3 | **Accepted and recorded.** The dollar-quote balance check in §3 is the cheap version of the missing step; the durable fix is defect 2 |

## Left for manual verification

| Item | Who | Why it could not be automated |
|---|---|---|
| The re-run dry run and apply on UAT and production | release manager, immediately after this merges | They need a database credential per environment and are the release's own step |

## Sign-off

### Automated and scripted checks

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude (release manager)  Date: 2026-12-10

### Manual verification

Manual verification by: n/a: there is nothing for a person to look at — one character in a SQL file with no screen, and the proof is a dry run the release manager runs next

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [x] Checklist pasted into the PR
- [ ] Handed to the production release manager — n/a: I am the release manager

Result: pass
