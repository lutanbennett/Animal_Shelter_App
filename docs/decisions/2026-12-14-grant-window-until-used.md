# Two-step set-up stays open until it is used (#grwin t4, t3)

**Date:** 2026-12-14. **Branch:** `claude/grant-window-until-used`.

## The decision, and its proportionality, are Lutan's

Confirmed 2026-12-13, with the shape put back to him (opens on grant, stays until used, no expiry): *"Yes that's what
I want, these are not high security systems that have state secrets, there will be a handful of logins per shelter."*

This drops the expiry and the second person. It does **not** drop the binding: a password alone still cannot enrol a
first authenticator (`2026-10-01-first-authenticator-needs-an-admin-to-open-it.md`, whose three-day limit this
supersedes). Do not read the quote as licence to remove other protections.

## Stored as a flag, not derived from "no factor yet"

`app_metadata.two_step_setup_open: true`, written by a grant, *Allow set-up*, *Reset 2-step*, login creation, the
platform's first-Admin route and `bootstrap-admin.mjs`; removed when the authenticator is confirmed. "Open while there
is no verified factor" was rejected: it would let anyone with any admin's password enrol first.

**The residual risk:** an admin who never enrols keeps set-up open indefinitely. Security shows *Set-up open* on their
row, and they have a My tasks reminder.

## Old dated windows

A `two_step_setup_until` value still on a login counts as open, **including one already past**. It was only ever left
there unused (enrolling removed it), so under the new rule it is a grant that has not been used. Treating it as shut
would leave exactly the person this change is for at a dead end. Nothing new writes the key; enrolling removes both.
No migration and no data fix.

A login that is no longer an Admin may still carry the flag. It does nothing: both set-up actions require Admin (or
product admin).

## Telling the granting admin (t3)

One line, no new step: *This role uses 2-step verification: they will be asked to set it up the next time they open
Security.* It follows the success message for Add person (new or existing login) and a main-role change. Approving an
access request removes the request from the list, so there is no success message to follow; the line shows under the
role picker when the chosen role is Admin. Admin is read from `roles.is_admin`.

## Proof

Driven on dev, `test-shelter-2`, against its Admin role keyed `dev_signin_admin_3006_sd69f66`: see
`docs/test-plans/grant-window-until-used.md`. No control was added, so nothing new needed a card gate.
