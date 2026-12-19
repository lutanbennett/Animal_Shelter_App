# Planner handover — edition `801`, 2026-12-19

> **Before quoting this, check its edition against origin/main:** `node scripts/check-handover-fresh.mjs`. A copy read before a pull is stale.

**A delta against `800`.** The epic rule, the bring-forward exception and the one-migration-per-batch rule are unchanged; read `800`, `799`, `798`, `793` and `792` for them.

---

## Where things stand

- **No plan is in hand.** Two nine-stream plans ran on 2026-12-19, both from the top epic down, and all eighteen merged. The next `/plan-day` starts fresh.
- **Mode: he starts each batch.** He says "start the streams" and the planner starts them with the dials set. No start was refused today, nine sessions and one extra.
- **The second plan came through the Release chat by mistake.** Its draft was checked against the tasks before he saw it, and four of eight streams came out. All three reasons still hold:
  - **payment slips (`#bphfl` t6, t16)** wait for the Director's full set: the 2026-12-18 trial matched none of five, and the Drive folders cannot be listed from a session;
  - **mirroring base data to UAT (`#blimp` t39)** was done by the 2026-12-16 refresh; only the shelter's properties are missing, and they exist nowhere;
  - **the UAT rehearsal (`#blimp` t40)** needs a release first: UAT runs released code only.
- **A task marked `buildable` is not always buildable.** Those three were. Read the detail to its end before putting one in a batch.

## Streams covered (merged, planned, since `800`): nineteen

wrtst-db-ci (#2527); blimp-clinic-visits (#2529), bphfl-remember-name (#2530), jnreq-count (#2531); shrec-registry (#2532), blimp-clinic-lines (#2533), nodoc-marker (#2535); obvst-one-visit (#2536), emhld-owner-types (#2537), nodoc-never-lose (#2538); invno-schema (#2542), blimp-blood-lines (#2543), shrec-alert (#2544); invno-import (#2545), emhld-medical (#2546), invno-form (#2547); emhld-photos (#2549), nodoc-shop-photos (#2550), nodoc-awaiting-list (#2551).

Not counted: public-forms-shelter (#2539), a single fix he approved outside the plan; #2528, #2534, #2548, other sessions' work. `800` also named `terser-advisory` as in flight: no pull request for it dated 2026-12-19 was found, and what became of it is not established. **The counter restarts at 0.**

## Measured (all `sonnet-5-5/low`, from the `stream-usage:` comments)

**Floor (`tokens − messages`): 110.0k to 111.4k**, the same range as `800`.

**12 of 18 in band.** Over: bphfl-remember-name 210, jnreq-count 204, blimp-clinic-lines 205 and invno-import 230 (all 150–200), shrec-registry 181 (146–175). Under: wrtst-db-ci 187 (200–280). **Unmeasured: shrec-alert**, which never loaded `get_usage`; telling each session to load it first fixed that for the six after it.

**Every overrun was a stream banded 150–200k or lower.** The quick-win row is now **180–230k** in the skill. The wider rows held.

## Asked and not answered

- **`#nodoc` t46: are old imported bills left off the missing-documents list?** He started the batch without answering, so the list shows them. Recommended: leave them off; one small migration. It matters before `#blimp` t29 loads them.
- **Two rules built on the planner's recommendation, told to him and not objected to, so never write "Lutan chose":** one blood test per bill, animal and day (#2543); existing shop products with no photo stay as they are (#2550).
- Still never asked: `#blimp` t53 (a visit dated before a death), t44, t45; `#tapvw` t3. One at a time.

## Found, worth knowing

- **Both public forms were refusing every visitor** (`#pubfm`). Fixed on `main`, **not on production until the next release**. Whether entries were lost is t3: its query is written and has not been run.
- **Old bills mostly carry no invoice number:** 37 of 1,133 got one. Do not promise finding old bills that way.
- **The lab column:** the upload's lines file takes `lab` = `yes` (CBC) or a blood test type's exact name. Lutan was told; whether his sheet has any marks is not known.
- **`nightly-watch.yml` crashed on its first two runs on GitHub**, both green nights, so they read as false failures. Fixed by the planner on `claude/nightly-watch-fix`: check that PR merged. A red run opening its issue is still unproved there; `advisories.yml` fails on purpose, so its next run shows it, and its standing issue is expected.
- `src/lib/releases.ts` conflicts in nearly every batch: each stream adds a line. Keep both sides.

## Owed by the planner

- **Production migrations before the next deploy: `0566`–`0579`, fourteen pending.** 0566–0576 were read on production 2026-12-19; the rest are dev-only by their PRs. `0570` before the app. Afterwards run `label-writers-can-run` and `tapvw-text-mask` with `--env production`.
- **`#mdryr` t5 before that release:** dev's copies of `0567`, `0571`, `0573`, `0574` were applied from earlier drafts. Then t4, the checksum backfill on UAT and production.
- **Read-only production counts:** `#pubfm` t3, `#obvst` t3, `#nodoc` t48.
- **Tonight's nightly checks:** `#shrec` t3 and t6.
- **`jnreq-count` will not archive:** the app says it has live work and none was found, with Remote Control off. Lutan was told to restart the app. Its folder, and those of any batch 3 session still open, clear with `worktree.mjs done` once the session is gone.
- `#drtre` t3 is a minute's work on this PC: point `.env.deploy.production` at the live Drive root.
