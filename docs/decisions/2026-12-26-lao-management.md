# Lao dictionary: Management (#mulng t13)

**Machine draft, no Lao speaker has read it.** Adds `lo-areas/management.ts`: every string and function under `management` in `en.ts` (1,038 strings and 218 functions in `managementFns`), the whole block, so nothing in it is left English. Same shape as #2773 (maintenance) and #2770.

**Coverage, counted the way #2773 counted it** (leaf strings plus leaf functions in `en.ts`, against the keys in `loFlat` and `loFns` plus `lo.ts`'s own): `en.ts` now holds 8,620 strings and 1,519 functions (10,139); the previous note's 1,400 plus this stream's 1,256 gives about 2,650, about 26%. The figure is approximate because `en.ts` changed between counts.

**Choices.** Arrays under `management` (weekday names) are not strings and the loader cannot read them, so they stay English. Plurals are dropped, Lao has none. Function strings keep the English argument order and count (the test checks arity). Terms follow the earlier area files (ຜູ້ສະໜອງ supplier, ວຽກ job, ໃບບິນ bill, ສັດ animal).

**Not done:** admin, the public website, and a Lao speaker's read. t13 stays open.
