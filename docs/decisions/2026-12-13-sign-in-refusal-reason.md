# A sign-in refusal says which refusal it was (#nwsgn, t2 and t3)

- `/auth/callback` names two refusals: new sign-ups switched off (`error_code=signup_disabled`), and a refusal or
  cancellation at Google or Microsoft (`access_denied` with no `error_code`, or `user_banned`). Everything else keeps
  "didn't complete", because calling an outage or a lost cookie a refusal would send people the wrong way.
- Every failure writes one server log line (`sign-in failed: route=... stage=...`) with the provider's error, code and
  description, addresses and long strings removed. Never the `code` or a token. On production that is the Pi's journal.
- Supabase repeats the error in the URL fragment. The sign-in page ignores the fragment for a named refusal, or it would
  show the "reset link no longer works" text instead.
- `check-deployed-hosts.mjs` reports whether new sign-ups are allowed, and FAILS for production when they are off or the
  field is missing. If Lutan closes sign-up on purpose (t4), change the check with that decision.
- Not covered by the check: the Google consent screen's publishing state, auth hooks, and whether a sign-in completes.
- Found while running it, 2026-12-13: the dev project (the test site) has new sign-ups OFF. Not changed.
- No auth setting was changed.
