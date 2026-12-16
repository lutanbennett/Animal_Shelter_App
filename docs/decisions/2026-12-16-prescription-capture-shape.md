# Capturing prescriptions from visit paperwork: the shape, with options (#rxcap t2)

2026-12-16. **Design only. Nothing is built, no migration, no model run.** Seven questions, each answerable in one word; the
**recommended** word is marked. Figures are from `2026-12-15-prescription-readability.md`: two readable reports (both typed),
six Rx lines, drug / dose / frequency 6 of 6, duration 3 of 6, **no photographed report measured**.

Answer as, for example: `1 Propose, 2 Ask, 3 Ongoing, 4 Replace, 5 Nothing, 6 Same, 7 Pick`.

## Lutan's answers, 2026-12-16 (these supersede the recommendations below)

1. **Propose.**
2. **Calculate and propose.** The app works out the dose from the **latest weight on file, however old**, shows that weight and its date, and the person adjusts before saving. His words: "Calculate the dosage and propose it is probably safest, we could even propose if there is any weight in the system rather than only recent and the user can adjust". **This supersedes his earlier "within the last month, otherwise ask"** and the "No tablet count is worked out by the app" line under question 2. It needs a **strength field on each medicine**, which does not exist. No weight, or no strength recorded: the app cannot calculate, so it asks.
3. **Ongoing.**
4. **Replace:** stop the old prescription and start a new one with the new dose.
5. **An exception report** is to be available; **a missing bill matters most** (a prescription with no stock arrival). This replaces "Nothing".
6. **Same:** one shared medication row. The prescription reduces stock, so the take-home medicine must be added to stock.
7. **Pick.**

Found while recording 6, not yet put to him: an owner-supplied drug has no arrival, so it would reduce stock that never received it and would show as a missing bill. The build needs a way to mark it.

## What the answers have to fit (already built)

- A prescription is a resident, a medication, a dose **in that medication's unit** (`dose_quantity`: tablets, ml...), a day
  pattern (`schedule_*`, 0283), one to four ticked rounds each with its own amount, start date, optional end date, notes and
  an optional clinic visit. **It cannot hold "1.6 mg/kg".**
- `medication_forecast()` (0284) counts days x ticked rounds x amount. **A prescription with no amount counts as nothing.**
- One form writes it (`PrescriptionForm` → `createPrescription`, `updatePrescription`), asking `medical.prescriptions`.
- A delivery line (`stock_receipts`, with its bill header `stock_deliveries`, 0308) **is** the stock arriving, asking `stock.delivery`.

## Settled without a question

- **The invoice only ever makes a stock arrival; the report only ever makes a prescription.** Neither makes the other. So
  one set of tablets cannot be counted twice: the bill line and the stock receipt are the same row (0308), and the
  prescription is consumption, which the forecast already counts.
- **Either order works**, because neither document depends on the other. They meet at the clinic visit, and keeping that
  to one visit per real event is `#obvst` t2's job.
- **An owner-supplied drug** (Samarin on the measured report) is a prescription with no arrival. Nothing invents one.
- **The same Rx printed twice** (seen on one report), or the same report read twice, makes one prescription: same resident,
  medication and start date as a current one is shown as "already recorded", not offered again.

## 1. Does a reading ever create a prescription by itself?

| Word | Meaning |
|---|---|
| **Propose** (recommended) | The reading fills the ordinary prescription form, showing the sentence it read. A person checks and saves. |
| Auto | A line with all four fields is saved by itself and listed for review afterwards. |

Why: a wrong dose is the one failure here that can hurt an animal, and every line that needed a person needed one for
meaning (shorthand, ongoing or new, mg/kg), not legibility. Auto would have saved 3 of 6 presses, on two reports.
*Document first:* both keep the report. Propose uses the same form and leaves a person's edit as the saved value; Auto
needs a write path with nobody at the form, which is the thing the vision says not to build.

## 2. A dose written in mg/kg

| Word | Meaning |
|---|---|
| **Ask** (recommended) | The form shows the written dose word for word, and the animal's last weight with its date. The person enters the tablets. They may leave it blank and is told a blank is **not counted in the stock forecast**. |
| Blank | The written dose goes into the notes and the amount is left empty, without asking. |
| Refuse | No prescription until a recent weight exists. |

**No tablet count is worked out by the app:** the medication list has no strength field (400 mg sits inside a name).
This changes t2's earlier recommendation (record as written), because the amount box is what the round list and the
forecast read, and a silently empty one shows staff no quantity. In all three the written words are kept in the notes.
*Document first:* Ask and Blank keep the original words and leave a typed number as the person's own; Refuse blocks the
manual way, which must always stay.

## 3. No end date written

| Word | Meaning |
|---|---|
| **Ongoing** (recommended) | No end date, with "no end date was written" shown beside the box before saving. |
| Ask | Save is refused until the person picks "ongoing" or a date. |

Why: the three lines without one were exactly the continuing courses, and "End today" already closes one. The risk of
Ongoing is a short course that runs on in the forecast until somebody ends it.
*Document first:* both use the same form, and what was read (nothing) stays distinguishable from what was typed.

## 4. "Continue" or "Adjust" for a drug the animal is already on

A **Continue** line matching a running course creates nothing and says so (not a question: a second row would double the dose).
For **Adjust** (10 to 15 mg/kg):

| Word | Meaning |
|---|---|
| **Replace** (recommended) | The person confirms: the old course ends the day before, a new one starts. The history shows both doses. |
| Edit | The running course is changed in place. |

No match to a running course: it is proposed as a new one, with the word "Continue" or "Adjust" shown.
*Document first:* Replace keeps each prescription tied to the report it came from; Edit overwrites the earlier one's source
and can overwrite a person's own figure, so it fails "a re-run cannot quietly overwrite an edit".

## 5. Only one of the two documents arrives

Report only gives a proposed prescription and no arrival. Invoice only gives a stock arrival and no prescription. The question
is only whether the app chases the missing one.

| Word | Meaning |
|---|---|
| **Nothing** (recommended) | No reminder. The clinic visit shows what it has. |
| Remind | A visit with drugs on its bill and no prescription is listed for somebody to look at. |

Why: the shelter files very few reports (two readable ones on the whole Drive), so the list would be mostly noise. Revisit
once `#updct`'s one-door upload is in use.
*Document first:* neither changes the four; both keep the invoice and stay repeatable.

## 6. A take-home drug the shelter also stocks

| Word | Meaning |
|---|---|
| **Same** (recommended) | One medication row. The arrival tops up the same stock whoever it was bought for. |
| Separate | A second row for drugs bought for one animal. |

Why: stock and forecast are per medication. A second row splits both and needs matching by hand. A different form (tablet or
suspension) is already a separate row.
*Document first:* Same lets a reading match the existing list; Separate makes it choose between two names it cannot tell apart.

## 7. A drug name the reading cannot match (`PB`, a brand in lower case)

| Word | Meaning |
|---|---|
| **Pick** (recommended) | The medication box is left empty with the written words beside it. The person picks, or adds one with the existing "add new medication", which needs `stock.medications`. |
| Create | A new medication is made from the written words. |

Why: Create would put `PB` beside Phenobarbitone and split its stock.
*Document first:* Pick keeps the written words and records the choice as the person's.

## The buttons, by the activity their action asks

| Control | Where | Activity (edit) |
|---|---|---|
| Add prescription from this report | clinic visit, beside the attached report | `medical.prescriptions` |
| Save the proposed prescription | the existing form | `medical.prescriptions` |
| Replace: end the old course | the same confirmation | `medical.prescriptions` |
| Add new medication | inside the form | `stock.medications` |
| Record the arrival from the invoice | the existing delivery / bill path | `stock.delivery` |

A login without the activity is not shown the control. No new activity and no card change is proposed.

**Found, not fixed:** `src/app/prescriptions/PrescriptionForm.tsx` offers "add new medication" without asking
`stock.medications`, which the insert policy requires (0291), so a login without it is offered and then refused. The
app half below should gate it. Read in the code; not pressed.

## What building it means, if the recommendations are taken

1. **Schema (own PR):** on `prescriptions`, the source attachment, the source sentence, and the values as read (kept beside
   the saved ones, so typed and extracted stay distinguishable and a re-read never overwrites an edit).
2. **App, buildable without any model:** the button on the clinic visit, the form pre-linked to the report, the duplicate
   and running-course check, Replace, and the medication button gate. A person types; the source is recorded.
3. **The reading itself** waits for `#z04wr` and fills the same form. It needs t3 (a real photographed report) first.
