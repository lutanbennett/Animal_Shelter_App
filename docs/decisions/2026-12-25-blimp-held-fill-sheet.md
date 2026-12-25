# #blimp t44, first part: the held-back bills filled in from their photos (2026-12-25)

No figure, name or receipt detail is recorded here: the repo is public.

- **What was built:** a check-sheet for Lutan on his Desktop (`held-bills-to-check-FINANCIAL-DATA.xlsx`), 128 rows. 127 come from the "held back" rows of `photo-matches-FINANCIAL-DATA.csv` (each has a photo); the 128th is bill 468, which has no photo and is already explained. Each row has what the photo shows, a proposal for the missing shop, full date or animal, a confidence, and an empty answer column.
- **How it was read:** every photo was shrunk, paired into montages and read by a model (20 by the stream itself, 107 by three reader agents). Nothing was matched against residents: the animal is left as written on the photo, because the receipts carry owner-type or pet names, not resident ids.
- **Confidence counts:** sure 20, likely 96, cannot tell 11, not yet read 0. "Likely" is deliberately broad: a row is "likely" when any one of its fields is likely or cannot-tell while another is sure, so most of the 96 are a firm date with an unprinted shop. "Cannot tell" means nothing could be read for any field.
- **Never guessed:** where a receipt prints no shop or no day, the proposal says "cannot tell" and the cell stays for Lutan.
- **Finding for the planner (not filed by this stream):** the held-bills file lists one bill only; the "why" column of the photo-matches list records how the photo was matched, not why the bill was held, so the sheet's "matched by" column says that.
- **Not done here, by design:** Lutan's check, and the production load with the supplier rule (`--rules`). Task t44 stays open.
- The sheet and its builder script stay outside the repo (Desktop and the main checkout's `.local/`).
