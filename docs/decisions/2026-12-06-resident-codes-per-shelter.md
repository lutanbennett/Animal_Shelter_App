# Resident codes are numbered per shelter (#rcode)

Lutan, 2026-12-06: *"I am fine if the R can be re-used per shelter, support calls will tell us which shelter they are from."* Every shelter starts at `R-0001`; no prefix letters, no 26-shelter ceiling. Migration `0492`.

## The scoping measurement (the claim the decision rests on)

**Question:** with two shelters holding the same code, does any lookup by code return the wrong animal?
**Method:** `supabase/harness/0492_resident_code_lookup_scoping.sql`, run on dev in a `begin; … rollback;`. Two shelters each hold `R-0001`. The read runs under `set local role anon` with `request.jwt.claims = {"role":"anon"}` and an `x-shelter-id` header (so the policies apply: a claim-less harness is a trusted caller and would prove nothing, `2026-11-22-scoping-harness-claims.md`).
**Result:** `public_resident_cards` (what `loadResidentCard()` and `/r/[code]` read) returned only the caller's own shelter's animal for each header, and **zero rows with no header**. That is `0391` (`where r.shelter_id = current_shelter_id()`). Every other path reads the `residents` table or `resident_list_view`, which carry the restrictive `shelter_scope_*` policies of `0392`; an authenticated caller on shelter A saw nothing of B's. No migration joins on `resident_code` (grep); `0076` only prints it beside a name looked up by id. Nothing needed scoping; no unscoped path was found.
**Not covered:** service-role scripts (trusted by design) and anything run with no shelter header.

## The `lpad` reading

`select lpad('10000', 4, '0')` on dev returns `1000`: Postgres truncates on the right, so the old default would have issued the ten-thousandth animal `R-1000`. The new format pads to four while it fits and grows after: `R-9999`, `R-10000`.

## Why a column and a trigger, not a sequence per shelter

A sequence per shelter is dynamic DDL on every shelter creation. `shelters.next_resident_number` bumped with `update … returning` is serialised by the row lock. It is a **BEFORE INSERT trigger** and the column default is dropped because a default cannot see an explicit `shelter_id`. The trigger skips any code already taken (a hand-set `R-0002`), so a counter never produces a unique violation.

## Existing codes

Seeded from each shelter's own highest `R-<digits>` + 1, so **no existing code changed** (harness asserts it). Dev holds non-standard codes (`R-L5GXN`, `CP-REHOME`, `D-0004`); the seed ignores any shape but `R-<digits>`. Production was not read for this (dev only); the seed is shape-safe either way.

## The old sequence stays

`residents_resident_number_seq` is not dropped. It still serves a resident with **no shelter** (null `shelter_id`), which has no counter. Everything with a shelter falls out of using it.

## The three readers

`code-search.ts` (`\d+`), `card.ts` (plain `eq` on the uppercased code) and `export.ts` (writes the stored string) were already length-agnostic. `src/lib/tags/links.ts` takes 1 to 6 digits and `padStart(4)` grows, so `R-10000` parses. No reader changed. Not covered: a typed code of more than 6 digits in `links.ts`.

No card or permission is involved. Release note: none, nobody sees this until a shelter's ten-thousandth animal.
