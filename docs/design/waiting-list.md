# What counts as waiting (#ntmch t1, first half)

Written 2027-01-02. No app code and no migration. The design for the one kind with nowhere to wait is `unplaced-documents.md`.

**Waiting** means: something is recorded or held, and a link it should have is not there yet. This is wider than Awaiting a document (`records_awaiting_document`, 0577, 0687), which only lists records with no file.

## How to read the counts

**Dev, shelter `lanna`, 2027-01-02 11:01 UTC.** Dev holds test data, so these prove the query runs and say nothing about the shelter's real backlog. The queries ran read-only through the Management API, which sends no login, so row-level security did not apply: they prove nothing about what a card can see. The card limits below are read from the policies in dev's `pg_policies`.

In the app each query runs as the signed-in login (`security_invoker`), so the shelter scope and the cards apply by themselves. The queries below leave `shelter_id` out for that reason; anything run with the service role or the Management API must add it.

| Kind | Waiting for | Dev count |
|---|---|---|
| A1. Bank slip in the bills inbox | a bill | 4 |
| A2. Other receipt in the bills inbox | to be made into a bill | 59 |
| B. Vet bill | an animal or an appointment | 0 |
| C. Completed appointment | a bill | 14 |
| D. Blood test | a bill (through its visit) | 41 (all 41 have no visit at all) |
| E1. Medical email or file | to be filed | 10 |
| E2. File added through Add a file | to be filed | 24 |
| E3. File held while Drive is disconnected | filing, by itself, on reconnect | 0 |
| E4. Slips and charge lists in private files on the development PC | anywhere to go | not counted (not read, on purpose) |

## A. Bank slips with no bill

`bills_inbox`: `is_slip`, `bill_id`, `rejected_at`, `slip_payee`, `amount`, `bill_date` (0189, 0574).

```sql
select id, bill_date, amount, slip_payee from bills_inbox
where is_slip and bill_id is null and rejected_at is null;
-- A2: the same with "not is_slip"
```

**Cards.** `bills` or `correct_bills` (`bills.all`) see every card. `record_bill` or `medical_triage` (`bills.record`) see only the ones that login took.

A slip never becomes a bill by itself (0574). A person may make one from it (0582).

## B. Vet bills with no animal or appointment

A vet line is one whose kind has `bill_kinds.behaviour = 'visit'`. It is placed by `bill_lines.clinic_visit_id` or `bill_lines.resident_id`. A bill waits when it has a vet line and none of its lines names either.

```sql
select b.id, b.bill_date, b.amount, b.supplier_id from bills b
where b.voided_at is null
  and exists (select 1 from bill_lines l join bill_kinds k on k.id = l.kind_id
              where l.bill_id = b.id and k.behaviour = 'visit')
  and not exists (select 1 from bill_lines l
                  where l.bill_id = b.id and (l.clinic_visit_id is not null or l.resident_id is not null));
```

Other kinds of bill (food, electricity) need no animal and are not waiting. A bill with one line placed and another not is left out; whether to list single lines is for t2, once there are real suggestions to judge.

**Cards.** `bills`, `correct_bills` (`bills.all`). Animal names also need a card granting `resident.record`.

## C. Completed appointments with no bill

`clinic_visits.status = 'completed'`, `archived_at is null`, and no line of a standing bill names the visit.

```sql
select v.id, v.appointment_date, v.resident_id, v.clinic_id, v.on_site from clinic_visits v
where v.status = 'completed' and v.archived_at is null
  and not exists (select 1 from bill_lines l join bills b on b.id = l.bill_id and b.voided_at is null
                  where l.clinic_visit_id = v.id);
```

Some visits are free (a volunteer vet on site, `on_site`), so a row is a question, not a fault. An invoice picture attached to the visit with no bill record still counts as waiting (dev: 0 such).

**Cards.** Needs **both** a card reading visits (`view_medical`, `dashboard`, `medical_records`, `record_vet_care`, `book_clinic_visits`, `medical_triage`) **and** one reading bills (`bills`, `correct_bills`).

**The trap:** `bill_lines` is read by `bills.all` only. In a `security_invoker` view, a login holding visits but not bills would see **every** visit as unbilled. The view must return no C or D rows unless `has_permission('bills.all')`.

## D. Blood tests with no bill

A blood test has no link to a bill of its own; it reaches one through `blood_tests.clinic_visit_id`.

```sql
select t.id, t.date, t.resident_id, t.clinic_visit_id from blood_tests t
where not exists (select 1 from bill_lines l join bills b on b.id = l.bill_id and b.voided_at is null
                  where l.clinic_visit_id = t.clinic_visit_id);
```

Two different waits hide here: no visit (match the test to a visit first) and a visit with no bill (the same gap as C, so show it once).

**Cards.** A card granting `medical.blood_tests` at read (`view_medical`, `view_health_schedule`, `medical_records`, `record_vet_care`, `medical_triage`) **and** `bills`/`correct_bills`. Same trap as C.

## E. Documents nobody could place

Four places already hold some of these. None holds a document that covers several animals or visits.

```sql
-- E1 (medical_inbox, 0545)
select id from medical_inbox where filed_at is null and set_aside_at is null;
-- E2 (document_uploads, 0479)
select id from document_uploads where record_id is null and discarded_at is null;
-- E3 (held_files, 0561)
select id from held_files where filed_at is null;
```

| Place | Who reads it |
|---|---|
| `medical_inbox` | `medical_triage` (`medical.triage`); Admin |
| `document_uploads` | the card for the type the person chose (0479, restated since) |
| `held_files` | no login; Admin sees a count only. It files itself on reconnect, so it is not a list to work through |

**E4, the private files.** They were not opened. By kind, as the backlog describes them: bank payment slips that matched no bill, and vet clinics' charge lists (a list of visits and prices that is not an invoice and often covers several animals). Slips have a home already (A1). Charge lists have none.
