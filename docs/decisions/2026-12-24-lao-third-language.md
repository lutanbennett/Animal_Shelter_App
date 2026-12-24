# 2026-12-24: Lao is the third language, with a partial machine-draft dictionary (#mulng t10)

Lutan chose Lao on 2026-12-24. **What went in:** `lo` in `locales`; `src/lib/i18n/dictionaries/lo.ts`; `lo` entries in the
dictionary loader, `getDictionary`, `format.ts` (number tag `lo-LA`, short months, kg unit), the Worker's `LANG_NAME` and a
`SCRIPT_OF` entry (Lao block U+0E80 to U+0EFF), the language switcher (ລາວ), the `translations.language` name map, and
`Locale` in place of `"en" | "th"` in eight files that typed it by hand.

**The dictionary is a MACHINE DRAFT and no Lao speaker has read it.** It is written as a partial over `en.ts` and merged
(`overlay()`), so any key it does not carry reads in English; nothing shows a missing key. **Covered:** `common` (the plain
strings), `header`, `nav`, the hub titles, and the whole Log Weight area (`weight`, apart from the sentences that take a name or
a count). **Not covered:** every other area, and every string that is a function. Left as task `#mulng.t13`.

**Dates are Gregorian in Lao** (2026, not the Buddhist-era 2569 Thai uses): Lao papers use the Gregorian year day to day. Months are the
standard Lao abbreviations. A Lao speaker should confirm.

## Found, not done: needs a migration (this batch's slot is `ainav-fy-range`'s)

- **A shelter cannot list `lo`.** Nothing in `src/` reads or writes `shelters.languages`; there is no setting to go through, so the
  Translations page cannot offer Lao drafts yet. The column's check (`^[a-z]{2,3}(,...)*$`) already accepts `lo`.
- **`detect_language()` (0082 and later) counts Thai codepoints against `A-Za-z`**, so Lao typed into a field reads as English.
- The deliverable "Translations offers Lao for a shelter that lists it" was therefore not proved.

## Proof

Driven on dev (port 3006, headless Chrome, `scripts/lib/driven-session.mjs`): with the `locale=lo` cookie, `/medical/weight` shows the
toggle with ລາວ and the menu in Lao (ໜ້າຫຼັກ, ວຽກຂອງຂ້ອຍ, ສັດທີ່ພັກອາໄສ, ການຕັ້ງຄ່າ) beside an untranslated English tile ("Photos to approve").
