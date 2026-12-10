# Constraints that refuse something true (`#shcon`) — inventory, 2026-12-11

**Test applied (Lutan, 2026-12-10):** the app refuses to record something true, or hides the way to record it, because an earlier
administrative step was not completed. Card checks, bad-data checks and "the data is not there yet" are NOT findings and are left out.
**Nothing here is fixed.** Each ruling that needs work becomes its own backlog item, as `#bkind` did.
Ordered worst-first by how often a shelter would hit it. **Explained** = the person is told what to do; **silent** = they are not.
Line numbers are from `claude/shelter-constraints-inventory` on 2026-12-11; this was a shallow, wide read, so treat it as a first list, not a proof of completeness.

## Already settled (the worked example, not open)

- **`#bkind`, fixed in #2272.** A bill's category demanded its delivery/visit/job. Now a plain general bill carries any kind. See
  `docs/decisions/2026-12-10-bill-category-is-not-a-route.md`.
- **Seed 2 (`kindNoPlace` / `kindNoAccount`): no longer bites.** `src/lib/bills/import.ts:180-181` still has the checks, but every entry in
  `KNOWN` and `PLAIN` in `src/lib/bills/kinds.ts:26-35` now has `premises: true, account: true`, so they cannot fire. Dead code, harmless; could be deleted.

## The list

| # | Where | Demands | Refuses | Necessary? | Explained / silent |
|---|---|---|---|---|---|
| 1 | Event artwork: `src/app/management/events/actions.ts:104-163` (photo actions take an existing event), gallery on the saved event's page, upload route `/api/events/[id]/photos` | The event must be saved first | Attaching artwork while creating the event; he saves, re-opens, edits | No. Same shape as many "add a file" paths: choose the file now, attach on save | **Silent** (the control is simply absent on the new form) |
| 2 | Delivery item: `src/app/deliveries/actions.ts:127-128` (`itemRequired`, "Choose what arrived.") | A catalogue medication or diet item, unless the "described" kind is used | Recording a delivery of something not yet in the catalogue | Partly: "described" is the escape, but it must be found. Check it is offered on the first screen | Explained, but does not point to "described" |
| 3 | Bill category matching: `src/lib/bills/import.ts:150` (`byName`, `===`) | The category text must equal the stored label exactly, case included. Cells are already trimmed (`:149`), so the trailing-space case is fixed; capital letters are not | A whole row, e.g. `food` for `Food` | No. Compare case-insensitively | Explained as `kindUnknown` with the typed text, but does not say case matters |
| 4 | Maintenance job location: `src/app/maintenance/actions.ts:120` (`selectLocation`) | An enclosure or a zone | A job about something with no place in the plan (a vehicle, the gate, the office) | Doubtful. A job with no location is a true job | Explained |
| 5 | New resident, size: `src/app/residents/new/actions.ts:64` (`sizeRequired`, migration 0051) | A size, because it sets the default meal | Admitting an animal whose size nobody has judged yet | Doubtful: size only matters for the diet default; the intake itself is true | Explained |
| 6 | New resident, diet: `src/app/residents/new/actions.ts:71` (`dietRequired`, also `record_intake`, 0242) | A diet; the form preselects "standard" | Admitting an animal at a shelter that has set up no diets; the page says to add diets under Settings first | Doubtful. Same shape as #bkind: an admission demands set-up | Explained, but sends them to Settings |
| 7 | Clinic visit booking: `src/app/clinic-visits/new/actions.ts:50-56` | A resident, a selected clinic (`clinicId`), a date and time | Booking or recording a visit to a vet that is not yet in Management → Clinics, or when the time is unknown | Partly: resident and date are real data. Having a clinic record first is the constraint | Explained (`selectVet`) |
| 8 | Delivery attached to a bill: `src/app/deliveries/actions.ts:211-212` (`billGone`) | The bill must still exist; a delivery is created through the bill | Not an admin step, noted because it is the delivery-needs-bill chain `#bkind` removed from the bill side. Check the reverse (a delivery with no bill) is possible | Unknown | Explained |
| 9 | Stocktake: `src/app/stocktake/actions.ts:102-103` | At least one count | Saving "I looked and nothing changed" | Probably fine | Explained |

## Pattern to hunt, not yet fully walked

**A file or child row that can only be added after the parent is saved** (seed 4) looks like the commonest shape. Confirmed for events.
Not read for this pass: resident photo/document galleries, clinic-visit attachments, maintenance job photos (`MaintenanceForm.tsx:67`
draws a picker, so that one may already be fine), placements and the resident lifecycle (adoption/foster records need an existing
contact). These are for the guided session or a second pass.

## Not findings, left out on purpose

Card refusals (`notAuthorized`, `can(perms, …)`); `amountInvalid`, `invalidDate`, `nameRequired`, `intakeDateRequired`,
`microchipDuplicate`; every `…NotFound`.
