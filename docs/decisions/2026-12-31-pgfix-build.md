# #pgfix: the page review changes, built (2026-12-31)

- **t10 widens the row policy, not the card.** View residents holds `resident.record` at read. Adding
  `resident.adoption_news` at read to the card would also have opened `/website-updates`, which opens on that. So
  `adoption_updates` select (0678) asks either activity, and the `#` tags in the note follow (`resident_note_sources`).
- **t9 widens `delete_resident_photo` only for pictures that came with an update** (`adoption_update_id` set), looked up in
  the caller's shelter. It means Adoption news can also delete one adopter picture, not only a whole update.
- **t13/t8:** `channel` is nullable. The staff form no longer sends it, and a save never overwrites an existing one. The
  adopter sign-in (`app`) and website form (`website`) still set it.
- **Status label** follows what `public_adoption_updates` lists. Shared but with nothing approved to show reads Private.
- **Website panel** shows one button at a time: photos first, then the words (Approve / Keep private).
- **t12 (Bills red).** Kept red: Void, Reject, Undo repayment, photo did not store, form and save errors. Now grey: Voided,
  Rejected because, Undone. Now amber: slip amount differs, slip looks like pay or personal money. Lutan has not seen
  these pages; the red he meant may be something else.
- **Found, not fixed:** on the add form, a login with only Adoption news sees Sent by as "(archived contact)" when the
  adopter is not in the list it may read (`AdoptionUpdateForm.tsx`, `loadSenderOptions`). Unchanged by this work.
