# Lao dictionary: bills and the intake wizard, and function strings (#mulng t13)

**Machine draft, no Lao speaker has read it.** Adds `lo-areas/bills.ts` (about 465 keys) and `lo-areas/intake.ts` (about 114), same flat dotted-path shape as #2760.

**Function-valued strings.** The flat string map could not hold them, so each area file also exports a `...Fns` object keyed by the same dotted path; `lo-areas/index.ts` exposes it as `loFns`, and `lo.ts` unflattens `loFlat` and `loFns` together. Each Lao function keeps the English arguments and its one/many logic. `resolvePath` now accepts a function leaf. The test checks that each function key exists in en.ts as a function, takes the same number of arguments, and is not also a string.

**Left in English on purpose:** the bills import long help text (`import.stepRules`) and a few long hints, and the whole bills area keys not listed. Maintenance was not done: `jbplc-place` was still adding strings to it. Management, admin and the public website remain.
