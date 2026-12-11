# Date input audit (#dtreq, 2026-12-11)

**The rule (Lutan, 2026-12-10):** a date field is **required** and **starts empty**; the only field that may default to today is a **resident photo's** date. *"for project folders it should be blank but required"*. `#bdate`'s imprecise bill dates are left alone (required is about asking, not precision).

**Audit only. No behaviour was changed.**

## How this was searched (repeatable)

1. `grep -rn 'type="date"' src/` finds ONE file: `src/components/DateInput.tsx`. Every date in the app goes through it, so the raw search is the wrong one.
2. `grep -rn "<DateInput\|<DateTimeInput\|<OptionalDateInput" src --include=*.tsx` = **59 `DateInput` call sites + 1 `DateTimeInput` (x2 forms) + 7 files using `OptionalDateInput`** (a wrapper that renders `DateInput` plus a Clear button and never passes `required`).
3. For each: the `required` prop, the `defaultValue`/`useState(...)` start value, then the server action or `src/lib/*/form.ts` that saves it.
4. `grep -rn "|| todayIso()\|?? todayIso()"` in `src/app`, and `grep "default current_date\|coalesce(.*current_date"` in `supabase/migrations`, for defaults applied on the way in.
5. `type="month"` is in `BillDateField` only (`#bdate`).

**Limits:** start values were read from the form for every field; server-side save checks were read for events, drives and bills only. Rows marked *(save not traced)* have a form value but I did not open their action. Dev-only filter fields were not traced further.

## Summary

| Verdict | Count |
|---|---|
| Breach: required but **starts at today** (rows in A) | 23 |
| Breach: **not required** where the rule says required | 12 |
| Legitimate optional / filters / conforming (list C) | see C |
| Resident photo fields (the named exception) | 3 |

Nothing found is dangerous. The worst is the server filling an empty bill date with today (section D).

## A. Breaches: starts at today, though required

| Screen | Field (label key) | File | Required (form) | Starts as |
|---|---|---|---|---|
| New resident | Intake date | `residents/new/IntakeForm.tsx:430` | yes | today |
| Edit resident (move) | Move date | `residents/[id]/edit/EditResidentForm.tsx:451` | yes | today |
| Move resident | Move date | `residents/[id]/move/MoveResidentForm.tsx:115` | yes | today |
| Record death | Date | `residents/[id]/deceased/RecordDeathForm.tsx:85` | yes | today |
| Send to hospital | Date | `residents/[id]/hospital/SendToHospitalForm.tsx:68` | yes | `defaultDate` (today) |
| Return from hospital | Date | `.../hospital/return/ReturnFromHospitalForm.tsx:128` | yes | today |
| Rehome | Date | `residents/[id]/rehome/RehomeForm.tsx:167` | yes | today |
| Return to shelter | Date | `.../rehome/return/ReturnToShelterForm.tsx:142` | yes | today |
| Adoption update | Received on | `residents/[id]/adoption-updates/AdoptionUpdateForm.tsx:248` | yes | today (new) |
| Immunization | Date administered | `immunizations/new/ImmunizationForm.tsx:264` | yes | today |
| Weight | Date | `weight/WeightForm.tsx:140` | yes | today, or the linked visit's date |
| Blood test | Date | `blood-tests/new/BloodTestForm.tsx:177` | yes | today, or the linked visit's date |
| Procedure | Date | `procedures/new/ProcedureForm.tsx:245` | yes | today, or the linked visit's date |
| Prescription | Start date | `prescriptions/PrescriptionForm.tsx:367` | yes | today, or the linked visit's date |
| Diet | Start date | `diets/DietForm.tsx:165` | yes | today |
| Delivery | Date | `deliveries/RecordDeliveryForm.tsx:434` | yes | today |
| Donation | Received on | `management/donations/new/DonationForm.tsx:263` | yes | `presetReceivedOn \|\| today` |
| Outing | Outing on | `outreach/OutingForm.tsx:187` | **no `required`** | today |
| Recurring job | Starts on | `management/recurring-jobs/RecurringJobForm.tsx:392` | yes | today |
| Recurring jobs (create/range) | Start / End | `management/recurring-jobs/RecurringJobsView.tsx:429,433` | no | today / today+6 |
| Meme share | Shared on | `memes/[id]/MemeView.tsx:189` | yes | today |
| Reel share | Shared on | `reels/[id]/ReelView.tsx:200` | yes | today |
| Reel upload | Date taken | `reels/ReelForm.tsx:266,303` | yes | `initial.dateTaken`; per-file rows start today |

(A "prefilled from the linked visit" start is a different case from today: it is information the app knows. Listed in C-ruling below for Lutan.)

## B. Breaches: not required where the rule says required

| Screen | Field | File | Form | Save |
|---|---|---|---|---|
| Project folder | Project date | `projects/[id]/FolderView.tsx:287` (`OptionalDateInput`) | optional, with Clear | **not traced**; he said *blank but required* |
| Events | Event date | `management/events/EventForm.tsx:100` | **not required** | **required** (`lib/events/form.ts:64` rejects bad date). **HTML and save disagree.** |
| Events | End date | `EventForm.tsx:104` | optional | optional (may be open-ended) |
| Sterilisation drive | Signups close on | `DriveForm.tsx:119` | optional | not traced |
| Appeal | Deadline | `management/campaigns/AppealForm.tsx:112` | optional | not traced |
| Maintenance | Due date | `maintenance/MaintenanceForm.tsx:455` (`OptionalDateInput`) | optional | optional (`actions.ts:122`) |
| Microchip | Implanted on | `components/MicrochipFields.tsx:57` | optional | not traced |
| Shelter friend | Friend since | `contacts/[id]/ShelterFriendCard.tsx:518` | optional | not traced |
| Clinic report | Date | `clinic-visits/[id]/ReportSection.tsx:126` | not required; starts `defaultDate` | not traced |
| Maintenance bill | Date | `maintenance/[id]/MaintenanceBills.tsx:118` | not required; starts empty | **empty becomes today** (`maintenance/bills-actions.ts:57`) |
| Bills inbox | Date | `bills/BillsInbox.tsx:401` | not required; starts from the card | `#bdate`: leave |
| Delivery steps | Earlier date | `deliveries/DeliverySteps.tsx:519` | not shown required; starts empty | not traced |

## C. Not breaches, or for Lutan to rule on

**Genuine exception (named by him):** resident photo dates, which may default to today:
`components/PhotoUploader.tsx:228` (date taken, today), `components/PhotoGallery.tsx:176` (shared on, today), `UploadCentreSheet.tsx:310` (today). *Confirm these three are resident photos; the Upload Centre may take other kinds.*

**Candidates I think may be right, for him to rule (not decided here):**
- **Search/report filters** (`admin/assistant`, `admin/recent-changes`, `management/donations` From/To): optional by nature; they narrow a list rather than record a date. *Reasoning: requiring them would force a filter on every visit.*
- **Forecast window** (`ForecastWindowPicker`, required, starts from the current window): a view range, not a recorded fact.
- **Date-and-time `DateTimeInput`** (`clinic-visits/new`, `/edit`): required, starts empty on new. **Already conforms.**
- **Prefilled from a linked visit** (Weight, Blood test, Procedure, Prescription): the date is known, not guessed. Reasoning for keeping; but the fallback to today when there is no visit is a breach (section A).
- **Optional by meaning:** event end date, prescription end date, diet end date, spending-rate end, access `endsOn` (`UsersTable`), trial day, baseline date: an open end is a real answer.
- **Already conforms:** `CorrectIntakeDateForm` (required, starts at the current value, which is the point of a correction), assistant card dates (`required` marker, controlled; start not traced), blood-test/clinic ones above.

## D. Defaults applied after the form (server and database)

These make an empty date become today **after** whatever the form says:
- `bills/actions.ts:167` `bill_date: input.date || todayIso()` and `:217` (`#bdate` area, leave).
- `maintenance/bills-actions.ts:57` `bill_date: input.date || todayIso()`.
- `residents/[id]/photos/actions.ts:191` `attachment.date_taken ?? todayIso()` (resident photo: the exception).
- DB: `bills.bill_date default current_date` (0189, 0305 x2); `coalesce(new.date_completed, current_date)` (0033, maintenance completion trigger); `date_created ... default current_date` (0001:405).

## E. Where HTML and save disagree (the finding the brief asked for)

1. **Events, Event date**: not required in the form, required on save: the user finds out only after pressing Save.
2. **Outing, Outing on**: no `required`, but starts at today, so it can only be empty if the user clears it; save not traced.
3. **Maintenance bill, Date**: not required, and empty silently becomes today.
4. Rows A-recurring-jobs-range: no `required`, start values pre-filled.
