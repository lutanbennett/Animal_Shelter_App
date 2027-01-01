# Feeding amounts round up for display; servings are per day (#fdrnd, #srvdy)

- `roundUpTotal` (a zone's batch, including "Not in a zone today") rounds up to a whole number, or one
  decimal when the total is under 1. `roundUpSmall` (a dog, an enclosure, the special diets page, its
  day total) rounds up to one decimal. A unit of `g` is always whole. Sums stay exact; only the printed
  figure changes, so a zone total is not the sum of the printed plates.
- A tolerance of 1e-9 keeps a float sum such as 7.000000000000001 at 7.
- The portion factor tag, the recipe screen and Purchasing keep `formatAmount`: they are settings or
  orders, not amounts to measure out.
- The line under the servings boxes is worked from what is typed, before Save, halved for two meals as
  asked, whatever a particular resident's meals a day are.
- The new Thai and Lao phrases are machine drafts. The Thai goes to a Thai speaker with the other new
  phrases.
