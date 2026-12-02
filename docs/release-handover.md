# Release handover — after 0.52.1

This outranks nothing. `docs/release-procedure.md` is the runbook and
`docs/releases/2026-12-02-0-52-1.md` is what actually happened; this is the delta since the `0.52.0`
edition, for whoever runs the next one. Where the record already says something, this cites it.

## 1. THE RUNBOOK IS WRONG ABOUT THE DEPLOY LOG, AND IT COST A FALSE STATEMENT TO LUTAN

`docs/release-procedure.md` says in bold that *"The log file does NOT appear on disk while the build
runs … `Tee-Object` buffers"*. **That is false, and `0.52.0`'s handover already said so** —
*"PowerShell's `tee` writes through; it does not buffer to the end."* **Measured again today: his log
was on disk 15 seconds in, 18,722 bytes, and growing.** This session repeated the runbook's claim to
him anyway, then followed the log live — the project line, the SHA, `wrangler auth` and
`Next.js version : 16.4.6`, all read **while the build was still running**.

- **Follow his deploy live:** `tr -d '\000' < .local/deploy-<version>.log | grep -a "deploy: production"`.
  **`-a`, because `tr` leaves the non-ASCII arrow mangled** and grep then treats the file as binary.
  The UTF-16 half of that paragraph IS right — `head -c 2 … | od -c` printing `377 376` is the tell.
- **Two editions overdue**, with the progress-reporting line `0.52.0` asked for and never got.
  **Next `/plan-day` should do both.**
- **Do not pipe anything through `tail`** — it bit three times today; `gates.mjs | tail -30`
  **discarded three of the four per-gate lines** (a nine-minute re-run). Redirect to a file, read that.
  **And `| tee` captures STDOUT ONLY, so a refusal is INVISIBLE in the log:** a `--secrets` run refused
  before building, the log stopped mid-plan looking like a silent death, and the reason was on his
  terminal. **A handed-over deploy with a short log and no `Current Version ID` means read his
  terminal** (`mcp__terminal__read_terminal`; it may not be the primary tab).
- **A SECOND WRONG INSTRUCTION IN THE SAME FILE:** §6's `#nodep` step says to append the two
  Cloudflare values to the Pi's **`.env.local`** — **the production Pi clone has no `.env.local` at
  all.** `loadEnv` reads it as the base with `.env.deploy.production` layered over, and only the
  overlay exists there; it is also the stronger home, since `CLOUDFLARE_ACCOUNT_ID` is an
  `ACCOUNT_KEYS` name whose non-empty overlay beats the shell. **Fix it with the other two.**

## 2. A SECOND RELEASE ON THE SAME DAY MAKES `n/a` REASONS EXPIRE UNDER YOU

**This is the new shape and it will recur.** `0.52.0` shipped at 01:48 UTC; this one was cut from a
`main` 26 PRs further on, and **two of the twelve deferred-note candidates had reasons that had quietly
stopped being true.** #2003's read `n/a: production runs 0.51.0 and carries none of the receipts work` —
`0.52.0` shipped the receipts work that morning, **so the reason expired without anybody touching the
plan**, after holding for nine hours. #2012 waited on *"the production Pi release"*, which this is.
Both notes were therefore owed by this cut and added to it.

**So read each candidate's reason as a claim about TODAY, not as a verdict.** `check-deferred-notes.mjs`
prints the reason it found; it cannot know the reason has gone stale. **Budget one real look per
candidate** — twelve here, and over-listing is still the right direction. **And when the cut adds a
note, `--verify` needs a built base** (`origin/main`'s `releases.ts` plus exactly the notes you added):
**fourth release running**, all 17 then pass, `[6 vs 6]`.

## 3. `backup-tile-truth` NEEDED ONE MANUAL RUN, NOT A NIGHT'S WAIT — AND IT HAS BEEN RUN

`0.52.0`'s handover told this release to publish #1975's note because *"by the time you read this the
03:00 run has happened"*. **It had not** — today's run wrote its dump at 03:01 ICT, five hours *before*
`0.52.0` deployed at 08:48 ICT. **But waiting for 03:00 is also wrong**, and that is the correction
worth keeping: `#bkloc`'s decision file says *"After it the job can be run once by hand … and the tile
reads it at once."* This session read that line before the cut and still concluded "wait for tomorrow";
Lutan had already settled it the other way.

**IT WAS RUN THE SAME DAY AND LUTAN HAS CONFIRMED THE TILE IS WORKING**, so `#bkloc` is closed (the
record's addendum has the detail): the cron line verbatim, which wrote
`lannacare-production-2026-12-02T1034Z.dump.age`, 15 kept, and `~/backups/status.json` holding
`result:"ok"`, `count:15`. **#1975's NOTE IS THE ONE THING STILL OWED, AND IT IS OWED BY YOU:** the
condition is met, read back and confirmed, but this cut was already shipped when it closed, so **the
note belongs in the next release** — publish it rather than re-deriving whether it is due. **The
lesson: when a handover names a condition, read the underlying decision file for how it can be MET,
not only whether it has been.**

## 4. `lanna-care-test` RUNS AS ROOT, AND THE TEST PI DEPLOY'S EXIT CODE IS NOW MEANINGLESS

Found by deploying, not by looking for it. `systemctl show … User`: **production `lutan`, UAT
`lannacare-uat`, test `root`.**

So the test service writes root-owned Next fetch-cache files, `deploy-pi.sh`'s cleanup cannot remove
them (`rm: cannot remove '.next.prev/cache/fetch-cache/…': Permission denied`), and **a fully
successful test Pi deploy now exits 1**.

- **Read the log, not the exit code, on a test Pi deploy** until this is fixed: `serving <version> as
  expected`, `lanna-care-test running` and `check-assets: ok` are the lines that matter, and **there is
  no `DEPLOY FAILED` banner** — the honest signal, and it is absent.
- **The script already copes**, moving the directory aside (`.next.prev.stale-root-20261202` is still
  there from an earlier run). **Production and UAT clones hold no root-owned files; this is test only.**
- **Almost certainly the `setup-test.sh`-under-`sudo` trap `CLAUDE.md` names.** Fixing it is a systemd
  unit change and a `chown`, so **Lutan's hands** — and a test app server running as root on the
  internet-facing box matters more than the noise it causes.

## 5. EXPECT `public-views` TO TIME OUT OCCASIONALLY. RE-RUN IT; DO NOT TOUCH THE TIMEOUT

It went red on the cut PR with `##[error]The operation was canceled` after **5m16s** against
`timeout-minutes: 5`. **Every assertion in the log printed `ok` or `skip`** — a job timeout, not a
finding. The five preceding CI runs took **3:29–3:42**, so ~90 seconds of headroom and an outlier
rather than a trend; `gh run rerun <id> --job <job>` passed, 19 of 19 green. **Do not raise the timeout
to make the red go away** — the reasoning `CLAUDE.md` gives for the `audit` job. If it starts happening
every release, that is a finding about the check's runtime.

## 6. WHAT IS SETTLED, SO DO NOT CARRY IT FORWARD

- **THE CONSOLE'S `Attach now` WORKS ON PRODUCTION, AND `#nodep`/`#cfdpi` ARE CLOSED.** Both machines
  hold `CLOUDFLARE_WORKERS_DOMAIN_TOKEN` and `CLOUDFLARE_ACCOUNT_ID` — the Pi in its
  `.env.deploy.production` (28 → 30 keys, exactly those two added), the Worker from Lutan's
  `--secrets --allow-dev-fallthrough` run (15 → 23 secrets, deployment tagged `v0.52.1`, **so the
  Release tile stays green** — the reason that route beat a hand `secret put`). **He pressed it and
  confirmed it works.** If `--secrets` refuses over dev fall-through, **digest the named values on both
  machines before taking the flag**: here all three matched what production already served with.
- **Two figures that look wrong and are not.** The home-icon sync read `0 unchanged, **544 updated**` in
  **25 minutes** because #2013 changed the palette every icon is drawn from. And `release-prs.mjs`
  counted 26 PRs to the planner's 24: the range starts at the previous release's *deployed* SHA.
- **`#wsovr` IS DONE.** #2011 pinned `ws` to `^8.23.0` and deleted its register entry in the same PR;
  `audit:register` exits 0 with one registered advisory (`glob`) and **no `ws` at all**. **Tick it if
  you find it open.**
- **The `--plan` mail wording fault is narrower than it looked:** `--plan` still claims a major release
  *"would be mailed"*, but **all three real deploys printed the correct thing**, so it is confined to
  `--plan`. **A minor release needs no mail verification at all** — assert the absence and its control.
- **`0458`-shaped dry-run failures did NOT recur, nor did the one predicted here.** A create-then-re-own
  **inside one file** is safe; only a create and a use in **different pending files** hit it.
- **`main` can stay still.** It did not move once during this release, so there was no code-identity
  diff to run. Do not go hunting the `0.52.0` shape unless `git log HEAD..origin/main` says so.
- **Three one-liners are DELIBERATELY NOT RECOPIED** — UAT restarting its own Pi service, `#cjpzn`
  closed, 23 stripped env vars. All held again today and are in the record; paperwork rule 4 says a
  durable fact belongs in the runbook once, not in every edition.

## 7. OUTSTANDING, AND ALL OF IT IS LUTAN'S HANDS

Not blockers, and not work the next release manager can do.

1. **`STATUS_READ_TOKEN` on the production Worker.** **Four PRs' visible effect still waits on it.**
   **Still the single highest-value value he could set**, three editions running.
2. **Thirty-eight release notes have never been read on a rendered `/releases` page** — eight, fourteen,
   ten and now six, across four releases. **One sitting closes all four**, and it is the oldest gap.
3. **The four System status tiles added at `0.51.0` have still not been seen on production.**
4. **The public site is still locked to visitors** (`#pl7aq`) and **Cooper's photograph is on test but
   not production** — so **Cooper's new colours, the one plainly user-visible change here, cannot be
   seen by any visitor.**
5. **The Azure registration** behind the hidden Microsoft sign-in button.
6. **No trial shelter on production**, so the one-press trial build — the largest thing in this release —
   is unexercised there.

## 8. For the planner, not for the next release

**ALL OF IT IS NOW FILED, which is the change from previous editions — read the backlog, not a list
here**, and nothing below is owed by a release (a release ships what is already on `main`):

- **`#rbdoc`** — the runbook's deploy-log paragraph (wrong), its missing progress-reporting lines, and
  now its `.env.local` step as well. **All three are edits to one file** (section 1).
- **`#plnml`** `--plan`'s mail wording · **`#tsrot`** `lanna-care-test` as root, *his hands* ·
  **`#shnm8`** the stored `short_name` that would quietly change every release email's subject ·
  **`#tstiv`** two reserved trial hosts on test · **`#tpcpy`** six PRs sharing one plan, which argues
  **against** making `check-test-plan.mjs` stricter · **`#pvtmo`** `public-views` near its timeout ·
  **`#uegrb`** nothing can read `uses_environment_google` back.
- **The one thing NOT filed:** dev's sign-in redirect allow-list still carries
  `https://cooperjaidee.org/auth/callback` and `https://lannacare.org/auth/callback` — production
  addresses on the dev project, carried from `0.52.0`, worth tidying while someone is in that dashboard.
