# Release handover — after 0.59.3

> **Before quoting this, check its edition against origin/main:** node scripts/check-handover-fresh.mjs

This outranks nothing. `docs/release-procedure.md` is the runbook and `docs/releases/2026-12-22-0-59-3.md` is what actually happened. **This replaces the `0.59.2` edition.**

**All figures measured at `origin/main` = `aaccc17ab`, the deployed SHA.** A dated reading, not a standing fact: re-run each command before quoting it.

## 1. THE ONE THING YOU MUST NOT LET THROUGH: A MIGRATION THAT DROPS A COLUMN THE LIVE CODE STILL READS

**Two of this release's five did, and every guard passed.** `0600` dropped `site_content`'s `_th` columns and `facility_map.name_th`; `0601` dropped `suppliers.is_clinic`. The `0.59.2` code live at the time read all three.

- **`check-release-order.mjs` is the guard for exactly this and it said `ok, both directions checked`.** Its register holds **one entry in each direction** (`0392`, `0426`). Neither of these files was in it, and nothing adds to it automatically. **Read the register, not the verdict.**
- **`apply-migrations.mjs` DID warn** — eleven `WARNING … declared consumer <file> differs from release 0.59.2` lines — and its own note says it "cannot tell a harmless file from one that must follow its code". **Those warnings were the only thing that knew.** Read them.
- **The window is structural, not a choice.** `deploy.mjs` refuses a guarded environment whose database is behind (`scripts/deploy.mjs:392`), so the apply cannot follow the deploy.
- **What to do instead, and it worked:** hold the production apply back until the Pi build can follow it immediately, rather than applying everything up front. Production is served by the **Pi**, and that build is Claude's — **Lutan's Worker command is the headers and the fallback, not what users see.** So the window you control is apply → Pi build, not apply → his press.
- **Affected while it lasted:** Settings → Website *save*, the clinics pages, the bills visit picker, the facility-map Thai name. The public site and sign-in answered `200` throughout, measured rather than assumed.

## 2. THE PI CANNOT BUILD ON 6 GB OF SWAP ANY MORE, AND 2 GB OF THAT 6 WAS NEVER REAL

**The production build was OOM-killed twice** (`Free swap = 864kB`, `anon-rss:3004400kB`). **`deploy-pi.sh`'s precondition passed both times**: it sums `SwapTotal`, and **2 GB of the Pi's 6 GB is `zram` — compressed RAM, which competes with the build rather than relieving it.** Lutan added a 10 GB `/swapfile3` by hand; the third attempt peaked at 3.4 GB RAM + 2.9 GB swap with **13 GB spare**.

- **The Pi now has 15 GB and both files are in `/etc/fstab`**, so this will not recur on this box. **`scripts/pi/setup.sh` still creates 4 GB** and the precondition still accepts 6 GB, so a rebuilt or second Pi lands straight back in it. Filed as **`#pimem`** t1/t2.
- **Do not reach for the `FORCE` flag.** The precondition knows the build needs ~6 GB; overriding it produces the same kill with less information.
- **A failed build is not as harmless as its banner says.** "`.next` was never touched" is true; **`node_modules` is not** — `npm ci` runs first (line 210), so from then on the old service can satisfy only requires it had already resolved. UAT's live service answered `500` mid-build (`Cannot find module … app-page-turbo.runtime.prod.js`) and cleared at the restart. **Production showed zero such lines** across 20:25–21:05 — the effect is route-dependent, so do not assume either way: `journalctl -u lanna-care | grep "Cannot find module"`.

## 3. THE PI STOPPED UNCLEANLY MID-RELEASE AND NOTHING COULD SAY WHY

**Journal ends mid-sentence at 20:50:25, no shutdown sequence, back 68 seconds later. Lutan confirmed he had not touched it.** Ruled out: the systemd watchdog (default, off) and heat (59–63 °C, nothing throttled). **Could not be read:** undervoltage flags reset at boot, and **neither `nvme-cli` nor `smartmontools` is installed**, so the NVMe's own error and unsafe-shutdown counters — the one record that survives a hard stop — were never kept. Two candidates, unseparated: a power sag under full build load (the UPS protects against an outage, not a sag, and it has carried this box through 38- and 59-minute cuts), or a storage fault that took the root filesystem out from under the kernel. **`#pimem` t3 installs the diagnostics; it is Lutan's, it needs `apt`.** If it happens again before then, you will have exactly as little to go on.

## 4. THE SHELTER'S WEBSITE IS OFF, AND ONE OF THIS RELEASE'S NOTES DESCRIBES IT

Signed out on production, **only `/` and `/api/*` answer**; `/adopt`, `/donate`, `/foster`, `/volunteer`, `/our-work` and even `/manifest.webmanifest` redirect to `/login`. The manifest is what rules out a pages fault: the deployment's `PUBLIC_SITE` is **`open`**, so the gate is **the Lanna shelter's own Website setting**. The release's second note promises the public an animal media page **nobody outside the shelter can reach today**. **Not established: whether this predates the release** — nothing in range touches the gate, and `0.59.2` shipped an `/adopt` note the same day unremarked, but that is an inference. **A question for Lutan.** It also makes the smoke test's whole *Signed out* section vacuous; record it `n/a`, do not tick it.

## 5. READ THE EXIT CODE OF THE THING YOU RAN — THREE TIMES THIS RELEASE IT WAS SOMETHING ELSE'S

- `… | tail -10; echo exit=$?` reports **`tail`'s** status. `check-test-plan.mjs` also prints a reassuring closing line regardless of findings, so a genuine exit 1 read as a pass and the cut PR went red for a missing colon in `n/a: <reason>`.
- `ssh … > file; echo "exit=$?"` reports **the redirect's** status, so a Pi build the kernel had killed reported 0. **Put `echo "SSH_REPORTED_EXIT=$?"` inside the remote shell.**
- A third on the test purge, caught at once because the first two had been.

**The habit, not the three instances:** redirect to a file and read the file, and never let a pipe stand between you and a status you are about to quote.

## 6. GAPS IN TEST — HE HAS NOW ASKED FOR THESE BY NAME FOUR RELEASES RUNNING

**8 of 26 plans `pending:` on manual verification**, none a `Result: fail`: `deceased-visit-lock`, `drop-th-columns`, `labels-readers-rest`, `learned-names-animals`, `project-folder-dates`, `record-0-59-2`, `slip-warning-opens-the-bill`, `uat-drive-placeholder-unique`. **One of the eight is the previous release's own record, so the manual gap is two releases deep.** **Press `drop-th-columns` first:** it is the plan for the migration that dropped columns on production, and its own check is the save that broke during the window in §1.

## 7. WHAT WENT RIGHT AND SHOULD NOT BE RE-DERIVED

- **`0599` closed the previous edition's §1** — `shelter_time_zone()` is re-owned, and the strict lint reads **`0 flagged (0 views, 0 functions, 0 tables missing definer_all), 44 allowed by name, 0 stale`** on production *and* UAT, re-measured rather than inherited.
- **`check-deferred-notes.mjs`: none carried, third consecutive cut.** `check-test-plan --finished`: nothing half-written, first time in two releases.
- **A production backup was confirmed in both Drive and R2 before any schema change** (17 h old). Worth keeping as a habit whenever a file drops anything.
- **Before-picture of the table a migration rewrites** (procedure §5) was taken for `0601`. It also surfaced §8 below.
- **Both purges exit 0**, production across two zones and five hosts; test and UAT share a zone, so **one test purge covers both** — do not look for a separate UAT purge.

## 8. THE OLDEST GAPS, EACH RE-TESTED RATHER THAN RE-COPIED

- **`supplier-fk-flag` is red on production, for the second time with a different key.** Now `supplier_payees` (`0573`); `0.58.0` recorded the same shape for `held_files.supplier_id`, since added to the list. Not a hole — a list entry a stream did not add. **Named, not fixed.**
- **The `0.51.0` System status tiles are still unseen on production — TWENTY-SECOND release.** Nothing in this range touches `src/app/admin/status/`.
- **Nothing behind sign-in checked by a person in `0.58.0` through `0.59.3`** — five releases stacked.
- **The two auth-mail Worker secrets are still absent** (`#nodep` step 2). **His call, with notice** — unchanged, not a thing to quietly do.
- **`advisories.yml` red since 2026-10-23.** Cause unchanged: the nightly runs `audit:prod` (fails on any high) while the PR job runs `audit:register` (fails only on an *unregistered* high), since #1055 on 2026-10-28. The whole red is `GHSA-5j98-mcp5-4vw2` (`glob`, registered, unreachable). **`CLAUDE.md` forbids editing `advisories.yml` to make a red go away**, so moving the nightly onto the register needs Lutan's yes and a decision file.
- **Read severity from the JSON, never from the grouped heading** — the previous edition's lesson, which held on first contact this time: **one high and six moderate**, where the text says "4 moderate, 4 high" by counting packages.

## 9. WHAT IS STILL SETTLED — DO NOT RE-DERIVE IT

- `test-plan` is **advisory, permanently**; `audit` showing `skipped` **is not a pass**; every PR merges on green **on your own head commit, read with `--json headSha`**; a red check is never merged past.
- **The version/email trap:** ask about the **email**, derive the version and `major` from the answer. Fourth release running on *"minor, no email"*; `cut-release.mjs --verify` asserts the pair (`majorReleasesSince` empty, with a control that still finds `0.59.0`).
- **Mail exercised only in the negative — five releases now.** Nothing has sent a real release mail since `0.59.0`.
- **`check-deployed-hosts.mjs` reporting production sign-ups OFF and exiting 0 is CORRECT**; the runbook's prose is wrong. **Fourth consecutive release recording it.** Fix the prose or stop recording it; do not "fix" the script.
- **`main` holding still through a whole release is the cheap outcome, not evidence of anything.** Eighth release running.
- **Two touches were asked of Lutan this time, not one** — the production deploy, and adding swap to the Pi. The target is one answer and one command; the second was a fault, and it is `#pimem`.
