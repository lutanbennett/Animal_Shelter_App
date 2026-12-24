# #mulng t11: the FAQ and product content editors show one field per listed language (no migration)

Finishes t11 and t9. The brief expected a schema slot (`platform_content.labels`, backfilled from `th`). Step zero showed there is none to add:

- **`platform_content.th` is not read by anything.** Since 0476/0477 (#ptxlq) the Thai is a `translations` row per target language, approved on Management -> Translations, and `public_platform_content.translations` carries the approved rows (`{ en: { th: "…" } }`, keyed source then target language). `loadProductPage` and the console page already read it; the t11 note ("read from the `th` column") was out of date. The queue fans out one row per listed language (0490), so a third language needs no further schema.
- **Done instead:** `ProductEntry.tr` and `FaqItem.qTr/aTr` hold the approved text per listed language (`approvedAll`); `productText` and `faqForReader` choose by the reader's locale, not by "th"; both editors draw one read-only `LabelInputs` field per listed language (new `readOnly` prop). The `th` fields and the `th` column stay, as a later task retires them.
- **The manual way stays:** English is typed in the editors; each language is approved on Translations, untouched.
- Not changed: the Mirror's own Thai slots (it builds slots from the Thai dictionary); a third language still needs that when t10 lands.
- Proof: driven on dev (product admin, aal2): 16 read-only Thai fields on the FAQ page, an FAQ edit saved and read back after reload (then restored), 83 on Content.
