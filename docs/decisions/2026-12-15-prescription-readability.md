# How much of a prescription is really readable: the reports we hold (#rxcap t1)

Measured 2026-12-16 on the Pi Drive mirror (`/mnt/lanna-mirror/lanna/Residents/*/Photos/Medical`), read by eye from a rendered copy.
**Figures and field names only.** No report text, no animal images, nothing from the reports is copied into the repo. The working copies stay in the session scratchpad.
Design nothing: this feeds `#rxcap` t2.

## Finding 1: the corpus is two readable reports, not four

`#rxcap` t1 counted four doctor reports. **Two are not reports.** On the mirror, both of Angsumalin's files are placeholders:

| File | Size | What it is |
|---|---|---|
| `2026-09-30 Doctor report - Angsumalin.png` | 70 bytes | a valid 1x1 PNG, no content |
| `2026-10-24 Doctor report - Angsumalin.pdf` | 80 bytes | a PDF with a catalogue and no pages |

(The mirror's `status.json` reports every file `same`, none failed, so these are what Drive holds, not a copy fault. They look like upload-path test files.)
So **the photographed report the item called "the interesting one" does not exist in the corpus.** What a photograph does to reading is **unmeasured** and stays so.

## Finding 2: per report

Both real reports are the same generated "Referal Form" from the Novel CMU referral clinic: **typed text, not photographed**, Thai/English mixed, with an `Rx` block that is plain selectable-style text.

| Report | Rx present and legible | Drug | Dose | Frequency | Duration |
|---|---|---|---|---|---|
| Tia 2026-10-15 | yes, 4 lines | 4 of 4 named (one by initials `PB`, one lower-case brand, one owner-supplied) | 4 of 4 (3 in mg/kg, 1 in mg and tablets) | 4 of 4 (`bid`, `sid`, clock times) | **1 of 4** |
| Chao Guay 2 2026-10-15 | yes, 2 lines (printed twice, in the history and in the treatment plan) | 2 of 2 | 2 of 2, in mg/kg **and** as tablets | 2 of 2 (`bid`/`sid`, `ac`/`pc`, am/pm) | 2 of 2 (7 days) |
| Angsumalin 2026-09-30 | not a report (1x1 PNG) | n/a | n/a | n/a | n/a |
| Angsumalin 2026-10-24 | not a report (empty PDF) | n/a | n/a | n/a | n/a |

Over the 6 prescription lines in the two real reports: drug 6/6 present, dose 6/6, frequency 6/6, **duration 3/6**. The three without one are Tia's *Cont PB*, *Samarin* and *Adjust pexion*, which are ongoing courses the doctor does not give an end for.

## Finding 3: what could become a prescription with no human correction

Of the 6 lines, **at most 3 are complete on all four fields as written** (Tia's *ursolin* and both Chao Guay lines). That is **3 of 6 (half) with nothing to fix**, and on 2 of 2 real reports at least one line needs a person.
Judged by **what the item actually needs** (resident, medication, start, end, frequency), none is missing for a continuing course: the three without an end date are exactly the ongoing ones Lutan said he does care about (his epilepsy example), so "no end date" should read as *ongoing*, not as a gap. Counted that way the fields are present on **6 of 6**, **but only if the reading is trusted to turn an absent duration into "ongoing"**, which is a decision, not a reading.

What a person would still have to fix or supply, all of it reading-independent:

1. **Drug identity by shorthand.** `PB` is phenobarbitone and `pexion` is the lower-case brand; the full names are on the medication list on page 2 (`Phenobarbitone 30 mg. Tablet`, `Pexion 400mg`) and the invoice. A lookup from the Rx line to those lists resolves it, but it is a join, not a read.
2. **mg/kg to tablets.** Tia's doses are mg/kg only, so tablets need the animal's weight. Chao Guay's report already states the tablets (`1 tb`), so there the doctor did the sum.
3. **Owner-supplied.** Tia's *Samarin* is marked `(owner)`: a prescription with no stock arrival.
4. **Times of day as clock times** (`8.00 and 20.00`) versus `bid po ac am pm`: two shorthands for the same thing to normalise.
5. **The same Rx printed twice** in Chao Guay's report (history section and treatment plan). Creation must be idempotent, which `#obvst.t2` already requires.
6. **Adjust and Cont are changes to an existing course**, not new ones (*Adjust pexion from 10 to 15*, *Cont PB*). Reading them as new prescriptions would duplicate; they need matching to a running one.

## What the photographed report would have shown

**Nothing: it is not there.** Do not design the photo path from this. The two real reports are generated text and would be the *easy* case; the phone photograph Lutan expects as the normal case is unmeasured, and the item's claim that one exists on the Drive is wrong as of 2026-12-16.

## What this changes in t2 (the shape)

- Two reports is a sample size of two, one clinic, one template. Everything above says *this template reads cleanly*, not that prescriptions read reliably in general.
- The shelter files about two such reports in two months, so `#updct`'s one-door upload matters more than any model, as the item guessed.
- Recommendation (2) in t2 (nothing created silently, the proposal shows its source sentence) is **supported**: every line that needed a person needed one for meaning (shorthand, ongoing versus new, weight), not for legibility.
- A **photographed** report needs its own measurement before any design relies on it. Filed as t3 on `#rxcap`: get a real photographed report and measure it. A local-model reading of these two is **not** proposed: the typed text is already read correctly by eye, so a model run adds nothing until a photograph exists. If wanted, it is a quiet-slot step (CLAUDE.md, a local model and a build cannot share this PC).

## Method, so the figures can be checked

Fetched the four files over `ssh lanna-pi-mesh` into the session scratchpad; inspected the two Angsumalin files directly (70 and 80 bytes); rendered Tia and Chao Guay in Chrome and read the Rx blocks and the medication list; counted per line. No local model was loaded. One reader, one pass: a miscount of a line is possible, the table is small enough to re-check against the two PDFs.
