# `dev-signin.mjs --cards` looks its role up by (shelter_id, key) — #dvdup

**2026-11-29, `claude/dev-signin-duplicate-role`.**

## The fault

After upserting the throwaway card role on `(shelter_id, key)`, the script read it back by `key` alone
with `.single()`. Since `0387` a key is unique per shelter, so when the same throwaway key existed on two
shelters the read returned two rows and died with PGRST116. Reproduced on port 3005 before the fix.

## What the item got wrong, measured

The item spoke of a "stale null-shelter row". Dev holds **no** `dev_signin_*` role with a null shelter.
The script's service client sends the shelter header (`scriptShelterHeaders`, the `0390` default), so a
`--cards` role made without `--shelter` already landed on the `DEV_SHELTER_ID` shelter. The second row was
the same key on **test-shelter-2**, made on 2026-11-19, before `--shelter` keys carried the `_s<id6>` suffix
(`dev_signin_cards_ea0b47be_3002`).

## The fix

`--cards` resolves its shelter exactly as the bare-role path already did (#dsgnr): `--shelter`, else
`DEV_SHELTER_ID`, checked to name a real shelter. It writes that `shelter_id` explicitly instead of relying on
the header default, and reads the role back by `(shelter_id, key)`. Writing it explicitly means the upsert's
conflict target and the read-back now name the same row by construction. A side effect: the login is now
linked by a direct `user_roles` insert, as the role path already was, rather than `giveRole()` by key, which
would have met the same two-row ambiguity.

## The stale row: left, not matched

Three options were weighed: leave it and stop matching it; delete it when met; report it and refuse.
**Left.** It is not on the shelter being signed into, so after the fix nothing reads it. Deleting rows on
another shelter from a sign-in call is the kind of side effect a shared dev database should not get, and a
refusal would recreate the very block being fixed. It does not linger forever:
`--remove --cards <same cards> --port <same port>` filters roles by key across shelters, so it removes the
stale row together with the current one (measured: `removed role dev_signin_cards_9d14f755_3005` printed
twice).

## Would a check have caught it?

Not cheaply. It needs two shelters holding the same key on the live dev database, which no static check sees.
Not built (`#ckcia`: a new check is its own piece of work).
