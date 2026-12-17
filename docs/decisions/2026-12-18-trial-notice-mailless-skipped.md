# A trial due on a mailless environment reports skipped (#trxpy t1, t2)

`trial-expiry` had failed 1,423 runs in a row on the dev database (which test uses), only because test sends no mail on purpose.

**Skipped, only when there is neither a `RELEASE_MAIL_ENV` label nor a `RELEASE_MAIL` binding.** That is test's shape in
`wrangler.jsonc`. A labelled environment without a binding, a binding without a label, a mistyped label, a missing From address,
no recipient and a refused send all still report `failed`. So a UAT or production Worker that lost its mail setup stays red
unless it lost both at once. Accepted: that would take the whole `vars`/`send_email` block of an environment.

**t2: an expired trial there is a normal state ("none to notify here").** Rolling sample shelters' end dates forward was the
other option; it needs something to keep doing it. Nothing is recorded as sent, so no trial is marked as notified.

`trial-expiry` stays in `EXPECTED_WORKER_WRITERS`, so production is watched as before.
