# The demo shelter: a guest holding view cards (`#trial`)

**Date:** 2026-12-07 · **Stream:** `shelter-trial-demo` · **Migration:** none · **New card:** none

Lutan chose a read-only demo shelter (option a). `/platform/enquire` stays.

## The card question

**Shape (i): the guest is an ordinary login holding an ordinary role of view cards on the shelter keyed `demo`.** No new card,
no exception to the zero-exceptions rule, nothing outside the card system. Cards: `view_residents`, `view_medical`,
`view_contacts`, `dashboard`, `view_health_schedule`.

**Do view cards alone keep it from writing? Yes, in the database.** `node scripts/check-demo-guest.mjs` acts as the guest and
tries update, delete and insert on all 139 base tables: none succeeds. Nine inserts are stopped by a validating trigger before
the policy is reached, so for those nine the sweep shows "refused", not "refused by policy". Sending another shelter's header,
the only rows returned are the `public_*` views, which a signed-out visitor also reads.

Rejected: a new `demo` card (nothing for it to grant that the view cards do not), and an account outside the card system.

## The shape

- `scripts/demo-shelter.mjs --env <env> [--apply] [--refresh]` makes or repairs the shelter (public website off), the sample set
  trial shelters already use (`scripts/lib/trial-sample-content.mjs`, no photographs), the role and the guest login.
  `--refresh` reseeds, which moves the sample dates to today. The shelter is flagged as a trial only inside the seeding transaction.
- `/demo` on the demo shelter's address has one button. The server mints a one-use token for the guest. No password exists
  anywhere a person could type it, nobody signs up, and nothing is created per visit.
- The product overview shows "Look round a demo shelter" only where `demo.<platform host>` resolves (or, on a dev server, where it
  serves the demo), so an unseeded environment has no dead link.
- Sign-out ends only that visitor's session when the login is the guest.
- On each entry the server removes any authenticator or display name a visitor added to the shared login.

## Before a visitor can use it (per environment)

1. Run the script with `--apply`.
2. In the product console give the `demo` shelter the address `demo.<platform host>`.
3. Deploy.

Done on dev (step 1 only). Not done on UAT or production, so there is no release note yet.

## Found, not fixed

- **`/account/password` still offers "Save name" and "Change password" to the guest** (`src/app/account/password/actions.ts`).
  Both are self-service for any signed-in login and ask no activity, so there is no card to gate them on, and hiding them by
  email address would be a hard-coded rule. Change password asks for the current password, which nobody knows. Save name works;
  the name is cleared at the next entry. Closing it properly means a card for account self-service, held by every role but this one.
- **Supabase Auth's own endpoints are open to the guest's session**, as to any login. A changed password does not matter. A changed
  email address would need confirmation; whether this project also demands it from the old (undeliverable) address was not checked.
  If it were changed, the demo says it could not be opened, until the script is run again.
- The sweep does not cover `security definer` functions called directly.
- `/demo` on any other shelter shows the not-found page, with HTTP 200 because the page streams.
- A scheduled job that walks every shelter will include the demo; it has no admins and no Drive. Not exercised.
