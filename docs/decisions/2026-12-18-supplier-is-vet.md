# `suppliers.is_vet`: the medicine VAT rule reads a field (`#orgcl` t7, migration 0566)

Lutan, 2026-12-14: a SEPARATE field from `is_clinic`. `is_clinic` is a place visits are booked at; Is vet is the
supplier's nature for the VAT rule (a visiting vet treats animals and is no clinic).

- **Before:** "treats animals" was inferred from the `vet_appointment` kind in the supplier's own ticked list, in two places that
  agreed: `save_bill()`'s `v_vet_supplier` (0553) and `BillForm.tsx` (`vetSupplier`). A supplier with only the parent kind ticked was
  not recognised.
- **After:** both read `suppliers.is_vet` (`save_bill()` in 0566, `BillForm` through `form-options.ts`). They still agree.
- **Backfill:** 0566 sets `is_vet` for exactly the suppliers the old test matched, so no bill's VAT changes on the day it lands.
  Dev: 20 suppliers, 0 marked (none carries the kind there). `scripts/check-supplier-is-vet.mjs` asserts equality supplier by supplier.
- **Starts ticked on a new clinic** (`management/clinics/actions.ts`, insert). Flagging an existing supplier as a clinic does not
  touch `is_vet`: that is a money column and the clinics editor may not change it.
- **Column guard** (`suppliers_clinic_column_guard`) now also covers `is_vet`: only `suppliers.directory` (or trusted callers) may change it.
- **Control:** a checkbox on the supplier edit row (drawn only with `suppliers.directory` edit, which `updateSupplier` asks) and on
  the create form (its page and `createSupplier` ask the same).
- **Found, not fixed:** the vet-cost report and the runbook are `orgcl-vetcost`'s; `private.clinics_pre_0564` is t9.
