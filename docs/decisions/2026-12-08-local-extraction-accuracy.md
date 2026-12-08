# Can a local model read the fields off a lab report or a bill? (#xtrac)

## Answer

**Accurate enough to pre-fill a form a person confirms, except for dates. Not accurate enough to write anything
unchecked.** Lab values (120 of 120) and bill totals (24 of 24) were right in every run. Dates were wrong in most
runs without layout notes, and the image model got none of the Thai-calendar dates right even with them. No run
ever said "I cannot read this" about a field that was there, so the safety has to come from the writing script's
checks and the person, not from the model refusing.

This is measured on invented documents. It was **not** compared with the frontier model on the same set, and no
real report was read.

## Method

- **Real local models**, already installed on the development PC: `qwen3:8b` reading a document's text layer, and
  `qwen3-vl:8b` reading its image (what a scan or photo is). `qwen3-vl:30b` was not run. The dev stand-in
  (`scripts/dev-assistant-model.mjs`) is a few rules, not a model, and cannot answer an accuracy question.
- **12 invented documents**: 3 lab layouts and 3 bill layouts, two of each. One layout of each is in Thai with
  Buddhist-era years; two are tilted and blurred "photos"; one report has no animal name and one invoice no number.
- **Cold** (the task only) against **guided** (plus short notes on each layout). One run each, temperature 0, seed 1,
  thinking off, 8192 context, different documents one after another. 48 readings, 312 fields.
- Each field scores **right**, **refused**, **wrong-caught** (the writing script's checks would refuse it: unknown
  resident or panel, impossible or future date) or **wrong-silent** (it would be written).
- `scripts/extraction-eval/`: `render.mjs` (documents), `run.mjs` (measure; `--report <file>`), `score.mjs`;
  the raw readings are `results.jsonl`.

## Figures

| Model and input | Notes | Right of 78 | Refused | Wrong-caught | Wrong-silent | Dates right of 12 | Median seconds |
|---|---|---|---|---|---|---|---|
| `qwen3:8b` text | cold | 64 (82%) | 0 | 1 | 13 | 5 | 47 (27-81) |
| `qwen3:8b` text | guided | 73 (94%) | 0 | 1 | 4 | 12 | 50 (32-80) |
| `qwen3-vl:8b` image | cold | 65 (83%) | 0 | 5 | 8 | 2 | 218 (201-258) |
| `qwen3-vl:8b` image | guided | 72 (92%) | 0 | 1 | 5 | 7 | 222 (205-262) |

**Machine load beside the timings** (8 logical processors, 32 GB, no graphics card used): no build running during
any reading, one model resident; CPU busy before each 21-45%; free memory 7.2-19 GB. Timings from the first
attempt were taken while the PC was swapping and are discarded; none of them is in this table.

By language of the document (guided):

| Input | English, all fields | Thai, all fields | English dates | Thai dates |
|---|---|---|---|---|
| text | 49 of 52 | 24 of 26 | 8 of 8 | 4 of 4 |
| image | 50 of 52 | 22 of 26 | 7 of 8 | 0 of 4 |

- **By field:** values, totals and (for the image model) supplier, lab name and invoice number were right
  throughout. Panel sets were right 22 times in 24.
- **Several of the text model's cold "silent" errors are form, not misreading:** the Thai name of a supplier or lab
  where the English one was asked for (4), and `RCPT#` left on a receipt number (2).
- **Fields that are absent:** asked 8 times (2 documents, 4 runs), the models returned nothing 3 times. The other 5
  returned something: "K9" for a missing animal name (4, caught by the resident list) and, once, an invoice number
  made up from the date (silent).

## Does knowing the layout change the answer?

**Yes, and mostly through dates and names.** Guided cut silent errors from 13 to 4 (text) and 8 to 5 (image), and
took the text model's dates from 5 of 12 to 12 of 12. It did not teach the image model to subtract 543 reliably:
told to, it still returned years such as 2022 and 2023.

Read this as an upper bound: the notes were written by someone who knew the traps in these documents.

**What would likely help more, not tested:** have the model copy the date exactly as printed and let the script
convert it, using the lab's known format. Converting calendars is arithmetic a script does not get wrong.

## Not measured

Real reports; handwriting, poor phone photos, multi-page files; a real PDF's text extraction (the text here is the
clean text of the rendered page); the frontier model on the same set; any larger local model; repeat runs; other
Thai layouts than the two invented ones; the date change above.

## Also learned

- `qwen3-vl:8b` ignores `think: false` and returned empty content after 600 tokens. Pre-filling an already-closed
  think block works.
- A run needing a local model wants a quiet machine: two 8B models beside a build left this one swapping.
