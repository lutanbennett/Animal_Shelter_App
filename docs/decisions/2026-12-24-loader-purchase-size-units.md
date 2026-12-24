# 2026-12-24: the bills loader reads an ingredient's purchase sizes

**Context.** The third bills rehearsal on UAT (counts only; the repo is public) skipped 205 Food rows as a unit mismatch: the sheet gives kilos, while UAT counts Dry Kibble and Rice in cups. Lutan's point: the ingredient already carries purchase sizes ("20KG" holding 200 cups, "10KG" holding 100), and those say how much a kilo is.

**Decision.** `purchaseSizeConversions()` (scripts/lib/bills-deliveries.mjs) reads an ingredient's bought-in sizes from `item_unit_conversions`. A size whose label is a weight or volume ("20KG", "10 kg", "Kg") gives grams or ml per counting unit (20 x 1000 / 200 = 100 g per cup). All three readers (the sheet's product columns, the "<name> <size> x<count> @<price>" shape, and the several-lots shape) use it when the ingredient's own unit is not the sheet's unit family. Nothing changes for an ingredient already counted in grams or ml.

**Refusals kept.** Sizes that disagree by more than 1% give no conversion for that family; a size labelled with no weight ("Dozen", "Each") gives none; an ingredient with no weight-labelled size is still a unit mismatch. A conversion the shelter has not made consistent is not one to guess from, and a wrong delivery moves stock that is later counted.

**Found, not fixed.** On UAT, Vegetables is counted in grams but its "KG" size says 1 KG = 20 g (should be 1,000). Unused by the loader (the units already match) but wrong for anything else that reads it.
