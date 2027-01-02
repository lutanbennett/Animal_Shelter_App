# A clinic visit is never waiting for a document (#vwait)

Lutan, 2027-01-01: *"clinic visits without an appointment notes attachment show in the waiting documents. As these notes are optional it shouldn't show as
outstanding"*. They were 269 of the lines on the live list on 2027-01-02.

- **The rule is in the view** (`records_awaiting_document`, 0687, its own PR), so the page, its counts and the number on What is waiting agree without a filter in the app.
  Before and after on dev in one rolled-back transaction: 1,203 rows, 30 of them visits; 1,173 after; nothing else lost or added.
- **A login that reads visits and none of the other kinds is no longer offered the page**: there is nothing on it for them (`routes.ts`, asked of activities).
- **An old saved address with `type=clinic_visit` shows the whole list**, as any unknown type does.
- **Nothing about adding notes changed.** They go on from the visit.
- A visit with no *bill* is a different question, and belongs to `#nobil` and `#ntmch`.
