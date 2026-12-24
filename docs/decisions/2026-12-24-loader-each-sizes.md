# 2026-12-24: the bills loader reads an ingredient's "Each" size

**Context.** After `2026-12-24-loader-purchase-size-units.md`, the only sheet product rows still skipped as a unit mismatch were 16 Egg rows: the sheet counts "ea", the Egg ingredient is counted in portions. UAT's Egg already carries a purchase size "Each = 1 portion".

**Decision.** `purchaseSizeConversions()` also reads sizes whose label is a counting word the loader already knows (each, ea, pc, piece, can, tablet, with their plurals) and records how many of the ingredient's own units one of them is. `readSheetDelivery` uses it when the sheet's count word differs from the ingredient's: 30 each of an ingredient with "Each = 1" is 30 portions. Sizes for the same word that disagree by more than 1% give none. An ingredient with no such size is still refused as a unit mismatch. Labels such as "Dozen Eggs" are not counting words the loader knows and are ignored.
