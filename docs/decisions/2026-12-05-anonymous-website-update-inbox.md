# The anonymous website update form gets an inbox of its own (0482)

2026-12-05, schema half of `#adupd`.

## What Lutan asked for

> *"I want an anonymous form on the website. An adopter or fosterer can add updates to that form and
> then it passes into the system for a staff member to vet, attach to the animal and approve. A
> stretch might be to ask for their email address in the form and match it as it's saved. The system
> could even ... if the email doesn't match a contact it quarantines the update."*

And, earlier the same day:

> *"put a form on the adoption page, they provide all the updates, it's reviewed and attached to a
> resident by staff. That would also constitute the approval step for publishing. The form can be
> anonymous."*

This file records only the schema decisions. The form, the inbox page and the email matching are the
app half, on `claude/adopter-update-form`.

## Why a new table, and not a nullable `adoption_updates.resident_id`

The tempting change is one column: let `adoption_updates.resident_id` be null until a staff member
attaches the update. It was not taken, for two reasons.

- **`resident_id` is `not null` (0097) and every existing read assumes an animal.** The resident hub
  tab, the public views `public_adoption_updates` and `public_recent_adoptions`, the photo
  provenance tag on `attachments`, and the adopter portal's own daily cap all select from
  `adoption_updates` expecting a resident. Making the column nullable asks every one of them to learn
  to skip rows that are not yet part of any record, and a query that forgets reads an unvetted
  stranger's words as if they were the animal's history.
- **The vetting step is the whole feature.** A submission is an *untrusted anonymous message* until
  a person holding the card decides it is news about a particular animal. Keeping it in its own table
  means that decision is a real write, from one place, by someone with the card — rather than the
  absence of a null.

So `adoption_update_submissions` is the inbox, `adoption_update_submission_files` holds the photos
that came with one submission, and attaching writes an ordinary `adoption_updates` row through the
activity's own path. **Nothing in these two tables is ever read by the public views.**

## Why the service role is the only writer

The hard-coded-security check refuses a grant to `anon`, and rightly: an anonymous caller with a
direct insert grant is an open door into the schema. The shelter enquiry form (0427) had the same
problem and solved it by granting `anon` nothing and writing through the service role from **one**
named call site, recorded in `serviceRoleSites` in `docs/hard-coded-security-registry.json`, with its
own honeypot, throttle and field checks. This copies that exactly. **The database never accepts an
anonymous write directly.**

## Why `resident.adoption_news`

Vetting a submission ends in an `adoption_updates` row, and that row is written by
`saveAdoptionUpdate`, which asks `can(perms, "resident.adoption_news")`. The inbox therefore asks the
same activity — read to see the queue, edit to settle a row — so the inbox cannot offer a press that
the record itself would refuse. No new card was invented, and no role key appears in the migration.

Publishing is a separate question with its own two activities, and his constraint was to reuse them:
`text.approve` for the words and `photos.approve` for the pictures. The migration does not touch
either; it only makes sure the row the attach action writes goes through the existing
`text_approval_stamp()` trigger (0346), which is what enforces `text.approve` in the database.

## The stretch, and the one case he did not name

He asked for the email box and for a mismatch to quarantine the update. Both are in the schema:
`sender_email`, `matched_contact_id`, and `state = 'quarantined'`.

**He did not say what happens when no email is given at all, and the form has to allow that**, because
he said twice that it may be anonymous. The choice made here: **no email is not a mismatch, so it is
not quarantined.** It goes into the ordinary queue and the inbox shows "no email given" on the row.
A quarantine is a signal that something is *wrong* — an address that claims to be a known adopter and
is not — and firing it for every anonymous submission would make the signal mean nothing. It is a
one-line change if he wants the stricter reading, and it has been put to him.

## What was proved, and what was not

`supabase/harness/0482_adoption_update_submissions_harness.sql` → `HARNESS-OK 0482`. It asserts the
defaults, every length and format ceiling, the both-or-neither pairs, the cascade, that `anon` holds
no grant on either table, and that a login holding no card reads zero rows.

It does **not** prove per-shelter scoping as `anon`: it sets no `request.jwt.claims`, so
`is_trusted_caller()` is true for its writes and the restrictive shelter policies stand aside. Its own
opening comment says so, per `docs/decisions/2026-11-22-scoping-harness-claims.md`.

## What this does not touch

`disable_signup`, in any environment. `/adopter-update`, the signed-in portal, which stays live beside
the new path by his ruling on `#updct` the same day. And the adopter-account exception to the
zero-exceptions card rule (`docs/decisions/2026-11-13-adopter-portal-card-exception.md`): an anonymous
form holds no account and no card, so it is not an exception to anything and does not widen that one.

## One more allowed channel: `website` (0483, same PR)

`adoption_updates.channel` already allowed `app`, which means the signed-in adopter portal at
`/adopter-update` (0360). The anonymous form is a different path, and 0483 adds `website` for it
rather than reusing `app`.

The reason is not tidiness. **Both paths are live at once**, by Lutan's ruling on `#updct` the same
day: the new one is unproven until people use it, so the old one stays for now and goes later.
Deciding when "later" has arrived means being able to ask which path the news actually came
through — and that question cannot be asked at all if both write the same code. It is one character
of schema now, or a migration plus a back-fill nobody can perform later, because the information was
never recorded.

It widens a CHECK, so no existing row can fail it, and `0097` chose a CHECK over an enum precisely so
that adding a channel is one line.
