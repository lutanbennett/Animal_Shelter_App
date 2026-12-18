# One organisation record, with the clinic flagged: the design (`#orgcl`, plan only)

**The settled design is on `#orgcl` in `docs/backlog.md`; this file records how it was reached.**

> **Wrong document if you want the specification.** The design was finished with Lutan after this file was
> written, and the item carries it with his words. What follows is history, superseded shapes included.
> Only the item has: **one bill path** (a header with the gross, lines driven by type and summing to it, no
> separate delivery link); **a treatment line names the animal**, the visit optional, since some shelters never
> use appointments; **`is_clinic` stays separate from the Treatments kind**, to attach clinical records and
> filter every clinical picker; **what the migration must preserve** (the clinic page's six things, the doctor
> card's six actions, `doctor_clinics`); **which id wins** when a clinic and a supplier are one organisation;
> and **doctor-login scoping**, `current_clinic_resident_ids()`, which fails silently.

**Nothing is built.** No migration and no `src/` change. Measured on **dev** on 2026-12-12; production was not
read. The shape (one organisation row carrying `is_clinic`, a small sub table, "clinics reads flagged rows,
suppliers reads all") is Lutan's, settled 2026-12-12, and is not reopened here. **The single table keeps the
name `suppliers`** (see the end).

This is not the contacts/suppliers overlap, which `0348` closed (`#xkfsv`).

## What the database actually says today (dev)

`suppliers_select_perm` asks `stock.delivery`, `stock.purchasing`, `bills.general`, `bills.utilities`,
`maintenance.bills`, `friends.manage`, `friends.view`, `contacts.directory` (read), `merch.manage` (read).
`suppliers_update_perm` asks `contacts.directory` or `merch.manage`. Insert asks `suppliers.directory`.
There is no delete policy. So `#sdcrd` is confirmed: **`suppliers.directory` neither reads nor edits a supplier.**

`clinics` select asks `clinics.list` (read); insert, update and delete ask `clinics.list` (edit).
`clinics.list` is granted by the cards `contacts` (edit), `view_contacts` and `view_medical` (read).

## Production, as the planner read it on 2026-12-12

Two read-only checks, committed with this follow-up: `clinic-visit-costs` (prints money; keep its output out
of the repo) and `clinic-visit-doctors` (counts). Production holds **6 clinics** and 97 visits; 6 visits carry a
cost; no general bill of kind `vet_appointment` exists yet. Only Novel has doctors on file (2), and only 5 of
its 38 visits name one, so **a doctor cannot be used to work out a clinic**. 22 visits sit on "LCA Onsite blood
work", none naming a doctor, even as text.

## Who provided the care and where it happened are two facts

Lutan, 2026-12-12: *"The on-site visits are carried out by volunteers from clinics so they should be attached to
the clinics."* So "LCA Onsite blood work" is **not an organisation**: it is a place standing in for a clinic,
because a visit has nowhere to say where it happened.

**This is its own item, `#cvopt`:** a visit's clinic becomes optional, `clinic_visits.on_site` is added, and a
check requires `clinic_id is not null or on_site` (both blank is refused). The 22 old visits get no clinic and
the tick, and the planner deletes the placeholder clinic on production afterwards. Nothing about them is left
to decide here. A null `clinic_id` skips the composite key, so `#cvopt` and this design do not collide.

## 1. The un-tick rule

**Chosen: the composite foreign key, with a generated column, and no trigger for this rule.**

```sql
alter table suppliers add column is_clinic boolean not null default false;
create unique index on suppliers (id, shelter_id, is_clinic);
-- on every clinical child
alter table <child> add column clinic_flag boolean not null generated always as (true) stored;
alter table <child> add foreign key (clinic_id, shelter_id, clinic_flag) references suppliers (id, shelter_id, is_clinic);
```

The children are the **three** tables that reference `clinics` today: `clinic_visits`, `doctor_clinics` and
**`bulk_appointments`** (the brief and the item did not list it). `doctors` has no clinic column since `0172`;
it reaches a clinic only through `doctor_clinics`.

Tested on dev in a rolled-back block with temporary tables: un-tick with a record **refused**, un-tick with none
allowed, a record at an unflagged row refused, a row of another shelter refused, writing `false` into the
generated column refused.

- A generated column beats "boolean plus a check": nothing can write `false`, and no insert or RPC changes.
- Carrying `shelter_id` also refuses a visit pointing at another shelter's organisation, which today's plain
  `clinic_id` key does not. Dev holds no such row.
- **Deeper records are covered.** `prescriptions`, `procedures`, `blood_tests` and `weight` reference only
  `clinic_visits` (checked in `pg_constraint`); one with no visit names no clinic at all. Archived visits are
  still rows, so they also block the un-tick.
- Every table that reaches a clinic, by foreign key: `clinic_visits`, `doctor_clinics`, `bulk_appointments`
  (direct); `prescriptions`, `procedures`, `blood_tests`, `weight` (through a visit); `prescription_rounds`
  (through a prescription). `clinic_visit_id` is nullable on lab results and procedures, so one can exist with no
  visit; today it then names no clinic.
- **Lutan's rule covers clinical records not linked through a visit**, so a later table that names an
  organisation directly must not escape. The schema half adds a read-only check, run in CI against the
  migrations or on the database: **every foreign key to `suppliers` either carries `clinic_flag` or is on a written
  list of supplier-side tables.**
- A doctor link blocks the un-tick too, even one marked left. That is intended: it is history.
- The sub table deliberately does **not** carry the flag: its details are not a clinical record.

## 2. The sub table and the field mapping

`supplier_clinic_details (supplier_id primary key, shelter_id, labels jsonb, name_th text, notes text)`, keyed to
`suppliers (id, shelter_id)`, `on delete cascade`.

| `clinics` | Goes to | Note |
| --- | --- | --- |
| `id` | `suppliers.id` | Unmatched clinic: **same uuid**, so links and `/clinics/<id>` survive. Matched: children repointed to the supplier's id; the old id is gone. |
| `shelter_id` | `suppliers.shelter_id` | Must be equal on a match. |
| `name` | `suppliers.name` | On a match only one name survives. **The other spelling is LOST** unless he keeps it. |
| `name_th`, `labels` | sub table | `clinic_name` no longer exists (`0172` folded it into `name`). A Thai name is not really clinic-only; it sits here because he asked for it, and can move up later. The `aa_labels_sync` trigger and label registry move with it. |
| `contact_info` | `phone`, `map_url`, `address`, else sub table `notes` | Free text, the same things as the supplier's columns under one name. Split **by hand** on the mapping file; never parsed. Where the supplier already has a different value, both are kept, the clinic's in the sub table notes. |
| `notes` | sub table `notes` | **Not** merged into `suppliers.notes`: every billing and stock card reads that. |
| `created_at` | dropped on a match | The supplier's is kept. |

Supplier-only and unchanged: `email`, `line_id`, `messenger_id`, `whatsapp`, `archived_*`, `delivery_method`.

Keyed by table name and row id, so re-keyed by the switch migration or **silently lost**: `translations`,
`translation_queue`, `label_sources`, `translatable_fields`/`translatable_labels`. Function bodies naming
`clinics` to rewrite: `current_clinic_resident_ids`, `schedule_bulk_appointments`, `merge_doctors`,
`weigh_first_visits`, `clinic_visits_calendar_dirty`, `clinic_visits_link_doctor`, `trial_wipe_kept_tables`
(and the export and tenancy catalogues in `scripts/lib/`).

## 3. Row rules

`#sdcrd` should land first, on its own; these policies are written on top of it.

```sql
-- select
using (
  has_permission('suppliers.directory','read')          -- added by #sdcrd
  or has_permission('stock.delivery') or has_permission('stock.purchasing')
  or has_permission('bills.general') or has_permission('bills.utilities')
  or has_permission('maintenance.bills')
  or has_permission('friends.manage') or has_permission('friends.view')
  or has_permission('contacts.directory','read') or has_permission('merch.manage','read')
  or (is_clinic and has_permission('clinics.list','read'))
)
-- insert
with check (has_permission('suppliers.directory') or (is_clinic and has_permission('clinics.list')))
-- update (using and with check)
(has_permission('suppliers.directory') or has_permission('merch.manage') or has_permission('contacts.directory')
 or (is_clinic and has_permission('clinics.list')))
-- delete: no policy, as suppliers today
```

The sub table: select asks `clinics.list` (read) or `suppliers.directory` (read); writes ask `clinics.list` or
`suppliers.directory`. The existing restrictive `shelter_scope_*` policies and `definer_all` carry over.
Whether `contacts.directory` stays on suppliers at all is `#sdcrd`'s question.

**A column guard is needed, as a trigger.** Row rules cannot limit columns, and a `clinics.list` editor would
otherwise change `archived_*` or `delivery_method` on a paid organisation. The trigger refuses those, and
`is_clinic`, to a caller holding neither `suppliers.directory` nor `merch.manage`.

**Removing a clinic.** Today `clinics.list` can delete a clinic with no visits. After the change: an RPC asking
`clinics.list` that only sets `is_clinic = false`; the composite keys refuse it if any record exists. The
organisation stays, for a suppliers-card holder to archive. An archived organisation must also drop out of the
clinic pickers, which have no notion of archive today.

**What each card sees that it could not before**

- **Every supplier-side card** (`suppliers`, stock delivery and purchasing, the bills cards, maintenance bills,
  friends, merch) now sees clinics that are not suppliers, in lists and pickers: name, contact details, not
  clinic notes. This follows from "suppliers reads all".
- **`view_medical`** (the one clinic card without `contacts.directory`) sees, on flagged rows only, the
  supplier side: email, Line and the rest, organisation notes, delivery method, archive state.
- **`contacts` / `view_contacts`**: already read every supplier; no new rows.
- **`contacts`** can now edit a flagged organisation's details (already could through `contacts.directory`).
- No clinic card sees unflagged rows, branches, kinds or bills.

Whether the supplier-side columns matter to `view_medical` is a judgement; if they do, the clinics side reads a
view with fewer columns instead of the table. The design recommends the plain row rule.

## 4. The pairing

**Production's six clinics: only one (Novel) matches its supplier's spelling exactly.** That is the case against
matching by name, measured. One (LCA Onsite) is not an organisation and is handled by `#cvopt`; the other four are unsure.

A mapping file in the gitignored `.local/` (real names, public repo). Dev holds 5 clinics and only test
suppliers, so dev alone pairs nothing; candidates were taken by hand from the production supplier sheet of
2026-12-11. Counts: **6 clinics: 1 same** (stated by Lutan), **4 unsure**, **1 not an organisation**.

**No name is matched by code, and no name goes into a migration.** A script loads his answers into a mapping
table `(clinic_id, org_id or null)`; the switch migration refuses to run while any `clinics` row has no entry.
Null means "new record, same id". The unique name index then refuses a "new record" whose name collides with a
supplier, which is the right failure. Production's clinic list must be exported before he fills it in.

## Order of building

1. `#sdcrd` (the policy repair).
2. `#cvopt`, so the placeholder clinic is gone before the pairing is loaded.
3. Additive: `is_clinic`, the unique index, the sub table. Harmless to today's app.
4. **The switch**: mapping table, copy, repoint, re-key, functions, a read-only `clinics` compatibility view as
   in `0172`. It breaks today's clinic writes, so it merges and releases **with** the app half, not days ahead
   (the dev database is shared). This is the risky step and wants a rehearsal on UAT.
5. Drop the old table and view a release later.

For a matched clinic the repoint order matters: `clinic_visits_doctor_fk` points at
`doctor_clinics (clinic_id, doctor_id)`, so add the new links, move visits and bulk appointments, then delete
the old links.

## 5. The invoice's homes: not designed here

**SUPERSEDED 2026-12-12**, everything this section proposed, including `bill_visit_lines`, before any of it was
built. Lutan, relayed by the planner: *"I think we need to drop this whole delivery link, it's confusing / just
have one path for bills"*. A vet-only lines table would be a second splitting mechanism. The one-path question
is with him and unanswered, and **no replacement is designed here**.

Still true whatever he decides: money on a visit and money on a bill are separate, nothing links them, and the
six visits carrying a cost should be reconciled before clinic bills and visit costs can both count one invoice.

<details><summary>The superseded proposal, kept for the trail</summary>

> A general bill (`general_bills.amount`, the Bills figures and charts), **`clinic_visits.cost`** (`0053`, typed
> from the invoice, totalled per clinic on the clinic pages) and a bill photo on a visit. The first two are real
> money, and **nothing links them or notices the same invoice in both**.
>
> **Settled by Lutan, 2026-12-12:** *"yes it should always be a bill"*, and *"vet invoices are always by animal,
> if they take three animals they will get three bills"*.
>
> Then, the same day, on the case the first answer did not cover: *"and if it was a vet that gave all animals in one
> bill then the bill record needs to hold cost by resident"*. **One bill per animal is the normal case, not the only
> one.**
>
> - Money is always a general bill. `clinic_visits.cost` stops being entered and is kept read-only as history;
>   the clinic pages total the linked bill lines; a photo stays a photo.
> - **The link is a lines table that carries the amount:**
>   `bill_visit_lines (id, shelter_id, bill_id, clinic_visit_id, amount numeric(12,2) > 0, unique (bill_id,
>   clinic_visit_id))`. One line for the whole bill in the ordinary case; one per animal when a vet bills several
>   together; several bills may name one visit. The shape follows `donation_lines` (`0168`), with both foreign keys
>   carrying `shelter_id` as `supplier_kinds` does. Amounts are shares of the gross `amount`, VAT included.
> - **Lines must sum to the bill. Recommended: a deferred constraint trigger** on the lines (insert, update, delete)
>   and on a change of `general_bills.amount`: a bill with any line must equal the sum of its lines at commit; a
>   bill with none is left alone (most bills are not clinical). A check constraint cannot span rows, and a check
>   script only finds the fault afterwards. Because the app cannot hold a transaction open across requests, the
>   lines are saved by one function that replaces a bill's lines together, asking `bills.general`.
> - **The line names the visit, not the resident.** A second `resident_id` could disagree with the visit's. An
>   animal billed with no visit on record gets its visit recorded first: the bill is evidence that it happened, and
>   `#cvopt` lets it have no clinic if on-site. This rests on every billed animal being a resident with a visit;
>   if the shelter is billed for care that is no visit at all, this needs revisiting.
> - **Who sees the money.** Clinic pages show cost to `medical.visits` readers, who cannot read `general_bills`
>   (`bills.general`). So lines are readable by `bills.general` or `medical.visits` (read), and writable by
>   `bills.general`. A voided bill's lines must not be totalled, and a clinic reader cannot see the void: the
>   total comes from a function that asks the same two activities and leaves voided bills out. This lets clinic
>   readers see each visit's share, and nothing else of the bill.
> - Not enforced: that the bill's supplier is the visit's clinic. A bill reaches a supplier only through its
>   account, when it has one.
>
> Superseded, kept for the trail:
>
> - ~~A join table `clinic_visit_bills (visit, bill)`, many to many, because one invoice covers several animals;
>   per-animal cost is lost unless the join carries an optional amount.~~ **SUPERSEDED 2026-12-12** by
>   `bill_visit_lines`, where the amount is required.
> - ~~A nullable `general_bills.clinic_visit_id`: a bill belongs to at most one visit, and no invoice is ever split
>   across animals (*"vet invoices are always by animal, if they take three animals they will get three
>   bills"*).~~ **SUPERSEDED 2026-12-12** by the second quote above: it cannot express one bill for several animals.
>
> - **Timing:** reconcile the six existing cost rows by hand (find or enter the bill and give it its line) **before** the
>   imported clinic bills are filed as vet appointments, or both sets count the same spend.

</details>

## Finding: who can see what a visit cost (the system as it stands, 2026-12-12)

This stands apart from any design.

- **A login holding `medical.visits` (read) and not `bills.general` cannot read `general_bills`** (policy on dev
  and `0520`).
- **Not a fault today.** The visit page, the resident's visit list and the clinic page show
  `clinic_visits.cost`, and none of them reads a bill. It bites the moment visit money moves to bills: those
  readers would lose the figure unless the new shape gives it to them deliberately.
- **The two sets of money already meet in one total.** `expense_report()` (`0520`, asks `reports.expenses`) adds
  `clinic_visits.cost` to the bill tables. An invoice typed on a visit **and** entered as a bill of any kind is
  counted twice on the expenses page today. The cashflow forecast and the dashboard also read visit costs.
  Whether any production invoice is in both was **not established**: no bill is filed as a vet appointment, but
  clinic vendors' invoices filed under another kind would double all the same.
- **Suggested for the planner to file:** check the six costed visits against the loaded bills for an invoice
  counted twice. It does not wait on the one-path question.

## The table's name: closed

It stays `suppliers`. Settled with Lutan on 2026-12-12 and **not to be re-opened**: it was a preference, not a
problem. The screens keep their own words, Suppliers and Clinics being two views of one list, and nothing in
the design depends on the name.

## Specification for the switch (written 2026-12-18, after the additive step, `0563`)

**What `0563` landed:** `suppliers.is_clinic` (false everywhere), `suppliers_id_shelter_clinic_key (id, shelter_id,
is_clinic)`, `supplier_clinic_details` (own policies, per-shelter scoping, audit trigger), and the read-only check
`supplier-fk-flag` (`node scripts/check-production.mjs supplier-fk-flag [--env test]`; not run by CI). Harness:
`supabase/harness/organisation_clinic_flag.sql`. Nothing reads any of it.

The next stream is **one migration plus the app half, merged and released together**, rehearsed on UAT. `#orgcl` t2 (the pairing)
was settled on 2026-12-18: all four unsure clinics are the same organisation as their look-alike supplier. Line numbers were read on 2026-12-18; re-grep before relying on them.

### The migration, in this order

1. **Mapping table** `(clinic_id, org_id null = new row, same id)`, loaded by script from the gitignored pairing file.
   No organisation name in any committed file. Refuse to run while any `clinics` row has no entry.
2. **Copy** as section 2's table: unmatched clinics become `suppliers` rows with the same id and `is_clinic`; matched
   ones set `is_clinic` on the supplier; `name_th`, `labels`, `notes` go to `supplier_clinic_details`. `contact_info` is
   split by hand on the mapping file.
3. **Repoint**, each with `clinic_flag boolean not null generated always as (true) stored` and
   `foreign key (clinic_id, shelter_id, clinic_flag) references suppliers (id, shelter_id, is_clinic)`, dropping
   `clinic_visits_clinic_id_fkey`, `bulk_appointments_clinic_id_fkey`, `doctor_clinics_clinic_id_fkey`:
   `clinic_visits`, `doctor_clinics`, `bulk_appointments`. For a matched clinic: add the new `doctor_clinics` rows
   first, move visits and bulk appointments (`clinic_visits_doctor_fk` points at `doctor_clinics (clinic_id,
   doctor_id)`), then delete the old links. `clinic_visits_clinic_or_on_site` stays; a null `clinic_id` skips the key.
4. **Translations and labels:** re-key rows stored by table name and row id (`translations`, `translation_queue`,
   `label_sources`, `translatable_fields`/`translatable_labels`) from `clinics` to the sub table, whose row is named by
   `supplier_clinic_details.id` or `supplier_id` (decide from how `0506` and `0293` key them). Move the `aa_labels_sync`
   and `clinics_label_sources` triggers. Remove the `supplier_clinic_details.name_th` line from `DELIBERATE` (`scripts/check-translations-unlisted.mjs`), and drop `clinics` from `worker/uat-refresh-plan.mjs` when the table goes. The name lists: `0506_labels_jsonb.sql:65`, `0389_...:22`,
   `0485_trial_sample_wipe_press.sql:44` (`trial_wipe_kept_tables`).
5. **Functions** reading `clinics`/`doctor_clinics`/`bulk_appointments` (dev `pg_proc`, 2026-12-18):
   `bill_visit_picker`, `clinic_visits_link_doctor` (`0389:192`), `doctors_sync_link_keys`, `merge_doctors`
   (`0178:620`), `schedule_bulk_appointments` (`0524:35`), `weigh_first_visits` (`0207:73`). Also check
   `current_clinic_resident_ids` (`0172:273`, doctor-login scoping: it fails silently) and `clinic_visits_calendar_dirty`
   (`0207:35`). No view named `clinics` at dev today.
6. **Read-only `clinics` compatibility view** as `0172` did.
7. **Rows:** replace the `suppliers` select, insert and update policies with section 3's (`is_clinic and
   has_permission('clinics.list')`), starting from the **live** definitions (`0551` for select, `0537` for update), not
   section 3's older list. Add section 3's **column guard trigger** (`archived_*`, `delivery_method`, `is_clinic`
   refused to a caller holding neither `suppliers.directory` nor `merch.manage`). Add the remove-a-clinic RPC (asks
   `clinics.list`, only sets `is_clinic = false`).
8. Keep `supplier-fk-flag` green: the three children now pass by carrying `clinic_flag`.
9. **`#orgcl` t7** ("Is vet", a separate field, ticked by default when a clinic is set up) is its own field, not `is_clinic`.

### The app half

Read and write `suppliers` filtered to `is_clinic` (details embedded from `supplier_clinic_details`); archived
organisations drop out of every clinic picker.

- `from("clinics")`: `src/app/clinics/page.tsx:32`, `src/app/clinics/[id]/page.tsx:34`,
  `src/app/management/clinics/page.tsx:16`, `src/app/management/clinics/actions.ts:54,77,81,114` (insert, label read,
  update, delete becomes the RPC), `src/app/management/clinics/[id]/doctors/page.tsx:39`,
  `src/app/clinic-visits/new/page.tsx:36`, `src/app/clinic-visits/[id]/edit/page.tsx:37`,
  `src/app/medical/triage/[id]/page.tsx:28`, `src/app/admin/security/page.tsx:39`, `src/lib/assistant/data.ts:139`,
  `src/lib/clinics/calendar-import.ts:50,99`.
- Embeds `clinics(...)` (they follow the foreign key, so they break at the repoint):
  `src/app/admin/security/page.tsx:44`, `src/app/assistant/lookups.ts:346,512`, `src/app/clinic-visits/[id]/page.tsx:53`,
  `src/app/management/clinics/[id]/doctors/page.tsx:49`, `src/app/medical/triage/actions.ts:74`,
  `src/app/residents/[id]/hospital/page.tsx:77`, `src/app/residents/[id]/[section]/sections/clinic-visits.tsx:24,75`,
  `src/lib/archive/resident-record.ts:403`, `src/lib/clinics/calendar-poll.ts:69`,
  `src/lib/clinics/calendar-sync.ts:109`, `src/lib/clinics/shelter-visits.ts:39`, `src/lib/residents/export.ts:150`,
  `src/lib/status/calendar-changes.ts:17`.
- `doctor_clinics` queries (table unchanged, but check ids): `src/app/management/clinics/[id]/doctors/actions.ts`,
  `src/app/clinics/[id]/page.tsx:71`, `src/app/admin/security/actions.ts:591`, `src/lib/clinics/doctors.ts:20`.
- Translation surfaces: `src/lib/translations/labels.ts:99`.
- Audit listing: `supplier_clinic_details` moves from `AUDIT_TABLES_NOT_LISTED` to the listed tables with en/th labels
  (`src/lib/audit/recent-changes.ts`).
- Scripts: `scripts/upload-blood-work.mjs:358,372,417,432,448,626,629`, `scripts/lib/visit-report-file.mjs` and the
  `check-doctor*`/`check-clinics*` scripts.
