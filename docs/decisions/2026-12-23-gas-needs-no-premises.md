# Gas lines do not need a premises (0613, 0614)

**Lutan, 2026-12-23:** *"Gas can be loaded in as these are standard retail purchases."* Asked for the shape, he chose to change the
database rule rather than load gas as unallocated.

- **Why it was refused.** Gas is a child of the Utilities cost type, and `bill_lines_rules()` (0543) refuses any Utilities line
  with no premises (`bill.utility_needs_property`). The bills rehearsal on UAT (`2026-12-23-uat-bills-rehearsal-2.md`) hit it on
  gas bought as a cylinder from a shop.
- **The change.** The premises requirement now skips the Gas cost type only. Water, Electricity, Internet, Phone, Waste and the
  Utilities type itself still need a premises. The rest of the function is 0543's, unchanged.
- **Why two files.** 0613 tested the key `gas`; seeded shelters key it `utility_gas` (0416, 0526), so 0613 changed nothing and
  was found by its own harness. It was already applied to dev, and an applied file is never edited, so 0614 carries the correct key.
  0613 is a harmless no-op left in place.
- **Proof.** `supabase/harness/0614_gas_key_is_utility_gas_harness.sql` (rolls back): a Gas line with no premises saves; an
  Electricity line with no premises is still refused with `bill.utility_needs_property`.
- **Not done.** UAT and production do not have 0613/0614 yet. The loader needed no change.
