# #whopd t1: "Can pay for things" and "I paid" (schema, 0615) - the specification for the app half

Lutan agreed the shape and the starting values on 2026-12-23. The setting **chooses who is listed as a possible payer and grants nobody anything**; it is read only by `bill_payees()`.

## What exists (migration `0615_can_pay_for_things.sql`)

| Where | Column | Default | Written by |
|---|---|---|---|
| `contacts` | `can_pay_for_things boolean not null` | `false` | the contacts table's existing policies |
| `login_pay_settings` (new; PK `shelter_id, user_id`) | `can_pay_for_things boolean not null`, `updated_at` | `false` | `has_permission('bills.all')` or `is_admin()`; shelter-scoped like 0612 |
| `bills_inbox` | `paid_by_taker boolean not null` | `false` | the waiting card's existing policies |

There was no per-login profile table (only `user_roles`, one row per role), so the sign-in setting is its own table. **A sign-in with no row reads as OFF.** Upsert on `(shelter_id, user_id)` to change one.

`paid_by_taker` means: the person in `bills_inbox.taken_by` paid for it with their own money. When the card is turned into a bill, t3 sets `bills.paid_by_user_id = taken_by` from it.

## Starting values (back-fill, inserts only missing rows so a re-run never overwrites a choice)

- Sign-ins: ON for a live staff sign-in that has a Google identity; ON for anyone already named on a bill (`bills.paid_by_user_id`); everyone else OFF.
- Contacts: ON for a contact with an open Foster placement (`placement_history`, `placement_type = 'Foster'`, `end_date is null`, as `adopter_residents` in 0371 reads them) and for anyone named on a bill (`paid_by_contact_id`); everyone else OFF. Contacts are only ever turned on by the back-fill.

## How a machine login is told apart (no role name)

By **having no Google identity**: no row in `auth.identities` with `provider = 'google'`. Production staff can only sign in with Google (no staff password exists), so a person always has one, and a script-made login (password or none) never does. It is a property of the login itself, not a flag a script must remember to set. Limit: a person who signed in only by another route would be back-filled OFF; the setting is switchable in the UI t3 builds. On dev this reads many logins as OFF, because dev logins are password logins.

## What `bill_payees()` must return (t2)

Same columns and the same `is_current`/ordering. Change its list: a sign-in is listed only when its `login_pay_settings.can_pay_for_things` is true (and it is live), a contact only when `contacts.can_pay_for_things` is true (plus the existing not-an-email-twin and not-archived rules). **Anyone already named on a bill stays returned with `is_current false`** so the name can still be shown, whether or not the setting is on. The function was not changed in this PR.

## Not here

Screens, the setting's toggle (t3), "I paid" on the receipt and `bills` creation from it (t3/t4). No release note: nothing a user can see yet.
