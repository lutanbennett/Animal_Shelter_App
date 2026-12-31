# What the system refuses for a deceased animal (#dclck t1)

Written 2026-12-31 for Lutan to go through (t2). **Nothing was changed.** "Deceased" means the animal's current place is *Deceased*.

## t2's first question: can photos be added or approved for a deceased animal?

**No, not today, although the screens say yes.** (Videos too: they are stored the same way.)

- Adding, approving, moving to another folder and removing a photo are all refused by the database. Confirmed on dev on 2026-12-31 with a test that was rolled back.
- The one thing that still works: choosing an **already approved** photo as the profile picture.
- This was opened on 21 September (`0052`: photos stay open after death). The change of 19 December (`0577`, made so late lab reports could be attached) rewrote the file lock and **left that opening out**. Its own note says the lock had never been changed since the start, which was wrong. So this looks like an accident, not a ruling.
- `0577` is on production (release `0.59.0`), so the shelter has this today. The story item records that approving was refused when tried on production, and that Chico's 17 Foster photos could only be added by lifting the lock for one save. They are still in the approval queue.
- The Photos page still shows the upload box and the Remove and Move buttons, and the closed-record wording still says photos can be updated. From reading the code (not tried on screen): an upload sends the file to Drive first and is then refused, which would leave a stray file in Drive.
- A photo that was waiting for approval when the animal died can never be approved, moved to another animal or removed. Approving several at once fails for **all** of them if one is such a photo.

**Recommendation: loosen (put it back).** It is item 1 below.

## The refusals

Answer by number: keep or loosen.

| # | What is refused | What it protects | Recommendation |
|---|---|---|---|
| 1 | **Photos**: add, approve, move folder, remove (see above). Also the Medical-photo screen. | Nothing intended. | **Loosen.** Photos of an animal arrive after it dies, and a wrong one must be removable. |
| 2 | **The website approval of the story text.** Editing the story of a deceased animal is allowed, but it clears "approved for website", and approving it again is refused. (Tested on dev.) The public profile pages leave deceased animals out, so nothing visible is lost today. | Nothing intended. | **Loosen.** A stuck item nobody can clear is only noise. |
| 3 | **A file on anything except a blood test or a bill**: a procedure's file, or a doctor's report on a visit from before the death. The database refuses procedure files; the screens also refuse visit reports, which the database would accept. | The record as it stood at death. | **Loosen for adding only.** You allowed the visit and procedure themselves to be recorded late, and their paper should follow them. Keep removing refused. |
| 4 | **A visit or procedure from on or before the day of death, typed by hand.** The database allows it (your rulings of 22 and 24 December), but the Add visit and Add procedure screens do not: the buttons are hidden, the animal is not in the list, or the page says the record is closed. | Nothing: the date rule already protects. | **Loosen the screens** to match the database. |
| 5 | A visit or procedure dated **after** the death. | Stops events that cannot have happened, usually the wrong animal. | **Keep.** |
| 6 | **Changing a visit** beyond its cost and notes (date, clinic, doctor, reason). Bill photos can still be added. | Medical history. | **Keep.** A wrong entry is fixed by undoing the death, then recording it again. |
| 7 | **Changing or deleting an existing entry**: weight, prescription, diet, immunisation, procedure, blood test, housing history. A note can still be added (not to diets). | Medical history. | **Keep.** |
| 8 | **New weight, prescription, diet or immunisation**, even one dated before the death. | The record as it stood at death. | **Keep**, unless old paperwork for these turns up; then give them the same date rule as visits. |
| 9 | **Archiving** (hiding) a mistaken medical entry. The button is not shown. | Medical history. | **Keep.** Undoing the death covers it. |
| 10 | **A late blood test** is allowed, but: an existing test's row offers no "attach file" button, and the email inbox does not list the animal when filing a report. The database allows the file. | Nothing. | **Loosen the two screens.** You ruled on 19 December that late reports may always be attached. |
| 11 | **Removing a file** from a blood test or procedure, or deleting a blood test or its values. | Lab evidence. | **Keep**, though a report attached to the wrong animal then needs the death undone. |
| 12 | **Editing details**: name, species, sex, age, intake date, origin, size, colour, desexed, gets-on-with, hook line, ideal home. Only story, temperament, past story, behaviour notes and profile picture stay open. The intake-date correction still works. | Who the animal was. | **Loosen for name, other names and Thai name** (spelling mistakes matter in a memorial). Keep the rest. |
| 13 | **Microchip number**: cannot be added or changed. | Identity. | **Loosen.** A number often turns up on paperwork later, and it helps tell two animals apart. Low priority. |
| 14 | **Delete the whole resident.** | Everything. | **Keep.** |
| 15 | **Moving, hospital, foster, adopt, return, recording the death again.** | The animal cannot move. | **Keep.** |
| 16 | **Booking a visit**, and leaving the animal off lists for feeding, special diets, medication, weighing, immunisations, campaigns, stock usage, calendar matching and visit confirmation. Its QR arrival shows the plain page. | Keeps staff from acting on an animal that is gone. | **Keep.** |

**Still open after death** (for completeness): notes on existing entries, correcting a blood test's result text, late blood tests with files, visit cost and bill photos, the four story fields, and profile picture.

**The way out of any refusal** is *Undo death* (its own card). It restores where the animal was, cancelled appointments and ended prescriptions.

## Evidence

- Function bodies read live on dev on 2026-12-31: `enforce_deceased_lock()` (last defined in `0619`), `enforce_deceased_lock_attachment()` (`0577`), `blood_test_values_guard()`, `set_resident_microchip()`, `text_approval_stamp()`.
- Tables with the lock: residents, placement_history, weight, prescriptions, resident_diets, immunization_records, procedures, blood_tests, clinic_visits, attachments (resident, blood test and procedure files only). `blood_test_values` refuses deletion only.
- Earlier rulings: `docs/decisions/2026-11-06-deceased-record-widen-app.md`, `2026-12-22-visit-before-death.md`, `2026-12-24-procedure-on-or-before-death.md`.
- Screens were read in code, not clicked through. Not checked: whether bulk tidy-ups (merging suppliers and the like) trip the lock, and whether the bill screen can create a before-death visit.
