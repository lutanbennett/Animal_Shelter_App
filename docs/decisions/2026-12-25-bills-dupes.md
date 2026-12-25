# A bill cannot be entered or loaded twice unnoticed (#bfind t3, t4)

**t3, the form.** `LookalikeWarning` and `findLookalikeBills` already caught same supplier, same amount, same day (widening for month/year/no-date), ignoring voided bills, and asked rather than refused. The gap was that each match was text only, so the person could not look at the existing bill. Each match now has an "Open this bill" link to `/bills/list#bill-<id>` in a new tab, so the half-typed form is not lost. Still a warning, never a refusal: genuine pairs exist.

**t4, the loader.** `scripts/lib/bills-already-there.mjs` compares each row with the shelter's non-voided, day-dated bills. Same supplier + day + amount AND an animal both name is **already there**: skipped. Same supplier + day + amount with another animal, or no animal on either side, is a **question**: counted, and **held out** of the load by default. `--load-questions` loads them after a person has looked. Why held out and not loaded: the point is that a reload adds nothing already there, and a missing animal cannot prove a bill is new, while three dogs at 2,100 each on one day are real bills that a skip would wrongly lose; holding them is the only choice that is wrong in neither direction, and the count says how many to look at. `--dry-run` reports both counts (`rowsAlreadyThereSkipped`, `rowsThatMatchOneAlreadyThereButNotItsAnimal_question`).
An animal on a loaded row is what the loader already settles (a visit, a line's resident); a row whose bill names no animal is therefore always a question against an existing bill.
A row held out that a kept row names as its deposit stops the run with a message.
Existing animals are read from `bill_lines.resident_id`.

Found, not fixed: `src/lib/bills/import.ts` (the in-app CSV import) has no such check; owned by `imcap-capitals` this batch.
