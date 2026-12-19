# Settled vet clinic bills load their split lines: `--vet-lines` (#blimp t38, option a)

Lutan, plan of 2026-12-19. Builds on `2026-12-19-upload-vet-visits.md` (the animal rule) and `2026-12-13-bills-description-splitter.md`.

## What it does

`node scripts/load-bills.mjs … --visits --vet-lines`. **Opt-in, and it needs `--visits`**, because it is the visit rule that decides "settled", and
it changes what is written (lines, not one line), so it gets its own switch. Without the flag the SQL and counts are what they were.

A Vet appointment row (the loader's "remainder" row) that **would get a visit** under `--visits` is split like any bill: every line carries
`resident_id` (save_bill needs it for a vet kind), the visit is made or attached to as before, and afterwards the lines are pointed at it.
Nothing is typed Unallocated as a stand-in (option b not taken). A row whose animal is NOT settled keeps its one line exactly as today.

- A line's own `kind` stays; a line with none follows the bill's. The remainder, stated VAT, discounts: as the splitter's decision says.
  A minus line (discount) names no animal.
- A single animal: every non-minus line, and the remainder if the lines fall short, name it and its visit.
- **Several animals (deliverable 5): built, narrowly.** When every treatment line carries its own `resident_code` and the codes differ, each line
  goes to its own animal, each animal gets its own visit that day. Only when the lines add up to the whole bill: a remainder would belong to
  nobody, so a shortfall keeps the bill at one line (`severalAnimalsWithARemainder`). A treatment line without a code keeps it at one line too
  (`moreThanOneAnimal`). Names in the text never split a bill across animals.
- All or nothing: if any animal of a bill fails (deceased, a visit at another clinic, ...) the bill stays at one line and no visit is planned.

## Dry run (counts only)

`vetBillsGivenLines`, `vetLinesWritten`, `vetBillsWithLinesKeptAtOneLine`, `vetKeptAtOneLineBecause` by the same reasons as `noVisitBecause`
(only rows that have lines). `linesToWriteInAll` is computed from the final entries, so it still equals the rows read back after `--apply`.

## Shape

`planVisits(..., splitLines)` marks entries (`vetSplit`, `restToAnimal`, `moreVisits`); the loader then rebuilds the entries with
`billEntries(..., { vetSplit })`. `visitSql` now loops over a bill's visits and, for a split bill, updates the lines of that animal.

## Proof

Dev, one transaction ending in a deliberate `raise exception`, 4 made-up bills (single animal with a Lab work line; two animals by code; one animal
with a discount line; one with no animal): 3 bills split into 6 lines, 1 stayed (noAnimalNamed), 2 visits, 8 rows written = `linesToWrite` 8,
6 lines naming a visit; 0 bills left behind. Nothing touched UAT or production.

## t50 (blood tests from lines marked as lab work)

What it can start from: after this, a split vet bill's lines each carry `kind_id` (Lab work where the sheet marks it), `resident_id`, and, once
the visit is linked, `clinic_visit_id`, plus the bill's day. So one blood test per bill, animal and day is a group-by on those three over lines
of the Lab work kind, with the visit already there to attach to. Two caveats: a bill left at one line has no lab line to read (only settled
bills are split), and a multi-animal bill has one visit per animal, so group by the line's own animal, never the bill's.

## Not done / found

Counts of how many of the real 153 will split cannot be read from here (no real load). The dry run with both flags answers it.
