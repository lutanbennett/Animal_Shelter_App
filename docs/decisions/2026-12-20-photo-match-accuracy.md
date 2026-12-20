# Photo matching: the photo source cannot answer the question yet (#z04wr t6)

**Measured 2026-12-20/21, read-only, counts only. No model was downloaded and no photo was fetched.** No resident name, id
or photo is in this file.

## What I did
Counted the resident photos the database holds, per resident, with the repo's own read-only loader
(`scripts/lib/env.mjs`, the Supabase Management API, one SELECT). A photo is an `attachments` row with
`owner_type = 'resident'`, a picture (not a video or PDF). The UAT copy and production were read; they hold the same
photos.

| | UAT | Production |
|---|---|---|
| residents | 308 | 312 |
| pictures, Medical folder left out | 84 | 84 |
| residents with any | 34 | 34 |
| residents with 2 or more / 3 or more / 5 or more | 5 / 2 / 1 | 5 / 2 / 1 |
| most pictures for one resident | 46 | 46 |
| pictures, Medical folder included (wounds, scans, not faces) | not read | 128 |
| residents with 2 or more, Medical included | not read | 15 |

Dev holds disposable data and was not counted.

## Why that stops the measurement
The test holds one photo per resident back and matches it against the rest, so a resident can only be tested if they have
at least two photos, and a near-duplicate from the same moment must not sit on both sides. That leaves **5 residents**
(15 if Medical pictures are counted, which show wounds, not the animal), and one of them holds 46 of the 84 photos. A
top-1 or top-5 figure from 5 test photos against 34 candidates is not a rate: a single photo moves it by 20 points, and
random top-5 is already 15 percent. Whatever the figure came out as, it could not say the animals are too alike, or that a
shortlist is worth building. So I did not download an embedding model or ask Lutan to approve one: the download would
have bought nothing.

## A second count, from the Drive mirror (planner, 2026-12-20, read-only)
Resident folders on the Pi's mirror of the Drive, with medical, blood test and procedure pictures left out: 197 image files, but only 105 distinct by content (many are stored twice). 42 residents have any; 11 have two or more distinct pictures, 4 have three or more. It includes adoption-update pictures and can be a day old. So the Drive holds no larger set that the database misses.

## The one thing needed
**More than one photo per animal.** Roughly 40 to 50 residents with 3 or more photos taken on different days. The app can already hold several photos per resident (the resident photo gallery and Add photos); few have been added yet. Options, for Lutan
to pick from (suggest, not assign): (a) wait until photos have been added in ordinary use and re-count with the same
query; (b) a person uploads a few extra photos for about 40 animals; (c) measure on a public set of animals as a
stand-in, which says how good the model is but not how alike this shelter's animals are. I recommend (a) or (b), and
`#z04wr t6` stays open until the count reaches that.

The count script is not kept in the repo (it is a one-off SELECT; the query is described above). The runbook line about
the hardware is unchanged: no photo run was made, so nothing here bears on whether a bigger machine is needed.
