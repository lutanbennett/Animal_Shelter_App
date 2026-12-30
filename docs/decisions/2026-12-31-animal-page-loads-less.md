# The animal page reads counts and latest entries; viewer pictures load on open (#pgown t4)

Each card on `/residents/[id]` now reads only what it shows: a count (immunisations, visits, procedures, blood tests,
fundraising, adoption updates, memes, reels), the latest entry or two, or, for prescriptions and diet, the current
rows (the card names them all). Clinic visits reads the scheduled ones plus a count. Memes and reels read six and the
total. The header photo's other pictures are read by `viewer-photos.ts` the first time the viewer opens, behind the
same `requireFullResident` guard and the same RLS. No card gate changed.

## Measured on dev (admin, headless Chrome, `next dev`, 2026-12-31)

Two animals. The cards read the same text before and after.

| Animal | Card reads before | after | All first-load requests before / after |
|---|---|---|---|
| Dev Portal Pup (23 blood tests, 10 procedures) | 13 requests, 4613 chars | 13 requests, 426 chars | 78 / 78 |
| Test 1 | 16 requests, 4058 chars | 16 requests, 3092 chars | 105 / 105 |

The request count does not move: the picture list left the first load and the visit count was added. What falls is
the rows sent, which grows with an animal's history. Page times were not measured (PC busy). No release note: nobody
would notice the difference today. #pgown's rule drops a task with no real difference; on dev's small histories
that is not established either way, so it is kept.
