# Release handover — after 0.55.1

This outranks nothing. `docs/release-procedure.md` is the runbook and
`docs/releases/2026-12-09-0-55-1.md` is what actually happened; this is the delta since the `0.55.0`
edition, and where the record already says something this cites it.

**`0.55.1` was a MINOR release that MAILED NOBODY**, on the instruction *"lets do a minor release, no
email. Take note of gaps in test"*. **31 PRs, five notes, seven migrations — and ONE PRESS from him
against a target of one.** Read section 1 first: the last edition's central warning now has a
counter-example, and the difference is cheap to copy.

## 1. ONE PRESS. THE HOLD WAS NEVER THE CONTROL — EMPTYING THE QUEUE BEFORE THE CUT IS

`0.55.0` cost three presses and its edition told you the hold *"is neither sufficient nor free"*. That
was right. **What this release did instead, and it worked first time:**

1. **Fold `backlog` into `main` BEFORE the cut**, as part of step 1. The commit that moved `main`
   under `0.55.0`'s build was the daily fold-in; doing it first means it is already in the release.
2. **Cut with no pull request open**, and check it (`gh pr list --state open`). Four streams merged
   during this release's preparation — **before** the cut, which is fine; what matters is that the
   queue was empty when the cut went in.
3. **Message no session at all from the cut onwards.** `0.55.0` proved that *asking* a session to hold
   `main` starts a turn in a session working in the shared main checkout. **Say so to Lutan in
   advance** — that a merge during his ~14-minute build refuses the deploy and costs a press, that it
   fails closed, and that you will stay silent rather than promise protection.

**His log carried the line that says it did not happen:** `deploy: checkout still the one cleared:
0ebad0b6e697, tree clean.`

**One release is not a proof**, and `#dprac`'s fix to the guard (ask whether the build's *inputs*
moved, not whether `HEAD` moved) is still the thing that would make this structural. But the practice
above costs nothing and is what the evidence now favours. **Do not go back to asking sessions to
hold.**

## 2. THE DRY-RUN METHOD HAS NOW BEEN SEEN TO OVER-LIST, WHICH IS THE RIGHT DIRECTION

Three editions have tracked this. **Four releases, four shapes, and this is the first to exercise the
false positive:**

- `0.54.2` — a real column dependency, and the scan **found** it.
- `0.55.0` — no dependency at all, and the scan **invented** none.
- `0.55.1` — **two things that look exactly like dependencies and are not.** `0508` names
  `import_residents`, which `0507` creates, but it is `create or replace` of the same function with
  one line changed, so it needs nothing to pre-exist; `0510` names `definer_all`, which `0505`
  creates, but that is a **policy** name and each file creates its own on its **own** table.

**So the scan over-lists, and the cost is one file read per flag.** Keep writing the prediction down
before the run and keep it the strict way round. **Budget one lookup per flag, and do not narrow the
scan to stop it flagging.**

## 3. THE DEV-ONLY TENANCY FINDING IS CLOSED. STOP EXPECTING EXIT 1 ON DEV

`0.55.0`'s edition said *"expect this exit 1 on dev until a migration re-owns it"*. **`0504` is that
migration** (`#vwown`) and it shipped in this release's own range. The expectation went into the cut
plan before the apply and it held: **the dev tenancy lint now reads `0 flagged`, exit 0**, and
production is unchanged at `0 flagged`. **Quote the flags beside the figure** — the same production
database reads 125 flagged without `--strict --tenant-role rls_definer`.

## 4. A DEFERRED NOTE'S OWN REASON HAD GONE STALE, AND ONLY MEASURING FOUND IT

**`storage-figure-drift`'s `n/a` says *"production has neither `0496` nor `0497`"*. Production has
held both since `0.55.0`**, because the runner applies every pending file, not only the ones a
release thinks it carries (`assert-schema --env production --ref a3bb0277d`, exit 0).

- **The note is still not owed, for a different reason:** the line is drawn only on the
  platform-storage tile, and **whether any production shelter is ticked `uses_platform_storage` is
  NOT ESTABLISHED** — no read-only check reads that flag. The backfill has not run there either.
- **The measurement is in `docs/deferred-notes-settled.json`**, so you inherit a reading, not a
  question. **`#stgpr` and `docs/decisions/2026-12-09-storage-figure-drift-is-said.md` still carry the
  false sentence — that is the planner's to correct, not a release's.**
- **The general lesson, and it is the one to carry:** a deferred note's stated reason is a claim about
  the past. **Re-measure it before acting on it either way** — withholding a note on a dead reason is
  as wrong as publishing one early.

## 5. ONE READING ANSWERS TWO DEFERRED NOTES, AND IT IS STILL OPEN

`wrangler secret list --env production`, 2026-12-09: **23 secrets, and neither
`SEND_EMAIL_HOOK_SECRET` nor `RESEND_API_KEY` among them.** So `/api/auth/send-email` refuses every
call, Supabase still sends the auth mail itself, and **both `auth-mail-hook` and
`reset-link-real-flow` stay `waiting` on that one pair.** Re-measure it rather than inheriting it; it
is one command.

**Setting those two secrets is NOT a release's job** — nobody has asked for it, and whose hands it is
in has still never been tested. That restraint is deliberate (`0.55.0`'s record says why).

## 6. TEST GAPS: TEN PLANS, AND THE ONLY THEME IS THAI

Of 31 plans: **25 `pass`, 6 `pass with accepted defects`, none `fail`**, `check-test-plan.mjs` exit 0
across the range. **Twelve end `pending:`; two of those are `0.55.0`'s own paperwork**, in range
because its record PR merged inside it, so **ten are this release's.** The record lists all ten.

**Three of the ten wait on the same thing — a Thai speaker reading new strings**
(`management-nav-groups`, `storage-figure-drift`, `trial-no-access-wording`), and **two of the five
release notes disclose it in their own text**, which is the right shape. **It is one gap, not three,
and no release can close it.** It is the one most worth putting in front of someone.

## 7. WHAT IS SETTLED, SO DO NOT CARRY IT FORWARD

- **The purge caveat stays deleted** — both production zones exit 0 again, **fourth release running**.
  A real `NOT PURGED` or `REFUSED … 10000` still means what it says.
- **Streaks:** `audit:prod` exits 1 on the one registered `glob` advisory while `audit:register` exits
  0 (**8th**); no `wrangler.jsonc` var changed (**9th** — re-run after any merge touching
  `scripts/lib/runtime-config.mjs`); `--verify` needed no built base (**6th**).
- **`--secrets` is not needed** — 23 secrets, both Cloudflare names present, read from the Worker.
- **`#ckast` is unfixed and still matters**: read `check-assets.mjs`'s EXIT CODE per clone, not only
  its `ok` line. All three read 0.
- **Attached hosts on production are TWO** (`lanna.cooperjaidee.org`, `trial-1.cooperjaidee.org`),
  unchanged from `0.55.0`. `0502`'s per-shelter rows grow that list by one **per new shelter**, so it
  only moves when a shelter is added. Read it with `--plan`, which costs nothing.
- **Three Server Actions keys, one per environment** (`cbd55beae8d8` / `ecc41837fc0b` /
  `cdeca9cbc4de`), unchanged. Compare **within** an environment only.

## 8. TWO SMALL THINGS, NEITHER A FAULT

- **`wrangler deployments list` prints OLDEST FIRST.** Reading the first `Tag:` line reported
  `v0.54.2` on test while the live tag was `v0.55.1`. **Read the last block, not the first** — this is
  the command the runbook calls the definitive confirmation, so the wrong end of it would be reported
  as a release that had not deployed.
- **One of eight hosts answered `CF HIT` on the re-check straight after a purge-everything**
  (`lannacareforanimals.org`; the other seven `MISS`). **Byte-identical to the build**, so the edge
  holds the right object and nothing is stale — the risk a purge covers is stale HTML naming an old
  asset, which the byte comparison excludes. Worth a line, not an investigation.

## 9. THE CODE-IDENTITY CHECK WAS NOT EXERCISED, AGAIN

**`main` did not move once**: `b45502525` before the cut, `0ebad0b6e` at every one of the six builds
and at the hand-over, clean tree, no open PR throughout. **So there is no pair of SHAs to diff and the
property is satisfied trivially.** `0.54.2`, which built from two SHAs with an empty allow-list diff,
is still the last real pass of it. **Two releases running with nothing to compare — do not report
either as evidence the check works.**

## 10. THE OLDEST GAPS

- **89 notes across ten releases have never been read on `/releases`**, and this release mails nobody,
  so it narrowed nothing and added five more. **The next MAJOR release is the next cheap chance, and
  `0.55.0` measured how cheap: its mail carried its own 15 and no others.** Say it that way.
- **The four System status tiles from `0.51.0` are still unseen on production — TENTH release.**
- **`check-translations-unlisted.mjs`'s multi-column blind spot is untouched.** No `_th` column was
  added. **But note the shape change:** `0506` and `0509` move Thai label text into a `labels`
  **jsonb** column, which that check does not look at. Nothing is hidden today; it is worth knowing
  before someone reads the two as related.
