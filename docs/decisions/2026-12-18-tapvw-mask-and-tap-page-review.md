# #tapvw: the private-text mask restored, and the tap page reviewed (2026-12-18)

## t1 (reading)
Production, `check-production.mjs tapvw-text-mask`, 2026-12-18: bio, temperament_notes and translations NOT MASKED
in `public_resident_cards`; 0 of 312 residents are `private_only`, so nothing had leaked yet.

## t2 (built): migration 0571
0343 masked the three free-text columns unless `text_approval = 'public_ok'`. 0391 restated the view from an older copy
and 0512 carried that forward. 0571 is 0512's view verbatim with the three CASE masks put back (shelter scoping,
labels and every other column unchanged). Masked unless `public_ok`, so an unset (null) approval also reads null, as in 0343.
Guards: `supabase/harness/tapvw_text_mask.sql` (role=anon claims, private_only / unset / public_ok), and the
`tapvw-text-mask` check now also counts rows the view returns that carry unapproved text, so a later rewrite is caught.

## t3 (review, from the page code; not driven in a browser)
The page shows only what the view returns. Per field, for a stranger at a kennel:
- name, Thai name, R-code, species, breed, sex, size, colour, age, desexed tick: fine, nothing private.
- photo: already gated (approved, not a medical folder). Fine.
- bio, temperament: fine now the mask is back.
- compatibility and energy: fine.
- Adopted/Deceased message and success stories: fine (stories are approved text).
- Staff-only block (kennel, jobs): shown only to signed-in app users. Fine.
Nothing plainly wrong beyond the mask, so no page change. Questions, each with a recommendation:
1. intake date ("with us since")? Recommend keep; it is warm and harmless.
2. Tell a stranger the animal has died ("has passed")? Recommend keep; a tag on a collar should answer kindly.
3. Show the R-code? Recommend keep; staff quote it.
4. Show Thai name when the language is English? Recommend keep.

## t4 (options, behaviour unchanged)
For a resident with `is_public_visible = false`: (a) keep answering, recommended (the flag governs advertising, not a
found animal's tag); (b) answer with name and shelter contact only; (c) stop answering. Answer: a, b or c.

## driven (2026-12-21): the page, signed out, on dev
Page: `src/app/r/[code]/page.tsx`. Driven in headless Chrome, signed out, pictures blocked, for three fixture residents:
an ordinary one with no approved text (R-9501, so it also stands in for private-only text, which the view masks to empty),
one that has died (CP-DEATH) and one that has been adopted (R-9505). No dev resident has approved bio text and a photo,
so the bio, temperament and fit-chip blocks were read from the code, not seen. Screenshots stay in the scratchpad.

What each page showed: R-code, name, size, "With us since"; dead: "is no longer with us" plus species; adopted: "has been
adopted and is now in a home of their own" plus species, size and date. A sign-in button and hint for staff. Nothing
private, no staff note, no medical photo, no status word, no kennel.

| View field | Page shows? | Fit for a stranger |
| --- | --- | --- |
| resident_code | yes | question (Q3) |
| name | yes | yes |
| thai_name | yes, when set (plain line under the name) | question (Q4) |
| species, breed, sex, size, colour | yes, when set | yes |
| estimated_age_years, age_estimated_on | yes, as an age | yes |
| intake_date | yes, "With us since" | question (Q1) |
| is_desexed | only a green tick when true; false/unknown shows nothing | yes |
| bio, temperament_notes (+ translations) | yes, in the reader's language, only when approved | yes (masked by 0571) |
| profile photo | yes, else "No photo yet" | yes (approval and folder gated) |
| status | not as a word: only the adopted / no-longer-with-us sentence; "available" badge when ready and a Resident | question (Q2) |
| is_public_visible | not shown; it only decides the "full profile" link | yes |
| ready_for_adoption, good_with_*, energy_level | yes (badge, fit chips) | yes |
| labels | not shown | n/a |

Fields the view gives that the page does not show: `labels` (never used), `is_public_visible` (link only), `status`
(sentence only), and `is_desexed` when not true. All deliberate and safe. Nothing plainly wrong, so the page is unchanged.

## t5 (questions, one word each)
1. "With us since" (intake date): keep (recommended) / remove.
2. Tell a stranger the animal has died: keep the kind sentence (recommended) / say only "no longer at the shelter".
3. Show the R-code: keep (recommended) / remove.
4. Thai name shown in English: keep (recommended) / only in Thai.
5. (Already answered 2026-12-19, t4: every resident answers a tap. Not asked again.)
