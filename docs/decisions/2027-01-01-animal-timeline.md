# Animal timeline and hospital stays (#rtmln t1, t2)

Status 2027-01-01: drawings made, all four drawing questions (t1) settled with Lutan; how a stay is recorded (t2) settled; the six past stays with both dates checked by him. Nothing built, no migration, no data changed.

## Drawings

`.local/timeline-drawings/` in the main checkout (gitignored: real animal names). `node draw.mjs` there rebuilds
`index.html` and the screenshots at 375 and 1440 wide.

Data: dev holds only test fixtures, and no allow-listed script reads production records, so the two Medical animals
(one with many events, one with few) are read from clinic bills held locally. Blood values, vaccines and the diet bar are
labelled examples. The Placement drawing is an invented animal: placement history is only on production.

## The four questions in t1 (all settled)

1. **Where it sits: SETTLED.** Its own page, opened from a tile on the animal's page. Lutan, 2027-01-01: *"Yes its own page"*. And: *"It should be available from the resident hub"* (the tile is a hub tile).
2. **Phone: SETTLED.** a list down the screen, newest first, hospital stays as red blocks; a computer gets a left-to-right line. Lutan, 2027-01-01: *"Yes, the list"*.
3. **Zoom: SETTLED.** three buttons, Years / Months / Weeks. On a phone, Years is one row per month. Lutan, 2027-01-01: *"Yes, three buttons"*.
4. **What a point shows: SETTLED.** a card with every thing on that day, a short line each and an Open button. Lutan, 2027-01-01: *"Yes, the card"*.

## Colour

Red for hospital stays is Lutan's choice for this view. It is an **agreed exception** to `#redus`, which keeps red for
errors and removing everywhere else. Every bar also says "Hospital" and its dates.

## t2: how a stay is recorded (SETTLED: A)

- **A (chosen; Lutan, 2027-01-01, asked "the same way as today's Send to hospital and Return?": *"Yes"*):** a past stay is recorded as the app's own Send to hospital / Return from hospital move, with its real
  dates, written into the placement history by a one-off script. One record, already counted by the Explorer. The cost: the
  enclosure period around it is split, and an unknown end date has to be asked for.
- **B:** a separate list of stays. History untouched, but needs a new table and can disagree with the moves.
- **C:** admitted and discharged dates on the vet visit. No home for a stay with no visit.

Past stays found (bills held locally, and live appointment notes read read-only with Lutan's *"Yes, read them"*, 2027-01-01): 6 with both dates, 7 with a date missing or inferred, 3 bill names with no animal in the app, 1 already recorded. The list, with evidence, is `.local/timeline-drawings/past-stays-PERSONAL-DATA.md`. He checked the six with both dates: *"Yes, all six"*. The seven with a missing date are still to be answered, and no stay has been added to the app.
