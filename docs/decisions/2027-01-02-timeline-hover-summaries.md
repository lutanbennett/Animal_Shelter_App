# Timeline hover and tap summaries (#rtmln t5)

2027-01-02, stream `rtmln-hover`.

## What the summary shows, per kind

| Kind | Line on the day card and in the hover | Open |
|---|---|---|
| Blood test | kind · panel name, then the `results` text saved with the test (cut at 160 characters), then each value outside its printed range with ▲/▼ and the word (`RangeMark`). "All values in range" only when values were saved and none is out; "No summary saved" when there is neither text nor values. | the test on the Blood tests list |
| Every other kind (visit, procedure, scan, vaccination, treatment, diet, hospital stay; origin, intake, move, foster, return, adoption, death, adoption update) | kind · its label (reason, type, medicine, enclosure, note), with the day as the card's title; bars also carry from–to dates | its own record page, or the file for a scan |

No kind lacked a sensible line: every one already had a label and a page.

## How it behaves

- **Computer:** pointer resting on a day, or keyboard focus on it, shows the summary (a `role="tooltip"` linked by
  `aria-describedby`, placed with fixed coordinates so the scrolling line does not clip it). Escape hides it. A click
  or Enter opens the record when the day holds one thing; a day of several opens the day card, since one click cannot
  choose among them.
- **Phone:** no hover, so a tap always opens the day card (settled 2027-01-01), each thing with its summary and Open.
  A tap outside the card (on the dialog's backdrop) closes it, as does Close or Escape.

## Why Open needs no new gate

A point is only drawn when the login may read its kind, under **the same activity its own page asks**
(`MEDICAL_KIND_READS` / `PLACEMENT_KIND_READS`; the query is not even sent otherwise). So an Open is never drawn for a
record the login cannot open, and the summary shows only values from that same read: the blood values are read
alongside the test, under `medical.blood_tests`, exactly as the Blood tests list reads them. Driven with a login holding
only `view_health_schedule`: its blood tests show with summary and Open, and Open lands on the blood test. (The animal
used has only blood tests, so the absence of other kinds for that login rests on the code, not on that run.)

## Colour

Out-of-range values stay red with ▲▼ and words (#redus Q5, 2027-01-02). Red for a kind stays only for hospital stays.
