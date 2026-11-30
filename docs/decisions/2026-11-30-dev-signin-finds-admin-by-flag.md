# `dev-signin.mjs` finds a shelter's Admin by `roles.is_admin`, never by the key `admin` — #tj1rm

**2026-11-30, `claude/dev-signin-admin-flag`.**

## The rule

The word `admin` on the command line means **this shelter's Admin**, and the script finds it the way every
SQL function has since `0277`: by the `roles.is_admin` flag (`0275`), never by the key `'admin'`. A shelter
may name its Admin role anything (`CLAUDE.md`, the no-named-role-fallback rule), and `roles_one_admin_idx`
(`0387`, `(shelter_id) nulls not distinct where is_admin`) allows exactly one per shelter.

## The fault, measured before the fix

On dev, `test-shelter-2`'s only Admin role is keyed `dev_signin_admin_3006_sd69f66` (a throwaway another
stream made), and it has no role keyed `admin`. `node scripts/dev-signin.mjs admin --shelter test-shelter-2
--port 3008` missed on the key, went on to make its own throwaway Admin, and died on the index:
`23505 duplicate key value violates unique constraint "roles_one_admin_idx"`. **No condition had to be
created for the proof: it was already on dev.**

## Which paths, and what each earlier fix already did

- **`#dvsgn`** fixed the `--cards` upsert's conflict target (`key` → `shelter_id,key`) after `0387`.
- **`#dsgnr`** made the bare `<role>` path default to the `DEV_SHELTER_ID` shelter instead of matching one
  row per shelter.
- **`#dvdup`** made `--cards` read its role back by `(shelter_id, key)`.

All three left the key **`admin`** as a key lookup. This change replaces it on both paths that can ask for
Admin: bare `admin` (the `DEV_SHELTER_ID` shelter) and `admin --shelter X`. **`--cards` never asks for an
Admin** — it makes and signs into its own throwaway non-Admin role — so it had nothing to change.

## What changed

- `admin` (with or without `--shelter`) reads the shelter's `is_admin` row. When its key is not `admin`,
  the script says so on stderr and signs in as that role.
- **Only a shelter with no Admin at all gets a throwaway** (`dev_signin_admin_<port>[_s<id6>]`). That was
  already the intent; the key lookup in front of it made a shelter with a differently named Admin look like
  one with none. The throwaway is now made on the default shelter too, if it ever has no Admin, and
  `--remove admin --port N` (no `--shelter`) removes that one, matching what `--shelter` already did.
- **Failure messages name the shelter and the role.** A lost race on the index (another run made an Admin
  between the read and the write) says so and says to run again. An unknown role key lists the shelter's
  real roles, leaving out the `dev_signin_*` throwaways (about 110 on dev, which buried the nine real ones).
- The `giveRole()` by-key fallback in the link step is removed: it was unreachable (a shelter is always
  resolved or the script stops) and it was a by-key lookup sitting beside one that now asks the flag.

## What is deliberately still a key lookup

**Every role other than Admin.** `management`, `doctor`, `volunteer` and the rest are named by key, and a
key is what the caller types. Only Admin has a flag that identifies it regardless of name. Routing all
roles through one new mechanism was out of scope and is not wanted.

## A consequence worth knowing

When a shelter's only Admin is **another stream's throwaway**, `admin --shelter X` now signs in as that
role rather than failing. If that stream then runs its own `--remove admin --shelter X --port N`, the role
and every link to it are deleted, and this login is left with no role: run the command again. The index
allows one Admin per shelter, so sharing it is the only correct answer. (The login email for `admin` on a
shelter, `dev-signin-admin-s<id6>@example.invalid`, was already shared by every port before this change.)

## Not proved, and why

The **no-Admin-at-all** throwaway path was not re-run: its code is unchanged apart from the shelter it is
made on, the shelters with no Admin on dev are the `trial-*`/`*-proof` ones that `shelter-offboarding` is
archiving today, and making an Admin role on one would have been a write into that stream's proof.
