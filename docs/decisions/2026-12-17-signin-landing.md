# Where a signed-in login lands: three faults in one chain

2026-12-17. Backlog `#rqoth.t5` and `#lkany` (t1, t2, t3). Everything below was
measured on dev with a driven headless Chrome
(`docs/decisions/2026-11-21-driving-a-browser-proof.md`), before and after the
change, because a code read and Lutan's own observation disagreed and his
observation is the fact.

## Fault 1: the answer, because three people have read this code and been wrong

**What was reported:** *"even if their email is completely unknown to the system
they get thrown to the adopter page"*, from a screenshot of a brand-new login
sitting on `/adopter-update`, **showing a resident**.

**What the code said:** `loadAdopterScope()` matches the verified email against
live `contacts` rows for the acting shelter and answers `null` when none match,
so an unknown address cannot reach that page.

**Both were right about different addresses, and the gap between them is where
the fault lived.** Three separate things were true, and only the first of them
matches the code read:

### 1a. A plain unknown address never reached the adopter page — confirmed

A login whose address is in no `contacts` row was created on dev and signed in
by **both** routes. Neither reached `/adopter-update`:

```
ROUTE 1 (password) landed on: /login
   "This account doesn’t have access. Ask an administrator to assign you a role, then try again."
ROUTE 2 (link callback) landed on: /login?error=no_role
   "This account isn’t set up here yet. No mail is sent about this, so contact the shelter…"
```

So the code read was correct about *that* case. **It is fault 2, and from
outside the two are indistinguishable** — the person sees a dead end either way.

### 1b. A BARE CONTACTS MATCH was enough, with no residents at all

```js
if (residents.length === 0) return contacts?.length ? { email, residents } : null;
```

A truthy scope with an empty resident list, whenever any contact matched. That
branch is the **first thing all three landing paths try**
(`src/app/login/actions.ts`, `src/lib/auth/complete-sign-in.ts`,
`src/lib/supabase/proxy.ts`), and **every staff member, vet, vendor and donor is
a contact**. So a brand-new volunteer or a visiting vet, whose address the
shelter had on file long before they had a login, was routed to "Send us news"
instead of to anything about access. Measured on dev: a contact who carers for
nobody landed on `/adopter-update`.

**This is almost certainly what Lutan met**, because "unknown to the system"
means "has no account and no role", which is not the same as "not a contact".

### 1c. The wildcard escape was dead, and that one is a LEAK, not a landing page

```js
.ilike("email", email.replace(/[%_]/g, "$&"))
```

In JavaScript `"$&"` is the matched substring, so each `%` or `_` is replaced
**with itself** and nothing is escaped. `_` and `%` are SQL wildcards, and
PostgREST rewrites `*` to `%` as well. Measured on dev, planting one contact and
probing the real filter:

```
"wildtest-a1797523861081b@example.invalid"  -> 1 match  (itself, correct)
"wildtest-a_____________b@example.invalid"  -> 1 match  (wildtest-a1797523861081b@…)
"wildtest-%@example.invalid"                -> 1 match  (wildtest-a1797523861081b@…)
"wildtest-a1797523861081*@example.invalid"  -> 1 match  (wildtest-a1797523861081b@…)
```

So an address carrying one of those characters matched **other people's** contact
rows, and `loadAdopterScope()` then returned **their** residents. Driven end to
end against the unfixed app, a login `proof-wild-a_____________b@example.invalid`
(matching the contact `proof-wild-a1797523861081b@…`) landed on
`/adopter-update` showing **"Victim Dog"** — a resident it has no connection to.
`adopter_may_submit()` is asked with the same contact id, so that login could
have posted updates and photos about a stranger's animal.

**That is bigger than the landing page, and it is the one mechanism that
produces exactly what the screenshot shows: a brand-new login, on the adopter
page, with a resident on it.** `_` is ordinary in an email address.

### The fix

`likeLiteral()` escapes `\`, `%`, `_` and `*` with a backslash — measured
literal through PostgREST for all three (the wildcard probes above return 0
matches once escaped, and a genuine `a_b@…` address still matches its own row).
And `loadAdopterScope()` now answers `null` unless `adopter_residents()` names at
least one resident: **an adopter is someone that function answers for, not
someone with an address on file.**

## Fault 2: a role-less login now lands on a page, not on a sign-out

Every landing path signed that login out again with `/login?error=no_role`, while
the admin *did* see it on Settings → Security, because an access request is
derived from having no `user_roles` row. The person met a refusal and never
learned they had asked for anything — *"what no requests are working means from
their side"*.

`/access-requested` (`ACCESS_REQUESTED_PATH`) replaces that. The login **stays
signed in**; Sign out on the page is its way back to a fresh sign-in.

**Three wordings, not one, because only one is true at a time:**

| What the login holds | What it is told |
|---|---|
| nothing anywhere | it is on this shelter's list of people waiting — the only state in which that is true |
| a role at another shelter only | it has no access here and cannot yet ask for it (`#rqoth` itself: `listUsersOfShelter()` leaves it out, so nobody here can see it) |
| a row at this shelter while `my_permissions()` answers nothing | its access here was ended (an archived role, 0063) |

Writing one message for all three would have been a lie in two cases. What the
login holds comes from **`my_shelters()`** (0433/0439), which answers about
`auth.uid()` only and the login may call itself — so the page uses **no
service-role client** and reads nothing it is not entitled to read.

**Nobody is mailed about any of this** (`#acreq`), so no wording says anyone was
told; `src/lib/i18n/no-role-wording.test.mjs` now holds that line for these three
strings as it already did for the refusals they replace.

**One case keeps the old behaviour on purpose:** no shelter on the request
(`#hostx`). There is nobody to have asked, so the session is still ended and
`/login` still says the site is not set up.

## Fault 3 (`#lkany`): the locked site asks for a card, not for a session

`src/lib/supabase/proxy.ts` asked `if (!user && !isPublicPath)`. The lock
therefore tested only whether somebody was **signed in**, so every signed-in
account walked onto the unlaunched website. Reproduced before the change, with
the site locked and an adopter login:

```
adopter login landed on: /adopter-update
GET /adopt  -> 200 (no redirect)
GET "/"     -> LCA Adopt Get involved Services Our work About & contact … LANNA CARE FOR ANIMALS FOUNDATION
```

### What "staff may preview" means in cards (`#lkany.t2`)

**Any login that enters the app** — `entersApp()` on `my_permissions()`, which is
already *"Admin, or a role that holds at least one card's access"*
(`src/lib/auth/app-access.ts`). Not a card of its own, for three reasons: a
preview card would have to be created and then given to everyone who already has
the app, which is the same set; `loadSessionRole()` is already asked on these
requests, so it costs nothing; and a card nobody holds would lock the shelter out
of its own site before launch. **No role is named and no role key is read.** If a
narrower preview is ever wanted, it must be a real card, not a fallback.

### What this keeps, because both were right before

- **A scanned resident card or enclosure QR still resumes.** The refusal is the
  same `/login?next=…` a stranger gets: measured, `GET /r/R-0001` → `307
  /login?next=%2Fr%2FR-0001`.
- **The platform host keeps its own switch** (`#cjseo`): `isSearchClosed()` is
  untouched, and this gate is about page access, not about search engines.
- **The adopter's own form is untouched.** The gate applies to **website pages
  only** (`isPublicPage`); the app's own paths are still decided further down,
  where an adopter reaches `/adopter-update` and a role-less login
  `/access-requested`. After the fix the same adopter login still lands on
  `/adopter-update`, and `/adopt` answers `307 /login?next=%2Fadopt`.
- **`error=expired` is no longer set for a signed-in login** turned away by this
  gate: its session is alive, so "expired" would be a lie.

### The second place with the same shape (`#lkany.t3`)

`showsLockedLanding()` in `src/app/page.tsx` ended `return !user` — and `/` is on
the locked path list, so the proxy never sees it. **That is the line Lutan
actually walked through when he shortened the address**, and fixing only the
proxy would have left the home page open. It asks `entersApp` too.

**The rest of the sweep found nothing else.** Every other `!user` check in
`src/app` is "am I signed in at all" on a page that then asks a card (`can(...)`,
`loadPermissions()`), which is the correct layering; `/r/[code]` and `/e/[id]`
already ask `entersApp` before forwarding anyone into the app. Recorded here
because `#lkany.t3` asks for the answer even when it is "nothing else".

## What was NOT changed

- **No server or database check was weakened.** Hiding is still the courtesy and
  never the security: `adopter_may_submit()`, the RLS policies and every card
  check are exactly as they were.
- **Public sign-up stays on.** An access request *is* a sign-up, as `#nwsgn.t5`
  records; with it off nobody can raise one. Nothing here depends on the switch,
  and all three faults were observed in both positions.
- **`#rqoth` itself is not built here.** `t5` is the landing fault. A person
  holding a role at one shelter still cannot *raise* a request at another — they
  are now told so plainly instead of being signed out, which is the honest state
  until `t2` and `t3` land.
