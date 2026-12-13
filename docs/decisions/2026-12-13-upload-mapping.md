# Can the bills upload make vet visits and deliveries? (#blimp t32, #bdsln t8)

2026-12-13. Investigation only; no code changed. The reusable rules are in `docs/extraction-knowledge.md`; supplier spellings,
property addresses and the product-name table (67 patterns) are in the private `lessons.md`.

## Recommendation

| Target | Create it in the upload? | Why |
|---|---|---|
| **Vet visit** | **Yes, narrowly**: one animal per receipt, the name matching exactly one resident, not a deposit. Everything else loads as a bill with no animal. | About 110 of 196 non-deposit clinic rows, nearly all 2026. A visit on the wrong animal is a false medical record; a missing one is only a gap. |
| **Food delivery** | **No.** Load the money; leave deliveries out. | Only 52 of 260 rows give every line a date, count, price, known product and a matching total; no ingredient list or pack weight has been checked against production (rice sacks have no weight written). |
| **Medicine delivery** | **No.** | 12 of 136 non-clinic rows meet the same bar, and stock is counted in doses the receipt does not state. |

**Why no historic deliveries even where a row parses.** Stock use is worked out as previous count + received - new count, so a
receipt dated in a past period changes the `used` figure already shown for it. Loading a part of the deliveries (52 of 260)
does not make those figures right; it changes them by an arbitrary amount. If deliveries are wanted for buying history rather
than stock, that needs a way to record them outside the count, which does not exist. Start deliveries from new receipts.

**Take-home medicine (Lutan's ruling: the upload does not handle it).** A prescription taken home is consumed at the shelter and
counted as doses used, but never as received, so historic drug stock is understated and `used` looks worse than it was.
90 clinic rows mention medicine or a vet product (78 outpatient, 12 inpatient); the other 106 name none. 90 is a ceiling on
what the wording shows, not a count of take-home drugs: injections given at the clinic are in it. The list is in the main
checkout's `.local/bills-journey-PERSONAL-DATA/take-home-candidates-PRIVATE-FINANCIAL-DATA.csv` for the by-hand production pass (`#bdsln` t9).

## Names, by year

Names were matched against **production's** residents (departed and deceased included) with `load-residents.mjs` as a dry
run, which writes nothing. The names were pulled from the text by pattern and the list checked by eye.

| Clinic rows | 2024 | 2025 | 2026 | no year | all |
|---|---|---|---|---|---|
| One animal, one matching resident | 3 | 1 | 96 | 0 | 100 |
| Several animals, each one match (split needed) | 0 | 0 | 10 | 0 | 10 |
| A name fits two or more residents | 1 | 0 | 24 | 0 | 25 |
| A name matches nobody | 2 | 2 | 19 | 0 | 23 |
| No animal named | 12 | 15 | 8 | 3 | 38 |
| Deposit (never a visit) | 0 | 1 | 9 | 0 | 10 |
| **All** | 18 | 19 | 166 | 3 | 206 |

- Distinct names: 52. One resident 27, two or more 8, none 17. Mentions: 133, 29, 28 of 190.
- **A match is a candidate, not proof.** It includes close spelling and the same Thai name. 9 of the matched residents are in
  Deceased; a bill dated after the death would be the wrong animal, so the load must check the date.
- "Matches nobody" includes nicknames and owner-given names a person could resolve. A short by-hand list would recover some.
- 2024-2025 are mostly unnamed lines, not departed animals: 27 of 37 rows name nobody.

## Which rows are clinic rows

Of 342 rows under Meds & medical supplies: 182 by the supplier's kind, 24 by wording alone (their supplier is unreadable or a
place), 121 at a pharmacy or supply shop, 15 untyped. **This replaces the earlier 37 clinic / 51 pharmacy / 254 neither**, which
the filled supplier map does not reproduce. The 15 untyped get no receipt and no visit.

## Quantity and price grammar

| | every line has count and price | some do | none | rows |
|---|---|---|---|---|
| Food | 152 | 38 | 70 | 260 |
| Medicine, not at a clinic | 70 | 14 | 52 | 136 |

| By year (2024 / 2025 / 2026 / none) | Food | Medicine, not clinic |
|---|---|---|
| Every line has count and price | 22 / 73 / 52 / 5 | 5 / 10 / 45 / 10 |
| Every line a known product | 16 / 59 / 33 / 9 | 4 / 7 / 41 / 8 |
| Dated, all lines complete and known, total ties | 7 / 32 / 13 / 0 | 1 / 2 / 9 / 0 |
| Dated, at least one complete known line | 18 / 73 / 51 / 0 | 7 / 9 / 39 / 0 |

"Known product" means the line matches a pattern in the private table. It is not a match to a production ingredient or
medication. The split into lines is by punctuation and will be wrong on some rows: read these as close, not exact.

## What the visit load still needs (step 8)

- Each supplier paired to a clinic (`#orgcl`); a visit created here names a clinic.
- A check for a visit already in the app for that animal and day, so one is not made twice. Not measured.
- 11:00 as the time, status completed (Lutan, 2026-12-13); the cost comes from the bill line naming the visit
  (`2026-12-13-bill-vet.md`), never a typed figure.
- A split of multi-receipt rows by each receipt's own amount.

## Found, not fixed

`scripts/bills-import-convert.mjs` `PROPERTIES` holds the shelter's property addresses in this public repository. For the
planner: whether to move them to the `--places` file. Git history would keep them either way.
