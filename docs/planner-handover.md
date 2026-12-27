# Planner handover — edition `812`, 2026-12-27

> **Before quoting this, check its edition against origin/main:** `node scripts/check-handover-fresh.mjs`. A copy read before a pull is stale.

**A delta against `811`.** The epic rule, the bring-forward exception and the one-migration-per-batch rule are unchanged. Everything in `811` and earlier stands unless this edition says otherwise.

## Streams covered

This edition covers the nine planned streams that merged after `811`, plus the seven planned streams that merged after the ninth. Those seven count towards `813`.

| Stream | PR | tokens | band | counts for |
|---|---|---|---|---|
| blimp-receipts | #2827 | 172,311 (under) | 200–270k@sonnet/low | 812 |
| bldat-refile | #2828 | 159,639 (under) | 180–230k@sonnet/low | 812 |
| xprpt-subject-9 | #2829 | 202,465 | 190–265k@sonnet/low | 812 |
| slgap-matches | #2830 | unmeasured | 200–270k@sonnet/low | 812 |
| cfsiz-meter | #2831 | 172,110 | 170–230k@sonnet/low | 812 |
| cfsiz-letters | #2832 | 198,753 | 170–290k@sonnet/low | 812 |
| crshd-fixes | #2834 | unmeasured | 170–290k@sonnet/low | 812 |
| cfsiz-one-copy | #2835 | 161,255 (under) | 250–320k@sonnet/low | 812 |
| rslst-care | #2836 | unmeasured | 155–200k@sonnet/low | 812 |
| page-speed | #2837 | 299,072 | 250–320k@fable/low | 813 |
| bills-pictures | #2838 | 159,519 (under) | 170–230k@sonnet/low | 813 |
| review-hub-speed | #2839 | 190,527 | 190–265k@sonnet/low | 813 |
| bills-list-speed | #2840 | unmeasured | 220–290k@sonnet/low | 813 |
| bills-date-filter | #2841 | unmeasured | 160–200k@sonnet/low | 813 |
| stop-prefetch | #2843 | 154,934 (under) | 170–230k@sonnet/low | 813 |
| big-pages | #2844 | 217,176 | 185–250k@sonnet/low | 813 |

- Every figure comes from the PR's `stream-usage:` comment, read on 2026-12-27. Five say `unmeasured`, which means the stream did not call the usage tool. They are not lost figures.
- No stream went over its band. Six came in under it, so the lower rows may be set too high. Re-measure before you lower any of them.
- **The counter for `813` is at 7 of 9.** Batch 3 of plan 24 will take it to 9 or past it.

## Where things stand

- **Plan 23 is finished.** Its nine streams are the first nine rows above.
- **Plan 24 (2026-12-27) is at batch 3.** Mode: **he starts each batch**. Epic: Bills and expenses.
  - Batch 1 merged: bills-pictures, review-hub-speed (migration `0643`, dev only), bills-list-speed.
  - Batch 2 merged: bills-date-filter, stop-prefetch (all links have prefetch off, through `@/components/Link`, and a lint rule enforces it), big-pages.
  - Batch 3 is **running**: explorer-cards (#xprpt t6, port 3014), refile-loaded (#bldat t4, 3015), xprpt-subject-10 (#xprpt t5, migration expected `0644`, 3016).
- **The app still refuses to start sessions on a turn it began itself.** Batch 2 and batch 3 both needed his "start the streams".
- **`worktree.mjs streams` flags two migrations** while review-hub-speed's merged worktree still exists. The warning is false until `/clean-streams` clears that worktree.

## Production findings (#bslow t11, filed with his yes)

- Timed on 2026-12-27, one round of GET requests through his own signed-in Chrome. Copying the session cookie did not work because the auth cookie is httpOnly.
- **Six pages failed to load:**
  - /weight/new and /website-updates got no answer within 60 s.
  - /upcoming-visits showed the offline page at 40 s.
  - /text/approve, /suppliers and /uploads/waiting showed it at 20 s, which is the Worker's origin timeout.
- The Pi was idle at the time, with load 0.00, and answered at once when asked locally. The site recovered within minutes. So the stall sits somewhere between Cloudflare and the Pi.
- **t11: re-time those six pages at a quiet hour**, to tell one stall apart from six slow pages.

## Waiting on his yes

- **#slgap t12:** move the fuel slip from bill 858 to bill 841. Do a dry run first.
- **Migrations:** production has `0639`–`0643` pending, plus `0644` if batch 3 merges it. Check this with `--status --env production` before saying anything about it.
- His own decisions: #blimp t71, #blimp t64, and the two undated petrol bills (#slgap t13).

## Asked or offered, and not answered

- **Findings from #2840, not filed:**
  - Add a trigram index on `bill_lines.description` for the words search.
  - Suppliers and animals are still loaded in full on /bills/list.
- **Findings from #2844, not filed:** the product-site section of Translations still sends all its rows.
- **Not checked in a browser:**
  - the undated tick on /bills/list
  - Expenses, Tax pack and its print
  - the prefetch count in the Network tab
- Everything under this heading in `811` is still unfiled. **Offer each item to him and file nothing without his yes.**

## Owed by the planner

- **`/clean-streams`:** every plan-23 and plan-24 worktree, plus this edition's own. Check each PR's usage comment first; all sixteen above have one. The dev servers on ports 3003 and 3008 belong to merged streams.
- **Republish the backlog page:** run `bills-tally`, then `gen-backlog.mjs`, then the grep check, then publish to the existing artifact.
- **When batch 3 merges:** run refile-loaded's production dry-run command, which its PR will give. Then measure the day's streams the next morning.
- Lutan's own steps from `810` still stand.
