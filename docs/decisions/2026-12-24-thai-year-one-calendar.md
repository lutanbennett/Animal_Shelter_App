# Thai pages: one calendar per page (#thpol t1)

2026-12-24. Stream `regst-thai-polish`. Follows `2026-12-24-regional-browser-proof.md`.

**Choice: the Buddhist era, everywhere in Thai.** `formatDate`/`formatMonth` (`src/lib/format.ts`) have shown year + 543 in Thai since 2026-09-20 (decided then, see the comment there), and every Thai date on the app and the bill list uses them. The odd one out was the Expenses year heading, which printed the bare Gregorian year ("ปี 2026"). It now goes through `formatYear(year, locale)`, so Thai reads "ปี 2569". Only display changes: the `?year=` link, the report range and stored dates stay Gregorian. It follows the language, not the shelter's country, as the rest of the app does.

**GST label.** `{taxTh}` was spliced straight against the next Thai word ("GSTในใบแจ้งหนี้"). For a tax other than VAT (a Latin name) it now ends with a space; Thai's own VAT word is unchanged.

**Type names "Food" / "Other": NOT done here, needs a migration.** They are `bill_kinds.label` (0305 seed), a free-text column with no `_th` pair and not registered in `translatable_labels`, so there is no normal path for a Thai name. Doing it needs a `label_th` column plus its registration (the Translations page, owned by `encdt-description`). A dictionary lookup on `bill_kinds.key` would be a second route that overrides what a shelter typed, so it was not added. For the planner to file.
