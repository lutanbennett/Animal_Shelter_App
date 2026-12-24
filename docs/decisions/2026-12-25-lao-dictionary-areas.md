# 2026-12-25: Lao dictionary, area by area, as flat files (#mulng t13, second half)

**Shape.** Lao text for an area lives in `src/lib/i18n/dictionaries/lo-areas/<area>.ts` as a flat map of dotted `en.ts` paths to Lao
text, merged in `lo-areas/index.ts` and unflattened over `en` by `lo.ts` after its hand-written nested part. A flat file is easy to
write and to check: `lo-dictionary.test.mjs` asserts every path names a string in `en.ts` (using `resolvePath`, which takes the longest
real key because some keys contain a dot, e.g. `review.parts.photos.residents`), every value is non-empty Lao script (no Thai), and
every `{placeholder}` of the English survives. A key en.ts lacks is skipped at runtime and fails the test; a key not written still reads English.

**Translated from the English, not the Thai.** Still **a machine draft that no Lao speaker has read**.

**Covered in this PR:** clinic visits, prescriptions, immunizations, blood tests, procedures, medical emails, the area hubs, What is
waiting (review), and the resident list, hub and hospital pages (not the intake wizard, tags, or the hospital-return errors).
**Not covered:** bills and Expenses, management, admin, the public website, and everything else (about 7,900 of 8,578 strings),
plus every string that is a function. Task #mulng.t13 says so.

**Proof (dev, port 3005, `locale=lo`):** `/clinic-visits/new`, `/immunizations/new`, `/blood-tests/new` and `/review` read in Lao,
and none overflowed horizontally. Lao strings run a little longer than English; no break was seen on these pages.
