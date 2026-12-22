# 2026-12-22 - Currency on the screens outside Bills and Expenses (#regst t10 part 1)

Migration: none. Part 2 (`save_bill` untyped tax) is not touched.

## Is the figure the shelter's own money? (deliverable 1)

| Screen | Reading | Evidence | Converted |
|---|---|---|---|
| Maintenance board, job card, form, job view, job bills | Shelter's own money (estimates and what it paid) | typed by staff against the shelter's own jobs; bills use the already-converted bill pattern | yes |
| Cashflow, chart, fixed outgoings | Shelter's own money | forecast of the shelter's outgoings | yes |
| Diet and medicine stock cards, unit cost | Shelter's own money (what it pays per unit/pack) | cost entered by the shelter | yes |
| Clinics hub and visit cost | Shelter's own money | what the shelter paid the clinic | yes |
| Deliveries (price, totals) | Shelter's own money | what the shelter paid on delivery | yes |
| Management dashboard "spent" | Shelter's own money | sum of the shelter's bills | yes |
| Campaigns, appeals, donations, donors, e-donation, tax pack, merch shop | NOT decided | receipts and Thai filings are Thai by decision of 2026-12-21; shop prices are stored as `price_thb`; donations may arrive in a donor's currency | **no: questions for Lutan** |
| Admin immunization types, awaiting-documents, UnitsPanel, clinic-visits section, resident record clinic-visits | Not read | small, unclear | no |

**Questions for Lutan:** (1) Do campaign targets and donations follow the shelter's currency? (2) Should the tax pack screen and e-donation exports stay Thai whatever the setting? (3) The shop's price is stored in baht: does a non-Thai shelter get its own price column?

## Change
Only the call sites: `region.currencyCode` as the last argument, the Bills/Expenses pattern. `shortBaht` on the cashflow chart takes a currency. The `฿` placeholders in the maintenance cost inputs and the "baht" words in dictionary labels are unchanged (not done).

## Proof
`src/lib/currency-screens.test.mjs` (no converted screen calls a formatter without a currency; AUD prints no ฿, default stays ฿). Browser check on a non-Thai shelter NOT run: the last stream was refused editing a shelter's region row; not attempted here. Every shelter is Thai, so nothing changes visibly.
