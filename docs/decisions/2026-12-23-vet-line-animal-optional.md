# A vet appointment line no longer needs an animal (0616)

**Lutan, 2026-12-23:** *"the system can't stop me putting an unnamed vet bill into the system, it needs to be optional for resident
name"* and *"I don't know why we made it mandatory, we will have bills from time to time that can't match to a resident for example
we find a dog on the side of the road injured and take it to the vet for treatment."*

- **The change.** `bill_lines_rules()` (0543, last restated by 0614) refused a Vet appointment line with no animal
  (`bill.treatment_needs_animal`). 0616 removes that refusal. Everything else in the function is 0614's, unchanged: the Utilities
  premises rule still holds, with Gas exempt.
- **Why not the converter instead.** A first attempt stripped the type from a no-animal vet fee in the converter so it would load.
  It was dropped: it hid the cost type on a bill that is genuinely vet care, and the database was the wrong gate.
- **What still needs an animal.** A clinic visit (`clinic_visit_id`) must belong to that line's own animal, and appointments and
  blood tests are only made from a line that names one. An unnamed vet bill gets neither, as agreed.
- **Left as it was.** `src/lib/bills/import.ts` still sends a Vet appointment row with no animal through its unallocated remainder
  path; that is now more cautious than it needs to be, and is not changed here. The refusal's two dictionary strings stay (unused).
- **Proof.** `supabase/harness/0526_one_bill_path_harness.sql` now asserts that a vet line with no animal saves (it used to assert
  the refusal), and its report total counts that extra bill. It raises HARNESS OK. 0614's harness still passes.
- **Not done.** UAT and production do not have 0613 to 0616 yet.
