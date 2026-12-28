# A vet and clinic screen that works across shelters: the design

`#vtmod` t1 wrote this as a recommendation. **Lutan answered it on 2026-12-27 and 2026-12-28 (below); those answers outrank
anything further down that disagrees, and the disagreeing passages are marked SUPERSEDED in place.**

## What Lutan decided

**Answered 2026-12-27:**

1. **The vet card shows only animals that have visited that vet's clinic** (question 1: A).
2. **The vet keeps seeing the animal until it is deceased, adopted or not. There is no 90 days.**
3. **A vet's prescription goes straight into the medicine rounds, with no approval.**
4. **Look only first; adding comes later.**
5. **No required two-step sign-in, same as ordinary staff.** Look at it again before vets can add records.
6. **An animal whose only visit was cancelled is not shown.**

**Decided 2026-12-28:** no shared clinic list and no matching of clinics across shelters. Lutan: *"I'm not keen to be
'maintaining' a shelter's supplier names and details"*. One list, not an area per clinic: *"just show the residents list as a
single list no matter which clinic it is, we could have a flag on each record showing which clinic it's from"*. Accepted with
it: when a doctor leaves a clinic, each shelter removes them itself.

**Built so far:** the database change in section 1 (`0651`, `#vtmod` t3): a doctor's login is unique per shelter.
And the vet card (`0652`, t4): `docs/decisions/2026-12-28-visiting-vet-card.md`.
Table facts below were read on the **dev** database on 2026-12-27, not production.

## The short version

- **A vet signs in once and sees one list: the animals that have visited their clinic, from every shelter that has let them in.**
- **This can be done entirely with cards. No new exception to the card rule is needed.** Each shelter gives the vet a role
  holding a new vet card, the same way it gives anyone else access. The vet screen then asks each of those shelters in turn
  and puts the answers in one list.
- **One thing must change in the database first:** today one login can be linked to only **one** doctor in the whole system,
  so a vet cannot be "the doctor" at two shelters.
- **Start with looking only.** Adding reports and prescriptions comes second.

## What exists today

- **Clinics** are rows in `suppliers` ticked `is_vet`, with extra details in `supplier_clinic_details`. **Doctors** are rows
  in `doctors`, joined to clinics by `doctor_clinics`. Visits are `clinic_visits`. **All of these carry `shelter_id`:** each
  shelter has its own copy, and nothing says two copies are the same place or person.
- **A doctor's login** is `doctors.user_id`, linked by a shelter's Admin in Settings → Security (`linkDoctor` in
  `src/app/admin/security/actions.ts`). The index `doctors_user_id_key` makes it unique across **all** shelters.
  **SUPERSEDED 2026-12-28 (`0651`):** it is now `doctors_shelter_user_id_key`, one doctor per login **per shelter**.
- **One login can already work at several shelters.** Its roles are kept per shelter (`user_roles.shelter_id`), and each
  request names one shelter (the `x-shelter-id` header). The database only returns that shelter's rows
  (`shelter_scope_*` policies). `my_shelters()` already works by asking one shelter at a time.
- **Permission** comes from `has_permission()` in the database and `can()` in `src/lib/permissions/can.ts`: cards, or Admin.
- **Medical cards today cover the whole shelter.** A login holding `view_medical` sees every animal's medical record there,
  not just the ones that visited its clinic.
- **Limiting a vet to their own clinic was built (`0108`, `0125`) and then removed (`0264`).** Why: the limit was switched on
  by a setting on the **role**, which broke the card rule. When role settings were removed it was left doing nothing, and
  was deleted (`2026-11-02-clinic-scope-inert.md`, `2026-11-04-clinic-scope-retired.md`). The idea was not found faulty.
  The design below switches it on by a **card**.

## 1. Recognising the same doctor and clinic across shelters

**Recommended**

- **The doctor is recognised by their sign-in.** One email, one login. Each shelter links its own doctor entry to that login.
  Nothing is matched by name.
- **The database change:** a login may be linked to one doctor **per shelter** instead of one in total.
- **The clinic does not need recognising for the first version.** The list is built from "clinics where this shelter says
  this doctor works", shelter by shelter. The screen shows the shelter beside every animal.

**Rejected**

- **A shared list of clinics and doctors for all shelters.** Shelters would share and could overwrite each other's records,
  and it means reworking how clinics, visits and bills are stored. It can be added later if a clinic wants one front page.
- **Matching on clinic or doctor name.** Two different people can share a name, and a wrong match shows a stranger's animals.

## 2. Must each shelter agree first?

**Recommended: yes, and the agreement is simply the shelter giving the vet access.** Its Admin adds the vet's email, gives
a role holding the vet card, and links the login to a doctor. No action, no access. The shelter can take it back at any time.
It never learns which other shelters the vet works with.

**Rejected:** automatic access when a visit is booked (a shelter's records would open to someone nobody chose); a separate
"agreements" table (a second thing that grants access, beside cards).

## 3. What the vet sees, and for how long

**Which animals:** those with a booked or completed visit at a clinic the doctor currently works at. A cancelled visit does
not count.

**What of each animal (recommended)**

| Shown | Not shown |
|---|---|
| Name, code, photo, species, breed, sex, age, size, colour, microchip, desexed | Bio and past story |
| Behaviour and temperament notes (so the vet knows who bites) | Adopters, foster carers, volunteers, contacts |
| All medical history: visits, prescriptions, blood tests, procedures, vaccinations, weight, diet | Money and bills |
| Medical photos and reports | Where the animal is kept, maintenance, everything else |

The whole medical history, including other clinics' entries, because half a history is unsafe to treat from. The database
cannot hide single columns of the animal record by permission alone, so the vet screen reads through its own function that
returns only the left-hand column.

**SUPERSEDED 2026-12-27: there is no 90 days. The vet sees the animal until it is deceased, adopted or not.**
~~How long (recommended): from booking until 90 days after the last visit. A new booking opens it again. See question 2.~~

~~**Rejected:** for ever~~ (SUPERSEDED 2026-12-27: that is what Lutan chose, ending at death). **Rejected:** only on the day of
the visit (a vet needs to write up results and follow up).

## 4. Look only, or add things?

**Recommended: two steps.**

1. **First, look only.** It is useful on its own and is the safe way to find out whether vets use it.
2. **Then, add** a report, a blood result, a procedure, a weight or a prescription **to a visit at their own clinic**. Never
   edit or delete what someone else wrote, and never touch the animal record itself. Every entry shows who added it.

Step 2: **a prescription added by a vet goes straight into the shelter's medicine rounds, with no approval** (decided
2026-12-27). Two-step sign-in is looked at again before step 2.

**Rejected:** full medical editing (today's `record_vet_care` card): it covers every animal at the shelter.

## 5. Who creates a vet's login, and who removes it?

**Recommended: each shelter's Admin, for their own shelter.** The first shelter creates the login; a later one adds the same
email, which the app already attaches to the existing login (`attachExistingLogin`).

**When a doctor leaves a clinic**, any of these stops the vet seeing that shelter's animals:

- marking the doctor as no longer at that clinic (the list is built from that link, so it empties at once);
- removing the vet's role or archiving their access in Settings → Security (this affects that shelter only).

**Each shelter has to do it for itself.** A clinic cannot remove its own leaver in this design. A login for a clinic
manager would need the shared clinic list rejected in section 1.

Because the doctor-to-clinic link decides which animals are shown, **changing it for a doctor who has a login must be
Admin only.** `0125` did this; the build must check that it still holds.

## 6. The card question

**Can a vet who works across shelters be governed entirely by cards? Yes.**

- **Two new activities**, for example `vet.patients` (see my clinic's animals) and, in step 2, `vet.records` (add to my own
  clinic's visits), each on its own new card.
- **Each shelter puts the card on a role of its own naming and gives the vet that role.** Access is per shelter, as now.
- **The database rule** for the new activity is: the login holds the card **and** the animal has visited a clinic this login's
  doctor works at. The card gives the ability; the doctor link only says which animals are "mine".
- **The cross-shelter screen** asks one shelter at a time, the way `my_shelters()` does. **No wall between shelters is
  lowered.** It has its own address, not belonging to any one shelter.
- **Existing medical cards are untouched.** A shelter must not also give a visiting vet a whole-shelter medical card: that
  would show them every animal. The vet card's description must say so.

**Why this is not the thing that was removed:** then, a setting on the role narrowed what cards did. Here, nothing about the
role matters. A login without the card gets nothing, and the narrowing is part of what that one card means.

**Question for Lutan: is it within your rule for the vet card to mean "only animals that visited my clinic"?**

- **A. Yes (recommended).** No exception. The card gives the access; the doctor link picks the animals.
- **B. No, a card must cover the whole shelter.** Then vets see every animal at every shelter that lets them in. Simple, much
  wider than you asked for.
- **C. Make an exception**, with a vet account outside the cards, like the adopter website account. **Not recommended**: it
  is not needed. (`CLAUDE.md` records two exceptions, Admin and that account. The security registry also lists the product
  admin list, so this would be at least the third.)

## Questions for Lutan

**SUPERSEDED 2026-12-27: all six are answered, see "What Lutan decided" at the top. Where an answer differs from the
recommendation here (questions 2 and 3), the answer wins.**

1. **The card question above.** A, B or C? Recommended: **A**.
2. **How long after a visit does a vet keep seeing the animal?** (a) 90 days; (b) 12 months, for yearly vaccinations and
   long-term illness; (c) for ever. Recommended: **a**.
3. **When vets can add things (step 2), must shelter staff approve a new prescription before it reaches the medicine
   rounds?** (a) Yes, prescriptions only; (b) no, it counts at once; (c) approve everything. Recommended: **a**.
4. **Look only first?** (a) Yes, adding comes later; (b) build both together. Recommended: **a**.
5. **Must a vet use the two-step sign-in (authenticator code)?** They can see several shelters' records. (a) Yes;
   (b) no, same as ordinary staff. Recommended: **b**, to keep it easy to use, and revisit when vets can add records.
6. **Should the list show animals that only ever had a cancelled visit?** (a) No; (b) yes. Recommended: **a**.

## For whoever builds it

Rough order; split into `#vtmod` t3 to t7 on 2026-12-28 (item 1 below is done):

1. Doctor login unique per shelter rather than overall. Check every reader of `doctors.user_id` for the assumption of one row.
2. The new activity, card, a "my patients" function and read rules. They add access beside the existing rules and change none.
3. The vet screen on a neutral address, looping over the login's shelters. Photos and files live in each shelter's own
   Drive, so file links must carry the shelter.
4. Later, adding records. Check how reports attached to visits are permitted (`attachments` currently asks a bill-related
   function for a `clinic_visit`).

Not established: whether the two-step, home page and menu behave well for a login whose only card is the vet card; what
production holds (the dev counts, 8 vet suppliers, 5 doctors and 1 doctor login, are test data). Worth running on
production before building: `select count(*), count(user_id) from doctors;`
