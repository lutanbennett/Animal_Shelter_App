# Filling in the past CBC results (#cbcch t6)

`scripts/backfill-cbc-values.mjs` has three commands: `export` (read only: the CBC tests with no values, their results box and attached
files, into `.local/`), `sample` and `load` (dry run unless `--apply`). The transcription is a plan file, because reading a report image
is a model's job and the script's job is to turn it into the same rows every time (`analytes.ts`, as the loader does).

- **Typed stays typed.** A value moved from the results box keeps the box's number and is marked `typed`; its unit and normal range come
  from the attached report. The script refuses a typed value that is not in the box. A number that disagrees with the report is shown to a
  person, not silently corrected.
- **A CBC test with a separate Blood Chemistry Panel on the same day takes only the CBC and plasma protein lines**; the chemistry is t7's.
  With no such sibling, everything the sheet prints is saved on the CBC test.
- **Held, not loaded:** a report that visibly belongs to another animal, or whose date is a different year from the test.
- **Nothing is replaced** (`on conflict do nothing`), and the results box and file are never changed.
- `analytes.ts` gained the names NOVEL and the Veterinary Diagnostic Center print ("WBCs", "RBCs", "Neu#_seg", "Neu#band",
  "Platelets (manual)"). Without them those values would not chart with the other labs'.

**Not yet done:** the production save waits for Lutan's check of the sample of 10.
