# The release email wears the product's name, not a shelter's (#rmaud, stopgap A)

Lutan, 2026-12-11, after reading `0.56.0`'s email: asked who the email should go to at all, then *"Yes do a and b"*.
This file is A, the three-line stopgap. B (routing by recipient class) is its own PR on the same branch.

`scripts/deploy.mjs` mailed every admin in the database under `DEFAULT_SHELTER_NAMES` ("Lanna Care for Animals" / "LCA"),
so a second shelter's admin would have been told another shelter's name about their own system. It now passes
`PRODUCT_NAMES` ("CooperJaidee"), the identity the code already uses "when nothing is known". Nothing else changed:
the recipients, the notes and the logo are B's.

Side effect to know about: the subject now reads `CooperJaidee release X`, not `LCA release X`. `scripts/lib/release-subject.mjs`
(the #shnm8 check) still compares against the stored shelter short name; B replaces that path.
