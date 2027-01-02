# Unplaced documents: built (#ntmch t1, second half)

2027-01-02. Design: `docs/design/unplaced-documents.md`. Migration `0694_unplaced_documents.sql`, page `/review/unplaced`,
card `unplaced_documents` ("Unplaced documents", activity `documents.unplaced`).

## What was built, and how it follows the design

- **Two tables**, `unplaced_documents` (the original: `drive_file_id` not null, never deleted) and `unplaced_document_lines`
  (one row per line, `animal_as_written` kept as printed). Slips stay in `bills_inbox`; only charge lists, statements and
  papers of no known kind go here.
- **Known and missing are worked out, never stored**: the view `unplaced_document_lines_status` returns `missing` (animal,
  date, clinic, amount, placed) from the nulls, as 0577 does, so it cannot go stale.
- **One door**: `add_unplaced_document()` (idempotent on `content_sha256` or `email_message_id`), `fill_unplaced_line()`
  (typed wins: a reader fills only empty fields and never one whose origin is `typed`), `place_unplaced_line()`,
  `set_aside_unplaced_document()`. All security **invoker**, so the policies decide; the page's actions call them.
- **Idempotent placing**: `place_unplaced_line()` updates only `where placed_at is null` and raises `already_placed`
  otherwise. Proven in the harness and by a driven second press from a stale tab.
- **The card holds one activity at Edit and includes nothing.** Placing on a visit also asks `medical.visits` (edit); on a bill
  line `bills.all`. Both the function and the button ask it, so the control and the save cannot disagree. This is the
  recommended answer to the design's open question (may the card make bills? **No**); the other choice was not built.
- The card is **given to no role**; Admin sees it through the bypass, as always.

## Choices made here

- **The page lives at `/review/unplaced`**, beside What is waiting, with no menu entry (the route registry draws its home tile).
- **Suggestions are plain and card-scoped**: visits on the line's date, a day either side (a lab date may follow the visit),
  narrowed to the line's animal when it is known; bill lines with the same amount on unvoided bills. Each is read only when the
  login holds the target's card, so nothing is offered that the login could not already read.
- **Resident names** show only to a login holding `resident.record` (read); without it the line shows the name as written.

## Found, not done (for the planner)

- **The review hub tile.** The design wants a count on `/review`. That means redefining `private.waiting_counts_for()`, a large
  definer function several later migrations have rewritten; left for its own change.
- **Opening the file.** `can_see_drive_files()` does not yet list `unplaced_documents`, so the page shows the file name but does
  not open the file. `held_files.inbox` has no value for it either.
- **Linking the document as a file** on the bill or visit it was placed on, and **"Make a bill" / "Create the visit"** from a
  line on the ordinary forms. Not built.
- **Filling a line's missing fields from the page.** `fill_unplaced_line()` exists and is the door; the page has no form for it yet.
- **Loading the private files** onto production needs Lutan's yes (not done, as the brief says).
- **Lutan answered the card question on 2027-01-02** (relayed by the planner): *"No, keep it separate"*. The card does not make bills, as built.
