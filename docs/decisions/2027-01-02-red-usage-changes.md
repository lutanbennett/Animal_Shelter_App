# Red only for errors and removing: the agreed changes (#redus t3)

Date: 2027-01-02. Lutan's answers on t2, question by question from `docs/red-usage-review.md`.

## What changed
- **Amber** (`warning`): overdue and late (Q1), missing mandatory vaccinations (Q2), out of stock, run down, short and
  stale counts (Q3), over capacity (Q4).
- **Grey** (`muted`): the "Record death" hover and the deaths series of the dashboard trend chart (Q7); Archive on memes
  and reels, Close on deposits and appeals (Q8); the Void badge, border and reason on donation receipts (Q9).
- **Unchanged red:** Void, Reject, Deny and Undo repayment buttons (Q8), blood results out of range (Q5), required stars
  (Q6), hospital stays on the timeline (agreed exception).
- **Fixed reds** (`text-red-700` and friends) on real errors moved to `danger`, so they follow the light and dark themes.

## Non-obvious choices
- **StatCard gains an `attention` tone.** Its existing `warning` tone draws the main (primary) colour, not amber, and is
  used for "nearly full", "full" and "visits upcoming". Repointing `warning` at amber would have recoloured those too,
  which nobody asked. So overdue, missing and over-capacity tiles use `attention` (amber), and the maps keyed on
  `StatCardTone` (OccupancyIndicator, EnclosurePicker, ResidentHub) each gained the entry.
- Over capacity now shares amber with nothing else on the occupancy bar (near and full stay main colour), so it still
  stands out; every word ("Over", counts) is kept.
- Archive/Close buttons drop `variant="danger"` to the ActionButton default (`secondary`); the appeal Close button uses a
  grey outline of the same size as the red Delete beside it.

## Not changed (never put to Lutan)
The "Suggested without a question" section of `docs/red-usage-review.md` (playing cards warnings, Who does what, stranded
recurring jobs, "No round" / "No diet" tags in fixed red, the manual's Careful boxes, and the rest) is left exactly as it
was, including its fixed reds. It is for the planner to put to him.
