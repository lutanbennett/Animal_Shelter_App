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
