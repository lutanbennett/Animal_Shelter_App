# One organisation record, with the clinic flagged: the design (`#orgcl`, plan only)

**Nothing is built.** No migration and no `src/` change. Measured on **dev** on 2026-12-12; production was not
read. The shape (one organisation row carrying `is_clinic`, a small sub table, "clinics reads flagged rows,
suppliers reads all") is Lutan's, settled 2026-12-12, and is not reopened here. The table is called **`<org>`**
below: its name is the one open question.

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

- **Add `clinic_visits.on_site boolean not null default false`.** `clinic_id` stays the organisation that gave
  the care. A new on-site visit names the volunteer's clinic and ticks on-site.
- **Not `premises`.** It lists the places bills are for. It would answer "which of our sites", which nobody has
  asked; a `premises_id` can be added later if they do.
- **The 22 old visits cannot be re-pointed from the data**, and nothing infers it. Recommended: **no clinic,
  marked on-site**, and the placeholder clinic row goes. `clinic_visits.clinic_id` is already nullable, a null
  skips the composite key, and "clinic not recorded" is true. The others: a person says which clinic each
  was (22 recollections going back months), or the placeholder stays as an organisation (untrue). The screens
  must show a visit with no clinic properly; check that in the app half.

## 1. The un-tick rule

**Chosen: the composite foreign key, with a generated column, and no trigger for this rule.**

```sql
alter table <org> add column is_clinic boolean not null default false;
create unique index on <org> (id, shelter_id, is_clinic);
-- on every clinical child
alter table <child> add column clinic_flag boolean not null generated always as (true) stored;
alter table <child> add foreign key (clinic_id, shelter_id, clinic_flag) references <org> (id, shelter_id, is_clinic);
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
  migrations or on the database: **every foreign key to `<org>` either carries `clinic_flag` or is on a written
  list of supplier-side tables.**
- A doctor link blocks the un-tick too, even one marked left. That is intended: it is history.
- The sub table deliberately does **not** carry the flag: its details are not a clinical record.

## 2. The sub table and the field mapping

`<org>_clinic_details (org_id primary key, shelter_id, labels jsonb, name_th text, notes text)`, keyed to
`<org> (id, shelter_id)`, `on delete cascade`.

| `clinics` | Goes to | Note |
| --- | --- | --- |
| `id` | `<org>.id` | Unmatched clinic: **same uuid**, so links and `/clinics/<id>` survive. Matched: children repointed to the supplier's id; the old id is gone. |
| `shelter_id` | `<org>.shelter_id` | Must be equal on a match. |
| `name` | `<org>.name` | On a match only one name survives. **The other spelling is LOST** unless he keeps it. |
| `name_th`, `labels` | sub table | `clinic_name` no longer exists (`0172` folded it into `name`). A Thai name is not really clinic-only; it sits here because he asked for it, and can move up later. The `aa_labels_sync` trigger and label registry move with it. |
| `contact_info` | `phone`, `map_url`, `address`, else sub table `notes` | Free text, the same things as the supplier's columns under one name. Split **by hand** on the mapping file; never parsed. Where the supplier already has a different value, both are kept, the clinic's in the sub table notes. |
| `notes` | sub table `notes` | **Not** merged into `<org>.notes`: every billing and stock card reads that. |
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
matching by name, measured. One (LCA Onsite) is not an organisation; the other four are unsure.

A mapping file in the gitignored `.local/` (real names, public repo). Dev holds 5 clinics and only test
suppliers, so dev alone pairs nothing; candidates were taken by hand from the production supplier sheet of
2026-12-11. Counts: **6 clinics: 1 same** (stated by Lutan), **4 unsure**, **1 not an organisation**.

**No name is matched by code, and no name goes into a migration.** A script loads his answers into a mapping
table `(clinic_id, org_id or null)`; the switch migration refuses to run while any `clinics` row has no entry.
Null means "new record, same id". The unique name index then refuses a "new record" whose name collides with a
supplier, which is the right failure. Production's clinic list must be exported before he fills it in.

## Order of building

1. `#sdcrd` (the policy repair).
2. Additive: `is_clinic`, the unique index, the sub table. Harmless to today's app.
3. **The switch**: mapping table, copy, repoint, re-key, functions, a read-only `clinics` compatibility view as
   in `0172`. It breaks today's clinic writes, so it merges and releases **with** the app half, not days ahead
   (the dev database is shared). This is the risky step and wants a rehearsal on UAT.
4. Drop the old table and view a release later.

For a matched clinic the repoint order matters: `clinic_visits_doctor_fk` points at
`doctor_clinics (clinic_id, doctor_id)`, so add the new links, move visits and bulk appointments, then delete
the old links.

## 5. The invoice's three homes (a view, not built)

A general bill (`general_bills.amount`, the Bills figures and charts), **`clinic_visits.cost`** (`0053`, typed
from the invoice, totalled per clinic on the clinic pages) and a bill photo on a visit. The first two are real
money, and **nothing links them or notices the same invoice in both**.

Recommended: **money is always a bill.** A visit names the bills that paid for it through
`clinic_visit_bills (visit, bill)`, many to many, because one invoice covers several animals. The clinic pages
then total the linked bills; `cost` stops being entered and is kept read-only as history. A photo stays a photo.
The existing reconciliation is six visits, done by hand: find or enter the bill and link it. **Do it before the
clinic vendors' imported bills are filed as vet appointments**, after which both sets would count the same
spend. A visit's share of a shared invoice is not recorded by a join table; per-animal cost is lost unless the
join carries an optional amount, to be settled when it is built.

## Open, and his: the table's name

`organisations` (recommended: his own word, true of a clinic never paid), `businesses`, or keep `suppliers`
(cheapest, and wrong for an unpaid clinic).
