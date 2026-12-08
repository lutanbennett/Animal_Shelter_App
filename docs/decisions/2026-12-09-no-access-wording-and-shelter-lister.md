# 2026-12-09: the no-access page's two readers, and a lister for shelters (#sndpt, two slices)

## The wording

`/no-access` now says one of two things, chosen by `entersApp(perms)`, never by a role:

- **A login that is in the app and was refused one page:** as before, except "ask an Admin" became "ask the person who
  gives out access at your shelter", because a shelter may call that person anything.
- **A login whose cards open nothing** (only reaches this page while the shelter's website is off): "There is nothing
  for your login to open yet". It has to be true of someone new, someone trying the system and someone whose cards were
  taken away, so it says "if you are new or trying out the system" and does not assume it.

**Found while doing it:** a person who signs in with Google and has **not yet been linked** to a shelter never reaches
`/no-access`. `completeSignIn` (`src/lib/auth/complete-sign-in.ts`) signs a login with no role out again and shows
`login.errors.noRole` on the sign-in page ("This account doesn't have access yet... try signing in again later"). The
`#sndpt` passage saying such a visitor lands on `/no-access` is wrong. This was read from the code, not driven. That
sign-in message was left alone: it is shared by every shelter and was not in this stream's slice.

## The lister

`scripts/list-shelters.mjs`. "list" says what it does and nothing in the name suggests removal. One fixed SELECT sent
with the Management API's `read_only` flag; `--env` is the only argument it accepts; anything else is refused. It reports
key, trial flag, closed (archived), sample rows (`trial_sample_rows`) and the addresses recorded in `shelter_hosts`.
An address recorded there is not proof it answers on the internet.

The production run, for the planner:

```powershell
node scripts/list-shelters.mjs --env production
```

It settles one question: **do `trial-2` to `trial-5` exist as shelter rows** (they do not resolve from outside), and
with it whether `trial-1` is flagged as a trial and how many sample rows it holds.
