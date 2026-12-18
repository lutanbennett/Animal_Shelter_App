# Planner handover — edition `799`, 2026-12-18

> **Before quoting this, check its edition against origin/main:** `node scripts/check-handover-fresh.mjs`. A copy read before a pull is stale.

**A delta against `798`.** The epic rule, the bring-forward exception and the one-migration-per-batch rule are unchanged; read `798`, `793` and `792` for them.

---

## Where things stand

- **Plans run on 2026-12-17/18 since `798`: five, all one batch of three at a time, sessions started by the planner on Lutan's "please start the streams".** Every batch carried at most one migration (`0557`–`0571`). `worktree.mjs streams` prints MORE THAN ONE MIGRATION whenever a merged-but-uncleared worktree still has `migration=yes` in its brief: that is a leftover, not a fault; read the `branch` column before believing it.
- **The current plan (top-down by epic, agreed 2026-12-18 "Yes, all nine"):** batch 1 `orgcl-bdisc` #2499, `mail-logo` #2500, `emhld-drive` #2498 — merged; batch 2 `tapvw-mask` #2502, `emhld-timer` #2503, `upsgp-nut` #2501 — merged; **batch 3 IN FLIGHT** at the time of writing: `emhld-records` (migration, expected `0572`), `acctm-reader`, `uatrf-pcscript`. Lutan first answered "can we look from top down in the priorities" to a plan that had skipped higher epics: **present the plan as an epic-by-epic walk, naming why each higher story cannot run**, then the batches.
- **Held by Lutan:** `#blimp` (*"I am separating this out for you"*). He will supply a file of bills parsed and corrected, with vet appointments and deliveries linked by bill id. Everything waiting on the bills load (`#bphfl` t6, `#bldat`, `#9b0vq`, `#expac` t9, `#obvst`) waits on that file.
- **Answers given 2026-12-18:** `#orgcl` clinic pairing *"yes these matches are good"*; `#bdisc` t4 **(a)**, a discount carries its own negative VAT share (built in #2499).
- **Merges are no longer refused:** every stream since `798` merged its own PR on green.

## Streams covered (merged, planned, since `798`)

sec-prod-checks (#2456), 00e3u-tax-pack (#2457), pjdat-date-field (#2458), trord-translations (#2459), upsfl-test-races (#2460), bdsln-retire-cols (#2461), rsvfn-list (#2462), rxcap-schema (#2463), evart-artwork (#2464), rxcap-forecast (#2465), uatrf-shelter-id (#2466), rxcap-app (#2467), docs-fixes (#2468), rxcap-exceptions (#2469), emhld-schema (#2471), trxpy-skipped (#2472), emhld-email (#2473), drive-links (#2474), rqoth-prove (#2475), check-fixes (#2476), orgcl-schema (#2477), wsadd-terms (#2478/#2480), emhld-inapp (#2479), orgcl-switch (#2481), rmaud-attach (#2482), emhld-drain (#2483), uatrf-runbook (#2484), lgcch-proxy (#2489), orgcl-isvet (#2490), orgcl-vetcost (#2491), rqoth-schema (#2492), emhld-banner (#2493), fpnav-levels (#2494), uatrf-resume (#2495), rqoth-guard (#2496), rqoth-request (#2497), emhld-drive (#2498), orgcl-bdisc (#2499), mail-logo (#2500), upsgp-nut (#2501), tapvw-mask (#2502), emhld-timer (#2503).

**Forty-two streams, far past nine: this edition is badly overdue**, because several plans ran in one chat without stopping to write it. **The counter restarts at 0**; batch 3's three count toward the next edition. Not counted: #2470 `signin-landing` (unplanned, `effort=medium`, no band), #2485/#2486/#2488 (release 0.58.0), #2455 (handover). Whether every one of #2456–#2474 was planned is read from their briefed `band=`; all carry one.

## Measured (all `sonnet-5-5/low`, read 2026-12-18 from the `stream-usage:` comments)

**Floor (`tokens − messages`): 104.1k to 112.9k** across 39 read; most sit at 109–111k. Down at the bottom on `798`'s 107.8k, flat at the top.

**Out of the readings:** uatrf-runbook (`rescoped=yes`, `finished=blocked`: built option (b) before Lutan answered), fpnav-levels and mail-logo (`rescoped=yes`), signin-landing (no band).

**18 in band, 18 over, 3 under.** Two rows overran almost every time and should move:

| Row | Overran | Readings |
|---|---|---|
| Quick win, 143–170k | 5 of 6 | rsvfn 198, check-fixes 198, docs-fixes 177, trxpy 177, uatrf-shelter-id 217 (146–175); only lgcch-proxy 153 inside |
| Schema PR with code, 160–185k | 6 of 6 | orgcl-schema 249, emhld-schema 236, orgcl-isvet 208, rxcap-schema 199, rxcap-forecast 185 (edge), orgcl-bdisc 214 (160–200) |

**Proposal, not yet applied to the skill:** quick win **170–200k**, schema with code **190–250k**. The floor did not move enough to explain it; these rows were priced from older readings. Under: emhld-drain 211 (230–290), uatrf-resume 181 (200–270), rqoth-schema 176 (230–285) — all schema halves handed a specification, which is the discount the skill already names.

## Found, not yet filed by the planner

- `#rqoth`: the waiting count (System status, My tasks) does not include join requests (spec item 5); no manual topic for asking to join; the throwaway `test-shelter-2` admin on dev cannot be removed (rows reference it). Dismiss and the third-shelter case were not driven.
- `#emhld`: test and UAT Workers were not checked for the four platform Drive keys (`wrangler secret list`); test and UAT would file into production's platform folder.
- `#mail-logo` (#2500): the Send Email binding shows an inline image only when given raw bytes, not a base64 string — cause unknown; release mail now links its logo. No production release mail has shown it yet. `#lgcch` t4 not measured (needs two Gmail addresses).
- `#upsgp` (#2501): the Pi is **not** shown to be protected; t2 is three options for Lutan; `scripts/pi/ups-prove-upsmon.sh` is unrun; `upsmon.conf` is root-only and unread.
- `#tapvw` t3/t4 wait on one-letter answers (recommendation: keep every field; (a) keep answering for non-public residents).
- `#uatrf`: `shelters.drive_root_folder_id` on UAT still carries production's id (#2484).

## Owed by the planner

- **Production migrations owed before the next deploy: `0566`–`0571`** (read `--status --env production` 2026-12-18: 6 pending), plus `0572` once batch 3 merges. **`0570` must precede the app**: the bill form now sends a negative discount VAT the old constraint refuses.
- Checked 2026-12-18 and done: `tapvw-text-mask` on production (NOT MASKED, 0 of 312 private_only, so nothing leaked); `role-keys-shared` (only `admin`, decided by `is_admin`); `count-old-bill-rows` (tables already dropped on production and UAT, so `#bdsln` t16 is moot — tick it).
- Re-run `tapvw-text-mask` after `0571` reaches production: it should read MASKED.
- Clear the merged worktrees (batches 1–2 of this plan and earlier; `visit-docs-loader` is HELD), file the findings above, republish the backlog page, rewrite `.plan-day.md` (stale since the 17th).
- Propose the two band changes above to the skill in its own PR.
