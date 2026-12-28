# Receipt search: first test with the answers hidden (#rcsim t1, t3 step 1)

2026-12-28. Lutan's answer that day was "Read 200 first". 201 real receipts were read by Claude (claude-sonnet-5-6) and loaded into
production's `attachment_texts`; that load is the only production write. The search (`suggestFromReceipt`) was then run on each with
its supplier hidden and its own text left out.

## How the 200 were picked

`node scripts/test-receipt-search.mjs --env production --pick <n> --out <file>`: one receipt per bill, bills with a supplier and a
receipt file, not voided, nothing that says salary. Suppliers take turns (every supplier gives one before any gives a second), so
uncommon suppliers count for more than in daily use. Order within a supplier is the md5 of the attachment id. 230 were picked and
read in order until 200 were passed; one photo was blank and was left out. All 75 suppliers that had a receipt are in the set. No
bank or salary slip turned up.

Only what is printed or written on the receipt was recorded: a name or phone was never inferred from another receipt. The text is
the heading, address, phones, tax number, item lines and total, not every footer.

## Result

| Receipts | Tested | First suggestion right | Right one in top three | No suggestion | Findable | First right of findable | Top three of findable |
|---|---|---|---|---|---|---|---|
| All | 201 | 158 (79%) | 166 (83%) | 5 | 178 | 89% | 93% |
| With a phone | 113 | 84 (74%) | 91 (81%) | 2 | 96 | 88% | 95% |
| Shop name only | 64 | 56 (88%) | 56 (88%) | 2 | 59 | 95% | 95% |
| Neither | 24 | 18 (75%) | 19 (79%) | 1 | 23 | 78% | 83% |

"Findable" means the right supplier has at least one other receipt among the saved ones. Where it has none, the search cannot be
right, whatever it does.

## One best sample per supplier

Lutan asked whether one best sample per supplier would be enough, so step 1 was run again that way. The sample is the supplier's
saved receipt with the most clues (a phone, then a shop name, then the most text), never the bill being tested.

| Receipts | Tested | First right: all / one sample | Top three: all / one sample |
|---|---|---|---|
| All | 201 | 158 / 146 | 166 / 155 |
| With a phone | 113 | 84 / 83 | 91 / 89 |
| Shop name only | 64 | 56 / 49 | 56 / 50 |
| Neither | 24 | 18 / 14 | 19 / 16 |

One sample does worse, above all without a phone, so keep using all the saved receipts. Another rule for choosing the sample might
do a little better; none was tried.

## What this does and does not say

- The saved set is only these 201. With all the receipts read, more would be findable, so the all-receipts figure should move
  towards the findable one. That is expected, not measured.
- The reader was Claude. Step 2 measures what a local model's misreading costs, and will not do better than this on the same set.
- Bills that carry the same photo are all left out together (one pair was found), or a receipt would find itself.

## Recommendation on step 2 (Lutan's call)

Overall 79% is short of 90%; on findable receipts it is 89%. Run step 2 on the 60 receipts as agreed (about four hours on a quiet
PC), and compare its 60 with the same 60 here, not with the 201. Run the other 140 only if that comparison is close.

## Re-running

`--fetch <list> --dir <folder>` downloads the photos and records each file's hash; `--run <list> [--queries <json>]` prints the
counts. `--queries` takes another reader's text for the same receipts, which is what step 2 needs. Keep every file outside the
repository.
