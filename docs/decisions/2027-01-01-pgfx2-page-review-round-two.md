# Page review changes, round two (#pgfx2)

**The website box (t5).** It shows when Ready for adoption is ticked, or when a running fundraiser lists the
resident, which also puts them on the website. `resident_listed_by_appeal()` (0681) answers the second. The
fundraiser pages carry the same box. On New resident, approvals need a saved record, so ticking the box there
opens the edit page after registering.

**Clinic visits (t10-t12).** The pop-ups reuse the existing form pages, returned by a server action, so each
form keeps its own card check. A form whose action redirects carries `returnTo`, and only a resident's clinic
visits address is accepted (`src/lib/popup-return.ts`). Nothing reads an attached document automatically
(waits for #updct / #z04wr). A prescription or procedure document cannot be held while Drive is disconnected,
because a held page can only be completed as a doctor's report.

**Microchip (asked by Lutan in the session, 2027-01-01).** "Just remove from clinic visits": the Clinic Visits
tab and a visit's edit form no longer offer Record chip. A recorded number still shows. The resident hub and
the Procedures tab are unchanged.

**Left as they are.** The Thai name field stays visible whatever the shelter's languages: it is a name, not a
translation.

**Two-language baseline.** Re-recorded: the website photo card hides its existing Thai alt text field where the shelter uses no Thai (t7), which adds three lines the check counts. No new Thai column.
