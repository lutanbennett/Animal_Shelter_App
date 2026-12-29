# Production allows new sign-ups. SETTLED: do not ask Lutan to switch it again (#pgchk t125)

**The setting:** production Supabase, Authentication, Sign In / Providers, *Allow new users to sign up* = **ON**.
Lutan switched it on 2026-12-29; `check-deployed-hosts.mjs --env production` read it back as *allowed* the same day.

**Why it is on.** Lutan, 2026-12-29: *"someone should be able to go to that page and click their gmail account and request
access, this should add to the queue for the administrator to approve / deny. If too many random people start asking for
access we can look at tightening it but I don't think the volumes are going to be high"*. With it off, a new person is
refused before any request can be logged.

**What it does not give anyone.** A new login holds no role, so it opens nothing until an administrator approves it. It shows
only in the queue of the shelter whose page it used. A denied login is kept. Add person by email still works.

**History, so nobody turns it round again by following an older note.** He has said he has now switched it four times on our
instructions. What the repository records:

- 2026-12-11: found off, he switched it **on** (`#nwsgn`), to let new people in.
- 2026-12-17: switched **off** (`#nwsgn` t4/t5, decided 12-13), to keep strangers' accounts out once Add person shipped.
- 2026-12-29: switched **on**, for the reason above. **This one stands. It replaces `#nwsgn` t4/t5.**

**The rule from here:** any later note, check or backlog item that says it should be off is out of date. Tightening it is
his call, if junk requests become a problem, and is offered with those numbers. `check-deployed-hosts.mjs` now fails
production if it is **off** or unreadable (before the release carrying this change, the old check on `main` fails because it
is on: expected, do not act on it).
