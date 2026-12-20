# Real documents scored with the local vision models (#z04wr t5, t7)

**Measured 2026-12-20/21 on the development PC, no build and no other model beside any row (every row records CPU,
free memory and `build`). The decision on a machine is Lutan's; this lays out the evidence.** No name, supplier or amount
is in this file. The real files, their true answers and the raw readings are in the main checkout's
`.local/extraction-real-PERSONAL-DATA/` and nowhere else.

## The true answers are my own reading, not yet confirmed by a person
Nothing the shelter recorded matched a file, so before any model ran I (Claude) read each document and wrote its answers
to `manifest.json` in that folder. **A person should confirm them.** One value is ambiguous and is reported
separately: receipt 4's total (a printed total and a hand-written reduction, so two defensible figures; I used the printed
one). Residents are scored as the name **printed on the page** (Thai script); matching a printed name to a resident record
is a later step, so a model that writes the name in English scores wrong-caught, and says something about the task design
more than the model. Shop names may carry a Thai or English form; I listed accepted printed forms per document, and a
miss there (e.g. a brand printed beside the legal name) scores wrong-silent, so the supplier row **overstates** error.

**Set: 13 documents** = 6 lab reports (one Thai laboratory, Buddhist-era dates) and 7 receipts (2 Buddhist-era dates,
1 hand-written, the rest Thai or Thai and English). **Dropped, 7 of 14 files in the Blood work folder:** four cropped result
tables (no lab, resident or date), one icon, one urinalysis report and one PDF ultrasound (the schema asks for none of their
fields), plus one file I did not open that is the same size as another and probably a copy. Fields a real lab report holds
that the schema lacks (haemoglobin, platelets, BUN, AST, differential counts, urinalysis) are **not scored**. No PDF or
multi-page path was built: none of the 13 needed one.

## t5: the date-only measurement (12 invented fixtures, `--mode copied`, rows in `scripts/extraction-eval/results-copied.jsonl`)
| | right | refused | wrong-caught | wrong-silent | the 4 Thai-calendar dates |
|---|---|---|---|---|---|
| `qwen3:8b`, text | 11 of 12 | 0 | 0 | 1 | 4 of 4 right |
| `qwen3-vl:8b`, image | 12 of 12 | 0 | 0 | 0 | 4 of 4 right |

Earlier cold figures (`2026-12-08-local-extraction-accuracy.md`): 5 of 12 text, 2 of 12 image, 0 of 4 Thai. Copying the
date and converting it in a script (`#dtcnv`) is what moved it.

## t7: real documents, copied-date mode, image input, one model at a time
Wrong-silent first. Counts are fields; 82 fields per model.

| | right | wrong-silent | wrong-caught | refused |
|---|---|---|---|---|
| `qwen3-vl:8b` | 68 | 7 | 5 | 2 |
| `qwen2.5vl:7b` | 68 | 7 | 6 | 1 |

By kind of field (documents in brackets). **Dates:** both models right on all 6 lab dates; on the 7 receipt dates
`qwen2.5vl` 7 right, `qwen3-vl` 6 right and 1 refused. That includes both Buddhist-era receipts. **Lab numbers** (5 each
on 6 reports, 30 values): **30 of 30 right for both**. **Lab name:** 6 of 6 both. **Panel list:** `qwen3-vl` 6 of 6;
`qwen2.5vl` 3 right and 3 **wrong-silent** (it listed a fourth panel the report does not hold). **Receipt total:** 6 of 6
right for both on the six unambiguous receipts. **The ambiguous total** scored right for `qwen3-vl` and wrong-silent for
`qwen2.5vl`; treat as no evidence either way. **Supplier:** `qwen2.5vl` 6 of 7, `qwen3-vl` 4 of 7 (two of its misses
are a fuel brand printed on the receipt that my accepted-forms list lacked; one is a long Thai-and-English shop line).
**Invoice number:** the weak field for both (`qwen3-vl` 2 right, 4 wrong-silent, 1 refused; `qwen2.5vl` 4 right, 2
wrong-silent, 1 refused). Two kinds of miss: where I recorded no invoice number the model picked another printed number
(a transaction or member number), and on the long reference numbers it dropped or changed a digit (18 of 20 characters
matched in one case). **Resident:** all 11 misses on 12 are caught because the name is not on the known list (the models did not return the name exactly as printed; I did not check how they differed); that is the task design above.

By language: Thai-laboratory reports are where both models are strongest (numbers, dates, lab names perfect); the Thai
receipts are where they differ. Thai, **the deciding case**, is read well for the date and the total and poorly for the
supplier's name and any long number.

**How much this can bear:** 13 documents, 6 of them one laboratory's layout, and my own reading as the truth. It says the
models are good enough to **propose** a lab report's dates and numbers for a person to check, and it cannot say how often
a new layout, a crumpled receipt or a different lab would fail. Rates from 6 or 7 documents are not rates.

## Time and load
`qwen3-vl:8b` mean 260 s a page and `qwen2.5vl:7b` 240 s, both on **100% CPU** (no GPU), 7 to 30% CPU busy beforehand,
7 to 19 GB free memory, no build beside any row. A first run timed out at five minutes waiting for the first byte on a
large photo; the runner now uses `node:http`, which has no such limit, and the rows already taken were kept.

## Which model, for which document
- **Lab reports: `qwen3-vl:8b`.** It had no panel error and no wrong-silent number or date; `qwen2.5vl:7b` added a panel
  that is not on the report three times in six.
- **Receipts: neither is better; `qwen2.5vl:7b` read more suppliers and invoices, `qwen3-vl:8b` read supplier names
  less often.** Either way supplier and invoice number are proposals that a person confirms, and the existing refusal
  checks (known supplier, a total that adds up) must catch the rest.
- Dates and lab values are good enough to fill a form for a person to confirm; **nothing here supports writing without
  one.** The "ask about the last 10%" rule in the document-first vision stands.

## What this means for buying a machine
The failures I saw are **wrong choices and wrong transcriptions, not slowness**: an extra panel, a dropped digit in a
long reference number, a brand read instead of the legal name. A faster machine reads the same page to the same wrong
answer in less time. What a faster box buys is **time**: 4 to 5 minutes a page on this CPU is workable for an overnight
batch and not for a person waiting at a screen. A bigger model (`qwen3-vl:30b` is installed and unmeasured here) is the
only part of the purchase that could address the digit and panel errors, and **this run did not test it**, so there is no
measured case that a bigger model fixes them. The honest reading: the idea works for dates and lab values; the weak
fields are fixed by checks and a person, not by hardware; a machine is justified by speed (if people will wait for the
reading) or by trying the bigger model, and neither has been measured. **Not decided here.**

## Not done / found
`qwen3-vl:30b` and the text-only path on real documents were not run (the brief asked for the two vision models). No
real document was sent to any service; the scorer calls localhost only.
