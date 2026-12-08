# What we know about reading lab reports and bills

**Purpose.** Text to give a model (or to whoever writes its prompt) before it reads a lab report or a bill, so it
is not reading cold. Started 2026-12-08 (`#kbase`). Nothing reads this file automatically yet: the only reader
today is a person or session, and `/upload-blood-work` points at it.

**This repository is public.** There are two files, and which one a fact goes in depends on whether it names anyone.

| Goes here | Goes in the private lessons file |
|---|---|
| Rules true of documents in general; the app's own panel types; measurements on invented documents | Each real lab's and supplier's report layout; lab-to-clinic and panel-to-test-type tables; confirmed name aliases; every correction a person makes; the run log; folder ids |

The private file is `lessons.md` in the `LCA blood work` folder on Lutan's OneDrive, outside the repo on purpose
(`docs/decisions/2026-10-15-upload-blood-work-skill.md`). `/upload-blood-work` reads it first on every run, updates
it after, and it **overrides this file** where they disagree. Never copy a name from it into this one.

**To add an entry:** put it under a heading below, one line or short paragraph, ending in `(source, date)`. A
measurement keeps its caveat in the same entry. If a correction can be stated without naming a lab, supplier,
person or animal, it belongs here as well as in the private file.

## Dates

- Take the date the sample was **collected**, not the date received, reported or printed. A report can show all
  three. (`.claude/skills/upload-blood-work/SKILL.md`, 2026-10-15)
- An analyser printout can show **previous** results and their dates beside the current ones. Take only the current
  column. (invented layout in `scripts/extraction-eval/fixtures.mjs`, 2026-12-08; not confirmed on a real report here)
- Thai documents use the Buddhist-era year: subtract 543 (2569 is 2026). A short form such as `29.9.69` is
  day.month.last two digits of the Buddhist year. (upload skill, 2026-10-15)
- Thai month abbreviations, January to December: ม.ค. ก.พ. มี.ค. เม.ย. พ.ค. มิ.ย. ก.ค. ส.ค. ก.ย. ต.ค. พ.ย. ธ.ค.
  (standard Thai calendar usage, written 2026-12-08; not taken from a report)
- On a bill, use the invoice date, not the due date. (invented layout, `fixtures.mjs`, 2026-12-08)
- **Untested idea:** have the model copy the date exactly as printed and let a script convert it. (`#dtcnv`;
  `docs/decisions/2026-12-08-local-extraction-accuracy.md`, 2026-12-08)

## Names

- The patient may appear as an English name, a Thai name, a name in brackets and a name in the file name. Keep every
  candidate; the lookup takes several. (upload skill, 2026-10-15)
- Where the shelter is named as owner, the printed form can be "owner / pet". The pet is the part after the slash;
  if nothing follows it, there is no name. (invented layout, `fixtures.mjs`, 2026-12-08)
- A match by close spelling, or two candidates, is a question for a person, never a pick. (upload skill, 2026-10-15)
- A lab or supplier may print its name in both Thai and English. Say which one is wanted. (accuracy test,
  2026-12-08, invented documents)

## Panels and test types

- One report can hold several panels (for example a CBC page and a chemistry page). Each becomes its own blood test,
  all pointing at the same file. (upload-skill decision, 2026-10-15)
- The app's test types as first seeded: CBC (Complete Blood Count), Blood Chemistry Panel, Thyroid Panel, Heartworm
  Test, Tick Borne Disease Panel, Cortisol Test, Urinary Analysis. The live list can differ: `lookup` returns it.
  (`supabase/migrations/0050_blood_test_types.sql`, read 2026-12-08)
- Common short headings: `HEMA` for a CBC, `CHEM` or เคมีเลือด for blood chemistry. (invented layouts,
  `fixtures.mjs`, 2026-12-08)

## Numbers that look like the one wanted

All from invented layouts in `fixtures.mjs`, 2026-12-08; check each against a real document before relying on it.

- A customer number or member number is not the invoice or receipt number.
- A receipt number does not include its printed label (such as `RCPT#`).
- The total is the total including VAT, never the cash tendered, the change or a previous balance.

## What a model has been measured to do

Source for all of this: `docs/decisions/2026-12-08-local-extraction-accuracy.md`, 2026-12-08. `qwen3:8b` on text and
`qwen3-vl:8b` on images; **12 invented documents, one run each, no real report, not compared with a frontier model.**

- Lab values 120 of 120 and bill totals 24 of 24 were right.
- No model ever refused a field that was there, so safety comes from the writing script's checks and the person.
  Asked for a field that was absent, models returned something in 5 of 8 cases, once an invented invoice number
  that no check would catch.
- Dates, of 12: text model 5 cold, 12 with layout notes; image model 2 cold, 7 with notes, and **0 of 4
  Thai-calendar dates even with notes**.
- With layout notes, silent wrong answers fell from 13 to 4 (text) and 8 to 5 (image). **This is an upper bound,
  not a forecast:** the notes were written by someone who knew where the traps in those documents were.

## What is not in here, or not known

- **How many real reports have a known answer in the database** (the ground truth for testing a model) has not been
  measured. It needs a production read or a Drive listing.
- No real lab's layout, and no lab, clinic, supplier, resident or alias. Those are the private file's.
- Nothing from the private file was read or copied to write this.
- No text of any report is stored in this file. Since 2026-12-09 `/upload-blood-work` keeps each read's text and
  fields in the database (`lab_report_reads`; `lab_report_read_changes` shows which fields were corrected). It is
  not searchable and must not be put in a search index until Google's Workspace AI Addendum has been read.
- Nothing measured on handwriting, poor phone photos, multi-page files or a real PDF's text layer.
