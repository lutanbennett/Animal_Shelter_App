# Bill entry: typed VAT, and a lookalike warning that asks (#bedit)

**VAT.** `amount` stays the gross. The entry forms (the Bills inbox card when filed as a general or utility bill, and the no-photo utility form) gained a VAT box; net is computed on screen (`src/lib/bills/vat.ts`) and never stored. No flag, no rate, no supplier default, as he ruled 2026-12-11. 7/107 appears only as a hint under an empty box and never fills or checks the figure (74 of 82 stated rows agree, the rest are part-exempt baskets). The one refusal is VAT larger than the whole bill. The card in the inbox has no VAT column (no migration this stream), so the figure lives in the open card and is written when the card is filed; Save on a half-done card does not keep it.

**Warning.** `findLookalikeBills` (`src/app/bills/actions.ts`) is asked before filing: same supplier (or, with none named, same kind with none named), same amount, same day, voided bills ignored. A bill with a month, year or no date widens to the period plus or minus three days (today for no date) and any undated bill. It returns up to five and the form shows them with "Yes, it is a second bill" and "No, go back" and a link to the list, where the existing Void with "it repeats this bill" (#2295) is the one way to fix a repeat. It never refuses.

**Where: the card, not the save (recommendation).** The person is on the card, and only a screen can ask a question; the save cannot ask. The save stays unconditional so a second, real bill is never blocked, and a retry or a replayed write cannot be refused by a check the person never saw. Not a database rule: 117 date-and-supplier groups in his file repeat legitimately.

**Gating.** The VAT box and the warning draw only where the filing button draws (`kind.offered && canFileAlone`), whose actions ask `bills.general` / `bills.utilities`; `findLookalikeBills` asks the same activity and returns nothing without it.

Found, not fixed: the inbox card's `saveCard` and `UtilityForm`-free paths are unchanged; the general bills list page is another stream's.
