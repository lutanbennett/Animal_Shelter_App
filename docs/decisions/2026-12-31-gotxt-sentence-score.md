# Home page navigation scored on 40 sentences (#gotxt t3)

Measured 2026-12-31, no AI. 40 sentences (22 English, 18 Thai) in `src/lib/assistant/navigate-sentences.json`, each with the place it should go; `navigate-sentences.test.mjs` scores them in the order the home page uses (a keyword request claims the sentence first, then the navigator), for an Admin login, so every page is in play. A later AI is measured on the same file; do not edit the sentences or expected places.

| | English | Thai | All |
|---|---|---|---|
| main before this change (with #2993) | 13/22 | 9/18 | **22/40** |
| after the small fixes | 18/22 | 12/18 | **30/40** |

A miss includes "offers a choice that contains the right page". The "after" figure is **not a blind measure**: the fixes were made from these misses. The "before" figure is the fair one. The sentences were written by the session that built the check, not collected from staff.

Fixed: everyday words for the stocktake, adding photos and a delivery that arrived; "arrived" and the Thai for "delivered" count as asking to add; "where do I / can I / should we ..." with no animal named is no longer read as "where is an animal".

## Findings not fixed

- "bill from the vet", "next vet visits" (en and th) are claimed by the clinic request, which offers to book a visit (sentences 2, 7, 29).
- Admin only: pages with the same name tie, so a choice is offered: Suppliers (two pages), Enclosures (three), medication list against Medications, feeding list against Diets (16, 32, 33, 34). A login with fewer cards may see only one.
- "photos waiting to be approved" opens Photos to approve on the Residents tab (14).
- "แจ้งซ่อมประตูคอก" (report a broken kennel door) offers Maintenance or Enclosures (28).
- "หาเบอร์โทรร้านค้า" (find a shop's phone number) matches nothing (37).
