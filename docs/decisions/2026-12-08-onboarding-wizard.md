# The onboarding wizard (#onbwz)

Asked by Lutan on 2026-12-06. Built as one page, **Settings → Set up your shelter** (`/admin/setup`), with a link on
Settings and, while no role holds a card, a banner on the Admin's My tasks page.

## The step list, and why that order

17 steps, taken from the pages and actions that own each setting (`src/lib/onboarding/steps.ts`):

| Group | Step | Done means | Counted |
|---|---|---|---|
| Team | Who can do what | some role holds a card | essential |
| Team | Add your people (needs the first) | a live login on a role that is not Admin | essential |
| Connections | Google Drive | the Drive check answers | essential |
| Connections | Google Calendar | a live connection | when needed |
| Facility | Zones | an internal zone that is not protected | essential |
| Facility | Enclosures (needs zones) | an enclosure that is not protected | essential |
| Facility | Facility map (needs zones) | a plan uploaded | when needed |
| Medical | Units, medicines, vaccinations, procedure types, blood test types, diets | any row | when needed |
| Daily | Stocktaking | never ticked: both switches start on | when needed |
| Public | Website, shop links | some words; a link | when needed |
| Public | Sign-in buttons | the shelter has chosen | when needed |

Cards come first because until then the shelter is one person. The rest follows the Settings groups of
`2026-12-07-admin-nav-groups.md`; "Public" holds the pages that group leaves on Management plus sign-in buttons.

Not steps: system status, recent changes, assistant log (logs), role-draft (a preview), correct an intake date
(a correction tool), facility Google routes (they are the connections).

**Not the Admin's to set**, so said on screen rather than listed: the shelter's name, languages, web address,
receipt numbers and whether the website is public. They are set in the product console.

## Progress

Derived on every load (`src/lib/onboarding/facts.ts`), stored nowhere. No migration.

## A step a shelter does not want

**Optional, not skippable and not hidden.** Five steps are essential and are the only ones counted. Every other
step is listed with "Only if…" on screen and never counts as unfinished. Hiding needs the app to guess what a
shelter will do; a Skip button needs somewhere to remember it.

## The card step

Offers three roles (Manager, Care team, Medical team), every card shown and ticked, names editable, a role or
card removable. Nothing is written until the press. The press calls `createRole()` and then `addCard()` from
`src/app/admin/who-does-what/actions.ts`, the actions Who does what's own buttons call, so the database's rules
and the authenticator-app step apply. Skipping grants nothing. Drawn only for a login those actions accept.

The suggested card keys are a list in `src/lib/onboarding/default-roles.ts`. Labels, descriptions and "also gives"
come from the live catalogue. Nothing reads the list to decide access, and no role is looked up by name.

## Not built

- The offer is only shown while no role holds a card. If a press partly fails, the page lists what failed and
  the rest is finished in Who does what.
- Drive and calendar are connected with the existing Google control, repeated on the page; it returns to Settings.
- No user manual topic.
