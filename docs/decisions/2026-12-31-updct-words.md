# The words typed with files fill the Add a file form, without AI (#updct t5), 2026-12-31

- **Reader.** `src/lib/search/upload-words.ts` (pure) names the animals, one date, one amount and the clinic or supplier. Dates come from `sentence.ts`, which now also reads two-figure years (28/10/26; 50 and up is Buddhist). `sentence.ts`'s own name matching refuses two animals of one name, so this file matches names itself and returns every candidate.
- **Never guesses.** A bare number is not an amount (it needs baht, a lead word, commas or satang). Two amounts or two dates fill nothing. More than one animal is asked; more than one supplier is left empty and named. With a date but no clinic visit on it, no visit is chosen.
- **A person's choice wins** over the words, field by field. Each word-filled value says "Read from your words".
- **What is kept.** A bill's waiting card gets `bill_date`, `amount`, `supplier_id`, the words as `note`, and `prefill = {words, fromWords}` naming the values nobody typed. No migration. Photos and clinic reports have no column for this, so their mark is on screen only.
- **Not filled.** Several bill files get no amount (each becomes its own bill). A bill held because Drive is disconnected, or a blood test's own form, gets none of these values.
