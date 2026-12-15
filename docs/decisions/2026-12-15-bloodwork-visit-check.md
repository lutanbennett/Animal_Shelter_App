# 2026-12-15: Could a blood work report create its own on-site visit? (#obvst t1, feasibility only)

Read-only. No product code, no schema. Dev was touched once, by a call that rolled itself back.

**Step zero:** not already built. The loader's rule is still "plan carries no visit" and its create path still demands a clinic.

## The four answers

1. **Does the loader accept a visit with no clinic, on site, with a doctor's name?**
   - **The loader as written: no.** There is no HTTP endpoint. `scripts/upload-blood-work.mjs` writes SQL through the Management API.
   - Line 444 refuses a create with no clinic (`visit.create.clinic must be a clinic id`).
   - The insert at lines 450-453 names neither `on_site` nor `doctor_name`.
   - **The database: yes.** A dev probe in a `begin ... rollback` block, with the insert raising an exception so nothing persisted, accepted `clinic_id null, on_site true, doctor_name 'Dr Probe'`.
   - The same insert with `on_site false` was refused by `clinic_visits_clinic_or_on_site`, so the half-state cannot be written.
   - So the change is the script and its plan shape, nothing else.
2. **Can a doctor's name be read off a real report?** **Not established.** The reports are on Google Drive and I did not open them from this worktree.
   - The loader's read shape (`scripts/lib/lab-report-read.mjs`) has no doctor field at all. Today nothing extracts one.
   - Treat the name as **asked for**, not extracted, until someone samples a handful and counts how many name a vet.
3. **What stops a phantom visit?** Nothing distinguishes "drawn at the shelter" from "nobody typed the visit".
   - A report with no visit on its days proves neither.
   - The only honest signal is the report itself showing an on-site draw, such as a collection site or collector. Whether reports carry one is part of the unsampled question in (2).
   - Without that signal, creating a visit asserts something the data does not show.
4. **Which card?** The app's create asks **`visit.book`**: the `clinic_visits_insert_perm` policy (0264:153) and `src/app/clinic-visits/new/actions.ts:35`.
   - The loader asks no card. The Management API bypasses row security, and `--as <email>` only sets `created_by`.
   - Moving the create into the app's door would make the card apply.

## Options (one word each)

- **Leave:** keep the rule. Loaded tests carry no visit. Cost: none. Loses the on-site record.
- **Ask:** widen `create` to accept `on_site` and `doctor_name`, and let the skill offer it only when the user asks. This is a small script change, and the rule gets changed deliberately, with this file as the reason.
- **Detect:** create automatically, but only when the report shows an on-site draw. Needs the sample from (2) first.
- **Door:** do **Ask** or **Detect** through the app's own create rather than raw SQL, so `visit.book` applies and the loader gains no write path of its own (the document-first rule).

**Recommendation: Ask now, Detect after a sample, Door when the app gains a document-reading route.** Do not create visits by default.

## Bearing on t2

- A blood-work-created visit would have no clinic. The bill side must decide whether it attaches its cost to that visit or makes its own.
- Matching on the draw date and the day before is unchanged, and the loader already asks when more than one visit fits.
