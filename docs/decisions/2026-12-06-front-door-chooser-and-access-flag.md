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

**2. The badge is a plain yes, and the chooser's three states are not wanted
here.** The chooser distinguishes *open*, *closed* and *no address* because it
links through the handoff, which refuses a closed shelter (`closed`) and one with
no primary address (`no_address`). **This card's link is the shelter's plain
address, which refuses nobody**, and the card already says separately whether the
shelter has an address and whether it is closed. A three-state badge here would
duplicate what is on screen and imply a gate that does not exist. The backlog
item asked for three states; this is a deliberate departure from it, for that
reason.

## How it was checked

Driven in real headless Chrome through `scripts/lib/driven-session.mjs`, not read
in the preview pane, which misreports a page loaded directly by its address.

A login made both a product administrator (`scripts/add-product-admin.mjs`,
against dev) and a shelter role holder: header showed `Open the console` and no
`My shelters`; of the two shelters listed, **exactly the one it held a role at was
badged**. That last part is the discriminating case — a wrong wiring badges all of
them and still looks plausible.

Then the regression case, which is the one this change could break: a `volunteer`
login, holding a role but no console. It still saw `My shelters` and no console
link — unchanged.

The product-administrator row added to the shared dev database for the test was
removed afterwards.
