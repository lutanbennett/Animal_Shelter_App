# "Add a bill" on a vet visit opens the bill form (#bphfl t2)

Lutan, 2026-12-14: *"the vet visit add a bill is still a legitimate path but needs to open the Bills not the vet
appointment invoices upload."*

## What was built

- The visit page and the visit's edit page offer **Add a bill**, which opens `/bills/list?visit=<id>`. The form arrives
  with a Vet appointment line naming the animal and the visit, dated the day of the visit (today if the visit is still to
  come). The invoice photo or PDF is chosen on the form and filed on the new bill after it saves.
- **Supplier:** nothing links a clinic to a supplier, so it is filled in only when exactly one supplier has the clinic's
  name (English or Thai). Otherwise the person picks it. On the dev visit used for the proof it stayed empty.
- **The visit's own upload is gone from both pages; its photos stay viewable.** Nothing is moved or deleted, and the
  receipt fall-through still reads them.
- The visit page also shows the pages of non-voided bills whose lines name the visit (the first step of t4), so a new
  invoice stays openable from the visit. Only a `bills.all` login reads those.

## Controls and what each asks

| Control | Activity |
| --- | --- |
| Add a bill (view and edit page) | `bills.all`, which `writeBill()` and `save_bill()` ask; not on a cancelled visit, which `bill_visit_picker()` leaves out |
| Edit, Correct cost and notes, report upload | `medical.visits` edit (unchanged) |
| Log blood test, prescription, weight, procedure | `medical.blood_tests`, `.prescriptions`, `.weight`, `.procedures` (unchanged) |
| Microchip, add doctor (edit page) | `resident.microchip`, `clinics.doctors` (unchanged) |

## Consequences, not fixed here

- A login that can edit visits but holds no `bills.all` can no longer attach an invoice from the visit. It can still
  photograph one on the Bills page if it holds the record card.
- The same login cannot see, on the visit, an invoice filed on a bill: the database gives bill files to `bills.all`
  only. Changing that widens access and is filed as #bphfl t7.
- The upload API (`/api/bills/clinic_visit/<id>`) is unchanged; hiding the button is not a security change.
