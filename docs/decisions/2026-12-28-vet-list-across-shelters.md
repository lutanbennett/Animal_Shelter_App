# The vet's list across shelters (`#vtmod` t5)

Extends `/vet` (t4, `0652`); no migration was needed.

- **One shelter at a time, with the login's own session.** `loadAllPatients()` walks `my_shelters()` and, for each live
  shelter, calls `vet_patients()` with that shelter's `x-shelter-id`. The header only chooses which rows exist; the card and the
  doctor link are asked in the database at each shelter. Nothing new grants anything.
- **The screen stays at `/vet` on whichever shelter's address the vet signed in to**, not a neutral address of its own as
  section 6 of the design suggested: a signed-in session and the page guard already exist there, and t5 asks only for one
  sign-in and one list. The guard asks `vet.patients` at the current shelter, so a vet whose card is removed there opens the
  list from another of their shelters. A neutral address can be added later.
- **Files carry their shelter** (`/api/vet/file/<shelter>/<file>`): the same database check as the photo and video routes, asked
  as that shelter, then read from that shelter's own Drive.
- **Clinics are never matched.** The filter lists each shelter's own clinic record, labelled with the shelter.
- Fixed on the way: the t4 list asked for a 200 px photo, a width the photo route refuses, so no thumbnail ever showed.
- **The two-language baseline was re-recorded** for `/vet`'s second `residents.thai_name` line (search finds an animal by its Thai
  name). It is a second name, not a translation.
