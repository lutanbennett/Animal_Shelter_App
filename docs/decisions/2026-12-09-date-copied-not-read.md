# The model copies the date as printed; a script converts it (#dtcnv)

**Decided 2026-12-09.** `#xtrac` measured dates as the one weak field (text model 5/12 cold, image model 2/12, none
of 4 Thai-calendar dates right). The split is the one `scripts/upload-blood-work.mjs` already uses: the model reads,
a script decides and refuses.

## The split is total
- **Prompt (eval mode `copied`, `scripts/extraction-eval/run.mjs`):** the date field is "copied exactly as printed";
  one added line says: same digits, separators, month word and year; do not reformat, convert or correct; null if
  unreadable. It asks for no judgement: no "if it is a Buddhist year", no century. (The original wording said
  "YYYY-MM-DD in the Common Era", which is the conversion request that failed.)
- **Converter (`scripts/lib/printed-date.mjs`, `parsePrintedDate`)** throws `DateRefusal`, writes nothing, so a
  refusal leaves nothing half-done (the caller treats it as "ask a person").
- No Buddhist-era converter existed for reading (`src/lib/format.ts` only adds 543 when displaying).

## Converter rules
Year 4 digits 2400..2700 is Buddhist era, minus 543; 2 digits is 2000+yy; years before 1990 refused. Thai numerals,
English and Thai month names (short and long) read; a time of day is ignored. Numeric order comes from the lab's known
format (`order`); with none, it is decided only when one reading is impossible (25/04) and **04/05/2025 is refused**.
Refused: nothing found, several dates, day not in month, month > 12, future dates (shelter's today), 2-digit years
landing in the future (69), month-first names ("Nov 3, 2026": not a format we read), any other year length.
**How many formats real reports use is not established**: these are the three layouts of the synthetic set plus
common forms. The tail is refused, not guessed.

## Proof
`scripts/printed-date.test.mjs`, 9 tests, no model. **Date-only model measurement: NOT TAKEN.** The PC was not
quiet (other streams' dev servers and builds running; Ollama not answering), and the contention rule
(`2026-12-09-quiet-pc-contention-rule.md`) says a contended run is discarded. It is runnable on a quiet machine:
`node scripts/extraction-eval/run.mjs --mode copied --model <m> --input text|image --out <file>`, then `--report`;
read only the `collection_date` and `date` rows. The 4 Thai dates are fixtures lab-c1, lab-c2-photo, bill-c1,
bill-c2-photo. Caveat unchanged from `#xtrac`: the earlier guided gains were an upper bound.
