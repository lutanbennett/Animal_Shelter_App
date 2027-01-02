# Where red is used for something other than an error or a removal (#redus t1)

Status 2027-01-02: a list only. Nothing was changed. The questions are for t2.

**The rule being checked** (Lutan, 2026-12-31): red is for "something went wrong" and "you are about to remove something".

**How it was found.** Every line in `src/` naming the `danger` colour, a Tailwind red or rose, or a red hex value was searched
and sorted by reading the line and, where unclear, the code around it. **Read from the code, not looked at on screen**, so how
strong each one looks is not judged. Paths are under `src/`.

**Colours suggested.** *Amber* = the app's `warning` colour: needs attention, nothing broke. *Grey* = `muted`. *Blue* = `info`.
*Main* = `primary`. *Keep* = stays red. Every coloured item keeps its word or icon, so colour never carries it alone.

## Answer these: one answer settles each group

### Q1. Overdue and late (suggest: amber)

Overdue is the biggest group. It is not an error and removes nothing, but it is the one thing you may want to shout.

| Page | What is red | File |
| --- | --- | --- |
| My tasks | "Overdue" heading, row edge, "n days late" | `app/my/MyTaskList.tsx` |
| Maintenance | overdue row edge, badge and legend bar | `lib/maintenance/status.ts`, `app/maintenance/MaintenanceBoard.tsx` |
| Recurring jobs | "n overdue" | `app/management/recurring-jobs/RecurringJobsView.tsx` |
| Health schedule | "Overdue" group heading | `app/management/health-schedule/page.tsx` |
| Vet visits | "Overdue" heading; overdue entries on the calendar | `app/upcoming-visits/VetVisitsView.tsx` |
| Clinics list | "n overdue" badge on a clinic | `app/clinics/ClinicGrid.tsx` |
| One clinic | overdue tile, heading, boxed list, dates; "Scheduled" on a past visit | `app/clinics/[id]/ClinicHub.tsx` |
| Animal page | vet visit tile when overdue | `app/residents/[id]/ResidentHub.tsx` |
| Animal: immunisations | next due date that has passed | `app/residents/[id]/[section]/sections/immunizations.tsx` |
| Management dashboard | vet visits tile when any are overdue | `app/management/dashboard/page.tsx` |
| Assistant | "Overdue" label in answers | `components/assistant/AssistantAnswers.tsx` |

### Q2. Missing mandatory immunisations (suggest: amber)

| Page | What is red | File |
| --- | --- | --- |
| Animal page | immunisation tile "n missing" | `app/residents/[id]/ResidentHub.tsx` |
| Animal: immunisations | "Missing mandatory" box | `.../[section]/sections/immunizations.tsx` |

### Q3. Out of stock and running out (suggest: amber)

| Page | What is red | File |
| --- | --- | --- |
| Stock tables | "Out of stock", "Run down" | `components/StockCells.tsx` |
| Vaccine stock | "short by n" with a warning triangle | `app/management/medications/VaccineStockSection.tsx` |
| Purchasing | "counted n days ago" (count is stale) | `app/management/purchasing/page.tsx` |

### Q4. Over capacity (suggest: amber)

Today "nearly full" and "full" use the main colour and only "over" is red.

| Page | What is red | File |
| --- | --- | --- |
| Enclosures | bar, badge, number when over | `app/enclosures/OccupancyIndicator.tsx`, `lib/enclosures/occupancy.ts`, `components/EnclosurePicker.tsx` |
| Facility map | over-full shape and key dot | `app/enclosures/map/FacilityMap.tsx` |
| Facility setup | occupancy number when over | `app/facility-setup/page.tsx` |
| Moving an animal | icon on the "over capacity" warning box | `components/CapacityWarningDialog.tsx` |

### Q5. Blood results outside the normal range (suggest: amber, keeping the ▲▼ and the words)

A medical flag, so your call: red may read as "act now".

`components/RangeMark.tsx`, `BloodTestList.tsx` ("n out of range"), `BloodTestValues.tsx`, `BloodTrends.tsx`,
`BloodTrendChart.tsx` (triangle and tooltip), and the box border in `app/blood-tests/new/CbcValueFields.tsx`.

### Q6. Required-field stars (suggest: grey)

40 red `*`, on these forms: new animal, edit animal, move, rehome and return, hospital send and return, record and undo death,
adoption update, procedure (new and edit), prescription, diet, blood test, maintenance job and its bill, event, carer picker,
enclosure picker, and the assistant's cards.

### Q7. Deceased (suggest: grey)

| Page | What is red | File |
| --- | --- | --- |
| Animal page | "Record death" button turns red on hover | `app/residents/[id]/ResidentHub.tsx` |
| Management dashboard | the "deaths" bars in the trend chart | `app/management/dashboard/TrendChart.tsx` |

The deceased banner itself is red only for real failures (keep).

### Q8. Buttons that cancel or set aside but keep the record (suggest: keep red for Void, Reject and Deny; grey for Archive and Close)

| Page | Button | File |
| --- | --- | --- |
| Bills (kept red by #pgfix t12) | Void bill; Reject a bill | `app/bills/list/BillActions.tsx`, `app/bills/BillsInbox.tsx` |
| Bills owed (kept red by #pgfix t12) | Undo repayment | `app/bills/owed/OwedView.tsx` |
| Donation receipts | Void | `app/management/donations/[id]/ReceiptActions.tsx` |
| Security | Deny an access request | `app/admin/security/AccessRequests.tsx` |
| Translations | Reject a translation | `app/management/translations/TranslationQueue.tsx` |
| Platform | Decline an enquiry | `app/platform/ProductAdminPanel.tsx` |
| Memes, reels | Archive | `app/memes/[id]/MemeView.tsx`, `app/reels/[id]/ReelView.tsx` |
| Deposits | Close a deposit | `app/management/expenses/deposits/CloseDeposit.tsx` |
| Campaigns | Close an appeal | `app/management/campaigns/AppealControls.tsx` |

### Q9. Labels for "Voided" records (suggest: grey, as #pgfix did on Bills)

The Bills pages already show Voided, Rejected and Undone in grey. Donation receipts still show a red "Void" badge, border and
reason: `app/management/donations/page.tsx`, `donations/donors/[id]/page.tsx`, `donations/[id]/ReceiptActions.tsx`.

## Suggested without a question (say if any is wrong)

### Something is missing or needs doing: amber

| Page | What is red | File |
| --- | --- | --- |
| Playing cards | no photo, only English, only Thai, text too long, hidden matches | `app/enclosures/playing-cards/SheetBuilder.tsx` |
| Who does what | "this card shows no tile"; "needs an approver" | `app/admin/who-does-what/CardBoard.tsx`, `page.tsx` |
| Recurring jobs | archived or unable team member; stranded banner, edge and text (nobody can do the job) | `RecurringJobForm.tsx`, `RecurringJobsView.tsx` |
| Security home | a pinned item that has gone | `app/admin/PinnedAndRecent.tsx` |
| Alerts | "nobody is set to receive alerts" | `app/admin/status/AlertRecipients.tsx` |
| Platform | set-up tabs not filled in yet (website, receipts, contact) | `app/platform/ProductAdminPanel.tsx` (`tabTone`) |
| Admin | "Connect Drive" when it was never connected | `app/admin/DriveStatus.tsx` |
| New diet | "no diet types yet" | `app/diets/DietForm.tsx` |
| Photo upload | category not chosen yet (border); "uploaded, but" note | `components/PhotoUploader.tsx` |
| Residents list | search warning above the list | `components/FilterTags.tsx` |
| Assistant | "which one did you mean?" hint | `components/assistant/AssistantCards.tsx` |
| Delivery form | cost rule reminder when not met | `app/deliveries/DeliverySteps.tsx` |
| Diets, feeding and medication lists (fixed red, ignores the theme) | "No round" and "No diet" tags and headings | `app/medical/diets/page.tsx`, `app/operations/feeding-list/page.tsx`, `app/operations/medication-list/page.tsx` |

### Not a warning at all: other colours

| Page | What is red | Suggest | File |
| --- | --- | --- | --- |
| Manual | "Careful" boxes | amber | `app/manual/page.tsx` |
| Public animal card (scanned tag) | "No" to good with dogs, cats, children | grey | `app/r/[code]/page.tsx` |
| File lists | the PDF icon | grey | `components/FileTypeIcon.tsx` |
| Explorer charts | the third series | another chart colour | `app/management/explorer/ExplorerChart.tsx` |
| Storage | pie at 95% or more | keep (uploads are about to fail) | `app/platform/StoragePie.tsx` |
| Dose unit change | red confirm box, nothing is removed | main | `app/admin/medications/MedicationsTable.tsx` |

## Stays red

- **Errors:** every form, save and load error; invalid-input borders; failed uploads; health checks, alerts, dead Drive or
  Calendar connections, the silent sweep and the holding banner; import rejects; "photo did not store".
- **Removing:** Delete, Remove, Discard, Clear, Unlink, Unmap, Revert to the app's wording, their confirm boxes, and the
  outlines of map shapes a new floor plan would lose.
- **Agreed exception:** hospital stays on the animal timeline (`components/timeline/Timeline.tsx`,
  `docs/decisions/2027-01-01-animal-timeline.md`).
- **Data, not a warning:** the "red" zone colour (`lib/zones/palette.ts`).
- **Brand:** the red rules, terms and VOID mark printed on the donation receipt (`lib/donations/receipt-pdf.tsx`), and
  Google's own logo on the sign-in button.

## For t3: fixed reds that are errors

These stay red but use a fixed red, so they ignore the theme and should move to `danger`: `app/AddFileForm.tsx`,
`app/admin/sign-in-buttons/SignInButtonsForm.tsx`, `app/adopt/WebsiteUpdateForm.tsx`,
`app/adopter-update/AdopterUpdateForm.tsx`, `app/demo/page.tsx`, the diets, feeding, medication, weight and photo screens
under `app/medical/` and `app/operations/`, `app/photos/add/AddPhotosFlow.tsx`, `app/platform/content/spending/SpendingEditor.tsx`,
`app/platform/enquire/EnquiryForm.tsx`, `app/website-updates/WebsiteUpdateInbox.tsx`, `components/MerchPhotoField.tsx`.
