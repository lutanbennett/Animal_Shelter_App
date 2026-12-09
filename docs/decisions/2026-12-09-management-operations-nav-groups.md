# Management and Operations tiles are grouped (#mgnav)

Asked by Lutan on 2026-12-09. Same mechanism as Settings (#adnav): `SectionTile.group`,
layout only. Tiles are filtered by each page's own guard first, so a group can never
hide a tile and an empty group has no heading. Heading names are the backlog item's
starting shape and are his to change.

- **Events is under Money**, not Running the shelter as the item proposed: the page is
  for fundraising events, and sits with donations and appeals.
- **Who does what** was not in the item's list of 28 (Management has 29 tiles). It is
  under Running the shelter.
- **Heading order follows the tiles**, as `SectionTiles` already does. So a login whose
  own Management or Operations card group leads the page (`landingGroupTiles`) sees those
  headings first, with its cards first inside each. A led tile the page does not list
  has no subject and is drawn above the first heading.

## Not done: whether 29 tiles belong on one screen

Grouping makes them findable. The one clear page-inside-a-page is Board ID copies, which
could be reached from Foundation papers instead of having its own tile. Nothing else
looks worth moving until people have used the headings.
