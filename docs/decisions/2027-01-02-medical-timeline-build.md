# Medical timeline: what the build settled (#rtmln t3)

The design is `2027-01-01-animal-timeline.md`; nothing there is re-opened. This records what it left open.

## Which activity each kind asks

Every kind asks the activity its own list asks, read from `SECTION_READS` (`src/lib/residents/section-reads.ts`), the
one map the section pages and hub tiles already share. The mapping is `MEDICAL_KIND_READS` in `src/lib/timeline/medical.ts`:

| Kind | Activity (read) | Its list |
| --- | --- | --- |
| Appointment | `medical.visits` | clinic-visits |
| Blood test | `medical.blood_tests` | blood-tests |
| Procedure | `medical.procedures` | procedures |
| X-ray or scan | `medical.procedures` | procedures (the pictures hang off the procedure) |
| Vaccination | `medical.immunizations` | immunizations |
| Treatment (prescription) | `medical.prescriptions` | prescriptions |
| Special diet (bar) | `medical.diet` | diet |
| Hospital stay (bar) | `resident.record` | housing (placement history) |

A kind the login cannot read is not queried at all. The tile and the page need at least one **medical** kind: hospital
bars alone (which any hub reader may read) do not open the timeline, or every hub reader would get an empty-looking
medical page.

## Choices

- **Archived records stay out** exactly as each list keeps them out: `archived_at is null` on visits, vaccinations and
  prescriptions; cancelled visits are left out, as the hub counts them. Blood tests, procedures and diets have no
  archive filter in their lists, so none here.
- **A hospital stay** is a `SendToHospital` placement (`t2`, choice A), drawn from its start; its `end_date` (set when
  the Return move closes it) is the end, and none means "still there". No start, no bar.
- **Treatments** are prescriptions, drawn as a point on their start date (the task lists them as points).
- **Scans** open the picture itself (`/api/photos/<file>`, new tab). **Reports**: a visit's report pages are private
  (the visit list shows only a count), so a report opens through its appointment rather than as a point of its own.
- **Where Open goes**: appointment, prescription and diet to their own pages; blood test and procedure to their list
  at that record's anchor (`#blood-test-<id>`, `#procedure-<id>`, the latter id added to `ProcedureList`);
  vaccinations to their list; a hospital stay to the housing history.
- **Zoom per layout**: on a computer Years/Months/Weeks are one column per year/month/week; on a phone Years is a row
  per month (as settled), Months a row per week, Weeks a row per day. The zoom is kept in the address (`?zoom=`) with
  `replaceState`, so Back from an opened record lands on the same view. Closing the day card leaves the scroll where
  it was and returns focus to the point that opened it.
- **Colour**: hospital red (the agreed `#redus` exception) always carries the word "Hospital" and its dates; every
  other point and bar carries its kind's word, so nothing depends on colour.
- **Reuse for t4**: `Timeline` (`src/components/timeline/Timeline.tsx`) and `TimelineItem` (`src/lib/timeline/types.ts`)
  are generic over the kind; the page is the only medical-specific piece. No switcher yet (t4).

## Found, not fixed

- **No card grants blood tests alone.** The brief asked for a proof with "only the blood-test card"; the narrowest
  card holding `medical.blood_tests` is `view_health_schedule` (blood tests and vaccinations, plus `resident.record`),
  so the proof used that.
