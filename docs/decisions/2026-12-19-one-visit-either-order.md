# One visit per real event, either order (#obvst.t2)

Neither document is the senior one. The rule lives in `scripts/lib/visit-match.mjs` (`matchVisit`, `orphanTestsFor`), unit-tested in `scripts/visit-match.test.mjs`.

| First | Already there | Second document does |
| --- | --- | --- |
| Bill (made a visit at its invoice date) | one visit on the draw day or day before | Blood work uses it. |
| Bill | a visit 2-7 days off the draw | Blood work **asks** (`visitRule.status = ask`); never attaches on a guess. |
| Blood work (no visit; the loader cannot create a clinic-less one) | blood test naming no visit | Bill with `--visits` creates/finds its visit and **links** that resident's visit-less blood tests dated the bill day or the day before. Tests 2-7 days off are counted (`bloodTestsNearButLeftAlone`) and left. |
| On-site visit (no clinic) | bill, same Bangkok day | Bill attaches (existing t34 rule). |
| Clinic appointment at another clinic | any | Never merged: two real events. Bills leave alone and count; blood work lists them. |
| Several fit | | Blood work asks; bills leave alone. |

**Window.** Today's windows are kept. The invoice-vs-draw gap needs production receipts, which a worktree cannot read. Planner to run read-only: for each blood_test with a clinic_visit_id, `bt.date - (cv.appointment_date at time zone 'Asia/Bangkok')::date` grouped by value; and for visit-less blood tests, the nearest bill-made visit (`reason like 'From the clinic receipt%'`) distance in days. Widen only on that evidence.

`load-visit-docs.mjs` was not changed: it matches on the visit date of a doctor's report, a different rule. Not proven on dev in a rolled-back transaction (see PR).
