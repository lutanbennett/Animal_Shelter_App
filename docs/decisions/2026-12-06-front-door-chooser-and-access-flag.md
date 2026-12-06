# The front door's chooser link, and the console's access flag

**2026-12-06, `#cjnav`.** A login that can use the product console no longer
sees the *My shelters* button on the CooperJaidee front door; instead, each
shelter card in the console says whether that login holds a role there.

## What was asked, and the two wrong answers before the right one

Lutan: *"on the CooperJaidee home page, if I have console access it doesn't need
to show the my shelters link as i can access the shelters through the cooperjaidee
console."*

**My first answer was to relabel rather than hide**, on the grounds that the
chooser was the only one-press route into a shelter and removing it would slow
him down. **That was wrong, and he corrected it**: *"the console has a link to
the shelter in each card."* It does — `ProductAdminPanel.tsx` draws
`{host} · visit site` on every card with an address. So hiding the chooser
strands nobody.

**The second wrong answer was to hide it and add an "open this shelter" link**,
which would have duplicated the link that was already there.

**His own suggestion is what shipped**: *"maybe a flag on the console shelter
cards that shows if I have access."* That is the piece that was genuinely
missing, and the reason is worth keeping:

> The chooser was doing **two** jobs — saying **which** shelters are yours, and
> getting you **into** one. The card's existing link already does the second,
> for every shelter. **Nothing anywhere did the first.** Add the flag and the
> chooser is genuinely redundant rather than merely hidden.

That is why this change is lossless rather than just tidier, and it is why the
flag is not optional polish to be dropped if time is short.

## What it is made of

- `src/app/platform/layout.tsx`: the chooser link is drawn when the login holds
  a role at some shelter **and** has no console of its own. `frontDoorAccess()`
  already returned both facts, so nothing new is asked of the database.
- `src/app/platform/page.tsx`: `my_shelters()` joins the `Promise.all` the page
  already does, and the shelter ids are passed to the panel.
- `src/app/platform/ProductAdminPanel.tsx`: a badge on the card and on the
  opened shelter's own header.

## Why no card, and why that is not an oversight

`my_shelters()` **takes no argument and answers about `auth.uid()` only**. The
flag therefore tells the caller about the caller: there is nothing it could
reveal about anybody else, and no activity for a card to govern. The console's
own gate (`is_product_admin()`) and every write's aal2 requirement are untouched.

**Hiding a link was never the gate and still is not.** The volunteer login in the
test plan hit `/platform` directly and got the wrong-door page, exactly as before.

## Two traps, both of which would have looked right

**1. `has_admin_role` and `has_admin_login` are not this.** Both are already on
`ShelterRow` and both are facts about the **shelter** — whether it has an Admin
role, and whether anyone holds it. Wiring the badge to either would have marked
every properly set-up shelter as the reader's own, which would read perfectly on
a console where most shelters are set up. The prop carries a comment saying so.

**2. The badge needs the chooser's states after all, and the reason it first
did not is worth keeping.** While the card's link was the shelter's plain address,
which refuses nobody, a plain yes was right and a three-state badge would have
implied a gate that did not exist — so this file argued against the three states
the backlog item asked for. **Then Lutan asked for the handoff** (below), and that
changed the premise rather than the judgement: the handoff *does* refuse a closed
shelter (`closed`) and one with no primary address (`no_address`), so a badge
promising a way in would bounce. The badge is therefore a **link** where the
handoff would succeed and a plain **"You have access"** where it would not. The
lesson is that the wording and the destination are one decision, not two.

## Straight in, one press

Lutan, the same day: *"can we also mint the token for access from the console too.
An admin should have an easy access in not two authentication steps."* Before this,
a console holder reached a shelter through the card's `visit site` link — the
shelter's own address — and signed in again there, because the session belongs to
that host and not to the front door.

So where the login holds a role and the shelter can be opened, the badge **is** the
way in: a link to `/platform/handoff?shelter=<id>`, the same route the chooser
uses (#sgnwf step 4).

**This widens nothing, and the reason is where the gate lives.** `handoff_mint()`
in the database refuses to mint for a login that holds no role at the shelter, and
refuses to redeem on any other shelter's host (migration 0475, service_role only).
That rule does not care which page asked, so adding a second caller adds no
privilege. Measured rather than assumed: asking the route for a shelter this login
holds no role at came back `not_yours`.

The `visit site` link is kept. It goes to the shelter's public site, which is a
different thing from going in as yourself.

**What this does NOT remove is the authenticator.** The handoff saves the second
*sign-in*, not the second *factor*: an action at the shelter that needs aal2 still
asks for the code there, exactly as the console's own writes do here.

## How it was checked

Driven in real headless Chrome through `scripts/lib/driven-session.mjs`, not read
in the preview pane, which misreports a page loaded directly by its address.

A login made both a product administrator (`scripts/add-product-admin.mjs`,
against dev) and a shelter role holder: header showed `Open the console` and no
`My shelters`; **of the 22 shelters the console listed, exactly one carried a way
in** — the one it held a role at. That is the discriminating case, and the count is
what makes it evidence: a wrong wiring badges all 22 and still looks plausible.

Pressing it answered `302` to
`https://test.lannacare.org/auth/handoff#t=<43 base64url characters>` — the token
minted, in the fragment, never in the path or a query. Asking the same route for a
shelter the login holds no role at answered `not_yours` and sent it back to the
chooser.

Then the regression case, which is the one this change could break: a `volunteer`
login, holding a role but no console. It still saw `My shelters` and no console
link — unchanged.

The product-administrator row added to the shared dev database for the test was
removed afterwards.
