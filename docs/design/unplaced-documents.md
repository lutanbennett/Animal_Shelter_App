# A place to wait for documents nobody could place (#ntmch t1)

Design only, 2027-01-02. Nothing here is built. The survey it rests on is `waiting-list.md`.

## What goes where

| Document | Place |
|---|---|
| A bank slip with no bill | `bills_inbox`, marked as a slip (exists). Not the new table: a second home for slips would bring duplicates and step round the "a slip never becomes a bill" rule (0574) |
| A photographed receipt or an emailed bill | `bills_inbox` (exists) |
| A single medical paper for one animal | `medical_inbox` (exists) |
| A charge list, a statement, anything covering several visits or animals, or of no known kind | **the new table** |

So the private files move two ways: slips into the bills inbox, only the ones marked Shelter on the vetting sheet (`#slgap` t8; personal payments and salary slips stay out), and charge lists into the new table. Loading either onto production is its own step and needs Lutan's yes.

## Two tables

A charge list is placed line by line, so the file and what it says are separate.

### `unplaced_documents`: the original

| Column | Meaning |
|---|---|
| `id`, `shelter_id` | as every table, with the restrictive shelter policies |
| `received_at`, `added_by`, `source` (`app`, `email`, `loaded`) | where it came from |
| `drive_file_id` (not null), `file_name`, `mime_type`, `size_bytes` | **the original, kept**. Never replaced or deleted, including after placing |
| `content_sha256` | unique per shelter: the same file twice is one row |
| `email_message_id` | unique per shelter when present |
| `doc_type` | `charge_list`, `statement`, `other`, or null for not said |
| `clinic_id`, `supplier_id`, `document_date` | known facts about the whole paper, each nullable |
| `total_amount` | nullable |
| `note` | what a person knows that the paper does not say |
| `field_origin` jsonb | for each filled column, `typed`, `extracted` or `loaded` (as `medical_inbox`) |
| `extracted_by`, `extracted_at` | which reader, when |
| `set_aside_at`, `set_aside_by`, `set_aside_note` | "this is not ours to place", with the reason |

### `unplaced_document_lines`: what it says

| Column | Meaning |
|---|---|
| `id`, `shelter_id`, `document_id`, `position` | unique `(document_id, position)` |
| `animal_as_written` | the name exactly as printed; never corrected |
| `resident_id` | who a person (or a confirmed suggestion) says it is |
| `clinic_animal_number`, `line_date`, `description`, `amount` | each nullable |
| `field_origin` | as above |
| `placed_to_type` (`bill_line`, `clinic_visit`), `placed_to_id`, `placed_at`, `placed_by` | null while waiting |

**Known and missing** are not stored twice. Known is every filled column. Missing is worked out by the view: which of animal, date, clinic and amount are still null, and whether a visit and a bill are linked. So it cannot go stale (the same reasoning as 0577). A document is done when every line is placed, or it is set aside.

## Rules for writing it

- **Typed wins.** A reader fills only empty fields, and never one whose origin is `typed`.
- **Idempotent.** One create function, `add_unplaced_document(...)`, returns the existing row for a hash or message id it has seen. Reading it again adds no lines to a document that already has them.
- **One door.** A person's form, a loader script and a later model all fill the same fields through the same functions. There is no separate write path for the model.
- **Duplicates across places.** Before creating, look for the same hash or message id in `medical_inbox`, and warn rather than refuse.
- **Drive.** The column is named `drive_file_id` so `check-drive-ids.mjs` covers it, and `can_see_drive_file()` must learn the table or the file will not open. `held_files.inbox` would need a value for it, for the disconnected case.

## Who opens it

- A new activity `documents.unplaced` and a new card, **Unplaced documents**. It reads and edits the two tables and sets documents aside. No role holds it until a card is assigned; Admin sits outside the card system as usual.
- The list shows amounts, so holding the card shows the money printed on these papers. Say so on the card.
- **Making or changing a record is not in the card.** A button is drawn only if the login's cards allow that save: a bill or bill line needs `bills.all`, a visit needs `medical.visits`, choosing an animal needs `resident.record`.
- The view offers suggestions of visits or bills only for records the login's cards already read.

## How a person places a line

1. Open the review hub; a tile counts the documents waiting and opens the list (no separate menu item).
2. The document opens beside its lines. Each line shows what is known and what is missing.
3. Fill what is missing on the line. Name spellings differ between clinics, so likely animals are offered and none is picked silently.
4. Then one of:
   - **Join to a visit already recorded**, offered by animal and date (a lab date may be a day after the visit).
   - **Join to a bill already recorded**, which names the visit on its line. This is how a charge list and its payment meet without a second bill.
   - **Make a bill**, on the ordinary bill form filled in. A charge list is not proof of payment, so the form says no payment is recorded.
   - **Create the visit** on the ordinary visit form.
   - **Set aside**, with a reason.
5. Saving stamps the line in the same transaction. A second press finds it stamped and is refused. The document is then linked to the bill or visit as a file, without being uploaded again.

A deceased animal's record is read-only, so a line that would change one says so instead of offering the button.

## For the later tasks

`#ntmch` t2 and t3 read the kinds in `waiting-list.md` as one list. Suggestions should use the one table shared with `#aisug`.

## One choice left for Lutan, when it is built

**ANSWERED 2027-01-02, Lutan (relayed by the planner): *"No, keep it separate"*.** The card does not make bills; placing on a bill needs the Bills card as well. Nothing left to decide.

Should the new card also let its holder make bills? **Recommended: no.** Placing on a bill then needs the Bills card as well, and the money screens do not open by a side door. The other choice is for the card to grant `bills.all` itself, which shows that holder every bill.
