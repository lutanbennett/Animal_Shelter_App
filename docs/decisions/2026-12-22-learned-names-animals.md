# Remembered animal names (`#lrnnm` t4)

**Where a person corrects an animal today.** Not in the app: no screen re-points a document to a resident by its printed name. The only path where a name is matched to an animal and a person can overrule it is `scripts/load-visit-docs.mjs` (the `/load-visit-docs` skill). The blood work loader (`scripts/upload-blood-work.mjs`) keeps its alias in a private notes file and is **not changed here** (`#lrnnm` t6 moves those aliases, one confirmed press at a time).

**Built.**
- `src/lib/residents/learned-names.ts`: the tidy rule (twin of `learned_name_key()`), `resolveRememberedName` (none, one, deceased, question) and `shouldLearn` (only a person's correction, never a name equal to the animal's own). Tested in `learned-names.test.mjs`.
- `load-visit-docs.mjs`: `lookup` prints what is remembered for each `--name`; `load` accepts `printed_name` with no `resident` (one living animal is used; two is a question listing both; a deceased one is offered and not applied) and `"corrected": true` (a person chose this animal), which inserts a `learned` row in the same transaction, `on conflict do nothing`, so a typed row or a name already held is never touched.
- The Animal names tab on Remembered names, with Forget, shown and drawn only on `resident.record` (read to see, edit to forget), the activity `resident_names`' policies and the action ask.

**Not changed, found.** `lookup` fails on dev with `relation "clinics" does not exist` after printing nothing (the clinics query at the end), so its `remembered` field was proven by the library and the tab, not through that command. The page still opens on `suppliers.directory` (its route entry), so a login holding only `resident.record` cannot reach the tab; widening the route is nav-registry's file.
