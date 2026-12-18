# A request to join a second shelter is a stored row, per login and shelter (#rqoth t1, t2, t4)

## t4: one login at two shelters works (driven on dev, 2026-12-18)

One disposable login was given a main role at the dev shelter (card `contacts`) and another at `test-shelter-2` (card `suppliers`),
and driven with headless Chrome, restarting `next dev` with each `DEV_SHELTER_ID`, with the same session cookies.

| | dev shelter | test-shelter-2 |
|---|---|---|
| header | Lanna Care, `Dev sign-in: contacts` | Test Shelter 2, `Dev sign-in: suppliers` |
| home tile | Manage contacts only | Manage suppliers only |
| write, then reload | contact added, read back, row on that shelter | supplier added, read back, row on that shelter |
| the other shelter's page | `/management/suppliers` to `/no-access` | `/management/contacts` to `/no-access` |

So the multi-shelter volunteer and visiting vet can be served once an admin adds them. Not covered: production hosts, where each
host has its own cookies and the sign-in handoff applies.

## t1: the request shows the address only

The second shelter sees the email address and the date it was asked. No name, sign-in provider, last sign-in, role or shelter
from anywhere else.

## t2: stored, not derived

Today a request is derived: a login with no `user_roles` row (`src/lib/auth/access-requests.ts`). A login with a role elsewhere
has rows, so nothing derived from them can say it asked shelter B. The only derivable signal would be "signed in at B's host",
which would disclose a person's address to a shelter they merely visited (a mistyped address, support, the platform front door).
So asking is a deliberate press and is stored.

Role-less logins stay derived, unchanged. A stored row exists only for a login that already holds a role somewhere else.

Choices made here, each cheap to change: several shelters may hold a request from one person (one row per pair); a refusal keeps
the row as `declined`, so the same login cannot ask that shelter again (the admin can still use Add person by email).

## Specification for t3

**Migration needed: yes, one, as its own schema PR.**

`shelter_access_requests`: `user_id uuid references auth.users on delete cascade`, `shelter_id uuid references shelters`,
`requested_at timestamptz default now()`, `declined_at timestamptz`, `declined_by uuid references auth.users on delete set null`,
primary key `(user_id, shelter_id)`. State: no `declined_at` is pending. Approval deletes the row; `user_roles` and its audit are
the record. RLS on, no grants to `anon` or `authenticated` (service role only), plus whatever per-shelter policy and checks a new
shelter table must satisfy (0392 onwards; run `check-hard-coded-security.mjs` and `check-public-views.mjs`). No
security-definer function is needed.

App:
1. `/access-requested`, "elsewhere" reading only: a button "Ask to join this shelter". The server action takes the user from
   `auth.getUser()` and the shelter from `actingShelterId()`, never from the form; refuses a login with a row here or no role
   anywhere; inserts and ignores a duplicate. After pressing (and on later visits) the page says the request was sent; a declined
   one reads the same. Record the service-role site in `docs/hard-coded-security-registry.json`.
2. Settings, Security: pending rows for the acting shelter appear in the requests list, address and date only.
3. Approve: a main role at this shelter only (the insert `attachExistingLogin` makes), then delete the request row. Today
   `userInActingShelter()` refuses such a login; accept a pending request **for approve and decline only**, never for
   delete, temporary password, two-step reset or rename.
4. Dismiss on a second-shelter request sets `declined_at`. It must never call `deleteUser` (`dismissAccessRequest` already
   refuses a login with any role; keep that).
5. The waiting count (`countWaitingAccessRequests`, System status, My tasks) adds pending rows for the acting shelter.
6. Card-governed as the Security page is today; no role names. Release note and manual topic.

Proof: `--shelter` sign-in as above, press the button at shelter B, approve on B's Security page, read both roles back.

## Specification for the app half (t3), from the schema PR (#rqoth t6, migration 0567, applied to dev)

**Table `public.shelter_access_requests`**: `user_id` (auth.users, cascade), `shelter_id` (shelters), `requested_at`, `declined_at`,
`declined_by`; primary key `(user_id, shelter_id)`; a partial index on `shelter_id` where `declined_at is null`. Pending = `declined_at is null`.

**Access: service role only.** No grant and no policy gives `anon` or `authenticated` anything. There is no policy; a later grant must bring a `has_permission()` one
So there are **no database functions and no card is asked in SQL**: every read and
write is from a server action using the service-role client, which must be recorded in `docs/hard-coded-security-registry.json`.

**Which card each step asks (in the server action, `can(perms, …)`):**
- Ask to join (button on `/access-requested`): no card, by nature; the user is the signed-in login from `auth.getUser()`, the shelter is `actingShelterId()`.
- List pending, approve, dismiss (set `declined_at`, `declined_by`), and the waiting count: **the same activity the Security page's existing access-request list/approve/dismiss asks today**; read it from `src/app/admin/security` actions rather than guessing.
- Approve inserts the main role via `attachExistingLogin`, then deletes the row. Dismiss never calls `deleteUser`.

**Open choices, narrowest taken:** (1) the spec said service-role only, so the harness proves no client role can read or write, not that a card-holder reads it directly; if t3 wants a direct card-governed read, it needs a grant and a `has_permission(<security activity>)` select policy (options: keep service-role only (taken); add select for the card; add select for the card plus an own-row select for the asker). (2) Row removal on approve (spec) vs keeping an `approved_at` column: deleted, as specced.

Harness: `supabase/harness/0567_shelter_access_requests_harness.sql`.
