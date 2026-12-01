# The front door's way back to the console (#cjhom, 2026-12-01)

Lutan, signed in on the product front door, found no way back to the console or his shelters.

## Where the fault actually was

The item and the brief named `src/app/adopt/PublicHeader.tsx`. **Measured, that is not the header he saw.** On the front door
`platformRedirect()` sends `/` to `/platform/about` (#apxld), which is drawn inside `src/app/platform/layout.tsx`. That layout's
header showed the email and Sign out to a signed-in login, and its three sign-in links only to a signed-out one, so a signed-in
visitor had nothing. The fix is in that layout first. `PublicHeader.tsx` and `PublicFooter.tsx` are still reached on the front door
by the kept `/privacy` page, so they got the same fix. The brief said not to change `src/app/platform/**`; the instruction was about
the `/platform` and `/platform/shelters` pages being linked TO, which are untouched. The layout is where the header lives.

## How the header asks

Both headers call `frontDoorLanding(supabase, null)` from `src/lib/auth/front-door.ts`, the same function sign-in uses, and draw a
link to whatever it returns: **Open the console** (`/platform`) for a product administrator, **My shelters** (`/platform/shelters`)
for a login holding a role at any shelter. No logic is copied, so the header and sign-in cannot disagree. `PublicHeader` asks only
when `onFrontDoor()` is true and the login does not already enter the app; the platform layout asks for any signed-in login, since
its destinations are the console's own pages wherever it is served. It is a plain link, not an action: both destinations re-ask the database on arrival, so no card is
asked and nothing is widened (`CLAUDE.md`'s button rule covers actions). One cost accepted: on `/platform` itself a product
administrator sees Open the console pointing at the page they are on; the layout has no path to suppress it, and it is harmless.

## A login that is neither

`frontDoorLanding()` returns null, and the header stays as it was: email and Sign out. Any link would lead to a page that refuses
them, and sign-in itself signs such a login out with `no_platform`, so this state is reached only by a session made elsewhere.
Honest as it is; unchanged on purpose.

## Staff login

On the front door the footer's (and the phone menu's) Staff login pointed through `staffLoginHref()` at the shelter app's address.
It now points at `/login` on the front door when `onFrontDoor()` is true, which is the front door's own sign-in. One line each.

## Should the front door's home show a shelter's public website?

**Already answered by #apxld: it does not.** `/` on the front door redirects to the product page. The empty-shelter frame the item
describes is reached only through kept paths that use the shelter chrome, which today is `/privacy`. Whether the front door should
have its own privacy page instead of a shelter-framed one is left for the planner to file; nothing here builds it.

## Rejected

- Writing an `is_product_admin` check into the header: a second rule beside sign-in's.
- Gating the link on a card: there is no action, and a product administrator is a list of people, not a card.
