# Release handover — after 0.54.2

This outranks nothing. `docs/release-procedure.md` is the runbook and
`docs/releases/2026-12-07-0-54-2.md` is what actually happened; this is the delta since the `0.54.1`
edition, written the same day, and where the record already says something this cites it.

**`0.54.2` was a MINOR release that MAILED NOBODY**, on the same instruction as `0.54.1` —
*"Let's do a minor release, no email take note of gaps in test"*. **7 PRs, one note, two migrations,
no email, ONE touch from him.** **Two releases shipped in one day**, so read section 1 first: the
item filed during the morning release reproduced itself during the afternoon one.

## 1. `#dfnrg` REPRODUCED ITSELF INSIDE TWENTY-FOUR HOURS — IT IS NO LONGER AN ARGUMENT

`#dfnrg` was filed during `0.54.1` because a note deferred in one release is invisible to every later
cut: `check-deferred-notes.mjs` reads only the plans **in the release being cut**.

- **The instance it was filed for is CLOSED.** `trial-host-actions`, owed since `0.53.1` and pushed
  forward by two handovers, is **stale** — PR #2085 touched only `src/lib/site-hosts.ts` and its
  test, so no page, component, wording, manual entry or dictionary changed. **An ordinary
  `n/a: nobody would notice`, not a withheld note.** Settled on the item; **do not inherit it again.**
- **Two new ones took its place the same afternoon.** `files-storage-allocation` and `storage-flag`
  both defer on *"the production backfill has not run"*. `0.54.2` **deliberately did not run it** —
  `scripts/backfill-file-sizes.mjs` is a production Drive walk of unknown duration nobody asked the
  release for, and the storage tile already says in words when there has been no full walk. **Their
  plans sit in `0.54.2`'s range, so `0.54.3`'s check cannot see them.**

**So the item now has two live instances and a worked example of the fault**, which is a different
thing from the one-instance argument it was filed as. **Whoever runs that backfill owes the note in
the same change.** Option (a) on the item — a ledger of answered plans — is the fix.

## 2. THE DEPLOY GUARD HAS TWO RACES, AND ONLY ONE OF THEM IS ABOUT NINE SECONDS

**The `0.54.2` record first got this wrong and the Backlog session corrected it.** Worth reading
properly once, because the nine-second framing is in `CLAUDE.md` and invites the wrong conclusion:

- **The narrow race fails CLOSED.** `deploy.mjs`'s opening guard refuses while `main` is ahead of
  `origin/main` — the ~9 seconds between a `git merge backlog` and the push hook. **That is what cost
  Lutan a second press on `0.54.0`.**
- **The wide race used to fail OPEN.** The post-build re-check (#2126) asks
  `checkoutChangedProblems` whether **the checkout has moved since the guard approved it**. That trips
  on **any** merge during the build, however promptly it pushes. His build is ~14 minutes, so the
  exposure is the whole build.

**Therefore: ask the session that folds `backlog` into `main` to HOLD before handing him the
command.** `CLAUDE.md` has said so since `0.54.0`; `0.54.2` is the first release that actually did
it, and **the hold is visible in his log** as `checkout still the one cleared: ebd25c34af48, tree
clean.` Tell that session it may keep committing to the `backlog` branch — only the fold-in matters —
and message it again when the deploy is confirmed.

## 3. THE DRY-RUN METHOD GOT ITS FIRST REAL TEST AND PASSED — BUT ONCE

`0.54.1`'s edition said the corrected method (*identifiers, not objects*) had been exercised and not
stressed, because that release had **no cross-file dependency at all**.

**`0.54.2` had a real one, and it was a COLUMN** — the exact category whose absence made `0.54.0`
predict zero and then call the prediction *"MEASURED"* when it was not. `0497` fails the dry run with
`column s.storage_allocation_bytes does not exist`, which `0496` adds; **the prediction for
production was written before the run** and held, and both applied cleanly on both databases.

**Two limits, stated so nobody over-reads it:** no prediction was written before the **UAT** run, so
UAT is the instance and production the test; and one release is one release. **Keep writing the
prediction down before the dry run, and keep it the safe way round** — over-predicting pre-excuses a
real failure.

## 4. WHAT IS SETTLED, SO DO NOT CARRY IT FORWARD

- **§6's purge caveat is DELETED — stop expecting exit 1.** It said production's token cannot reach
  the `cooperjaidee.org` zone and to purge by hand. **Two consecutive releases purged both zones with
  exit 0 and no hand step**, and `0.54.2` superseded the line in its own PR, as `0.54.1`'s edition
  instructed. A real `NOT PURGED` or `REFUSED … 10000` still means what it says.
- **`#ckast` changes what a release manager DOES, not just what it knows.** `check-assets.mjs`'s
  `fail()` sets `process.exitCode` without stopping the script, so a fatal falls through. Benign
  today — but **it is the script that proves the cache purge took**, so **read its EXIT CODE on each
  Pi clone, not only its `ok` line.** `0.54.1` captured that for production only; `0.54.2` captured
  all three. The fix itself is `#ckast`'s, not a release's.
- **TWO SHAs IN ONE RELEASE IS NORMAL AND THE PROPERTY IS CODE IDENTITY.** Four backlog commits
  folded in mid-release, so the production Pi built from `e1ff53c03` and everything else from
  `ebd25c34a`. The allow-list diff between them is **empty**, and the inverse was **read** rather
  than trusted (two backlog data files, neither built nor run at deploy). **Do not report SHA
  equality and do not chase it.**
- **AND IT MAKES PRODUCTION'S `/api/version` LOOK WRONG WHEN IT IS NOT.** It answers `0.54.2` with
  `e1ff53c03`, because that is what its **Pi** was built from, while the Worker it now runs came from
  `ebd25c34a`. **The SHA in that answer is the Pi's.** Read it as the Pi's build, not a mismatch.
- **`audit:prod` exits 1 and the release is clean, SIXTH release running**; `audit:register` exit 0
  on the same one `glob` advisory. The four-high-against-one-advisory arithmetic is in `0.54.1`'s
  record; it is not a discrepancy to reconcile.
- **No `wrangler.jsonc` var changed, SEVENTH release running.** Re-run after the mid-release merge
  because that PR edits `scripts/lib/runtime-config.mjs`, which is what maps a var to a machine —
  **worth re-running whenever that file is touched.**
- **`--verify` needed no built base again, FOURTH release running**, because the cut added no note.
- **`--secrets` is not needed**, established by reading the Worker (23 secrets, both Cloudflare names
  present), not from `#cfdpi`, whose body still says otherwise while its header does not.
- **ONE TOUCH, two releases running.** That is the runbook's target and it is now the norm rather
  than the aspiration.

## 5. TWO SMALL THINGS, NEITHER A FAULT

- **Both Pi build caches blew the 1024 MB ceiling** (1076 MB and 1026 MB) and were deleted, so those
  builds recompiled from scratch. First time twice in one release. Harmless; it costs build minutes,
  and if it becomes every release it is worth an item rather than a line here.
- **The auto-mode permission classifier erred on every Bash call for several minutes**, between the
  cut being written to disk and its commit, leaving the cut uncommitted. Nothing was lost — the files
  were verified with the file-reading tools, which do not need it — but **an uncommitted cut is the
  one moment in a release where a crash costs real work.** Do not retry in a loop; say what did not
  reach disk and wait.

## 6. THE OLDEST GAP GREW TWICE IN ONE DAY

**74 notes across nine releases have never been read on `/releases`**, last read at `0.49.3`. **Both
of today's releases mail nobody**, so neither could narrow it — the cheap route, reading them in a
delivered message, was last available at `0.54.0` and was not taken. **The next MAJOR release is the
next cheap chance.** Carried unchanged: the four System status tiles from `0.51.0` are unseen on
production (**eighth** release), and `check-translations-unlisted.mjs`'s multi-column blind spot is
untouched — no file in this release added a Thai column.
