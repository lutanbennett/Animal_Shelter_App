# The residents' playing cards: one print screen and one permission card (#tapcd)

## The grant

Lutan, 2026-12-07: *"a card that allows both QR codes and playing cards … so it could be delegated in a shelter"*. The card
`print_signage` ("QR codes and playing cards", `0501`) holds `facility.signage_print`, `facility.enclosures` read and
`resident.record` read. It is right because:

- Printing and fixing the signs is one job, and it was split across unrelated cards.
- A playing card prints sex, age and temperament, which is the resident record. Adding that read to `enclosures` would have
  widened every holder silently; nothing existing changes.
- The print is its own activity, so the page asks for the job and not for a read that many cards hold. `view_residents` alone
  does not open it. It is not a new way to see data: every word on the sheet is already readable on screen with these reads.
- The QR codes stay on `enclosures` too. Cards grant, never deny.

## Choices

- **Words come from `public_resident_cards`**, the view the chip opens for a visitor, so the sheet cannot print more than a tap
  shows. Only approved translations appear; a missing language is left out, heading and all, and the screen says so.
- **Photos:** only `approval = 'public_ok'`, never medical or video: the `0391` test, applied to all of a resident's photos in
  `offerablePhotos()` because the view only applies it to the profile photo. Not `public_resident_photos`, which also requires
  the animal to be on the website.
- **Year** is printed `~2018 / 2561`: it is derived from an estimated age, so the `~` stays.
- **Browser print, not a generated file.** Chrome shapes Thai correctly and honours millimetre sizes; the price is that the
  person must print at 100%, which the screen says.
- **Only animals currently at the shelter** are listed (not adopted or deceased).
- Row gap 1.5 mm: the template's rows were automatic, and five 54 mm cards leave 7 mm spare.
