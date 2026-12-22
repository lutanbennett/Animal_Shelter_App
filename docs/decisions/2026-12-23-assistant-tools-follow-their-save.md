# Every assistant write tool is offered only when its save's activity is held (#z04wr t22)

A login holding only `assistant.record` was offered weights and vaccinations, and the save was refused
by the database. `toolNeeds` already withheld the prescription tool; the other nine writes declared nothing.
Chosen: withhold the tool (no card change, no migration). Each tool's `needs` is the activity its own save asks:

| Tool | Save | Activity asked |
|---|---|---|
| move | moveResidentToEnclosure | placement.move (can in helper) |
| clinic | schedule_bulk_appointments | visit.book (clinic-visits/new/actions.ts) |
| hospital, hospital-return | sendResidentToHospital / returnResidentFromHospital | placement.hospital |
| weight | recordWeight | medical.weight (RLS weight_insert_perm, 0264) |
| death | recordResidentDeath | placement.death |
| rehome, carer-return | rehomeResident / returnResidentToShelter | placement.rehome |
| immunization | recordImmunization | medical.immunizations (RLS, 0264) |
| prescription | assistantAddPrescription | medical.prescriptions |

Read-only tools ask nothing extra. `needs` is now typed `ActivityKey` (yes/no activities included).
Test: `every write tool asks the activity its save asks` in `src/lib/assistant/interpret.test.mjs`.
