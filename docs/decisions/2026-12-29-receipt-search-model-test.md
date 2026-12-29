# Receipt search: a local model reads the photos (#rcsim t3 step 2)

2026-12-28 to 29, overnight. `qwen2.5vl:7b` through Ollama on the development PC read 60 of step 1's 201 receipts from their
photos. The same search (`suggestFromReceipt`) was then run on what it read, against Claude's saved texts, with each receipt's own
text left out. Production was only read. What the model read is in the main checkout's `.local/rcsim-model-FINANCIAL-DATA/`, not
here.

## How the 60 were picked

`node scripts/read-receipts-local.mjs --select 60`: each group (with a phone, shop name only, neither, as Claude read them) in the
same proportion as in the 201, rounded by largest remainder (34, 19, 7). Rarest group first; within a group the next receipt is
from the supplier with the fewest already taken, ties by md5 of the attachment id. They came out as 60 different suppliers.

## Result on the same 60

| Receipts | Tested | First right: Claude's text / local model | Top three: Claude / local | No suggestion: local |
|---|---|---|---|---|
| All | 60 | 45 (75%) / **27 (45%)** | 47 (78%) / 28 (47%) | 21 |
| With a phone | 34 | 24 / 16 | 25 / 17 | 10 |
| Shop name only | 19 | 17 / 10 | 17 / 10 | 7 |
| Neither | 7 | 4 / 1 | 5 / 1 | 4 |
| Of the 50 findable | 50 | 45 (90%) / 27 (54%) | 47 (94%) / 28 (56%) | |

One best sample per supplier: Claude's text 42 first, local model 24. Claude's "none" on all receipts was 2.

## What the model got wrong

Compared with Claude's reading, which is itself not checked against the paper:

- A phone number matched on 19 of the 34 receipts where Claude read one.
- A shop name matched on 17 of the 50 where Claude read one (one name containing the other, ignoring spaces and punctuation, so a
  single misread Thai letter counts as a miss).
- **Only 12 of the 60 replies ended normally.** 41 were stopped by Ollama for repeating (35 ended in a run of blank lines) and 7
  ran to the 2,000-token limit. In 23 of the 41, less than half as much text survived as Claude read. Names and phones are asked
  for first, so they are not lost to this; words further down the receipt can be.

So the figure is for this model **with these settings** (structured JSON reply, temperature 0, seed 1, 8,192 context, image at most
900×1300). No other setting was tried, so how much of the gap is the repeating and how much is misreading is **not established**.

## Time and load

258 s a receipt on average, 203 s median, 48 to 691 s; 4.3 hours of reading, run 21:51 to 02:14 Thai time. The model ran on the
CPU only. Nothing built during the run. Sampled every 15 minutes: CPU 52 to 57%, free memory falling from 13 to 7.6 GB of 31.8.
One model was loaded and it was unloaded at the end.

## Choices made while running

- **Replies are streamed.** The first try asked for the whole reply at once, and when Ollama aborted a repeating reply the whole
  receipt was lost. The run was stopped after one good receipt and one lost one and restarted; the good one was kept.
- A receipt's group is the one Claude's text puts it in, for both readers, so the rows compare the same receipts.

## Recommendation (Lutan's call)

**Do not run the other 140.** The condition was "only if the result is close to 90%"; it is 45%, or 54% where the supplier had
another saved receipt. Another 10 hours would measure the same setup more precisely and would not change the answer. If a local
reader is wanted later, the next thing worth testing is a few of these 60 with other settings or another model, when the Mac mini
or a quiet slot is there.

## Lutan's answer, 2026-12-29

Asked whether to stop at 60: *"Yes, stop at 60"*. The other 140 are not run, and `#rcsim` t3 is done.
