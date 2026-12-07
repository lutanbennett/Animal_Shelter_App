# Settings tiles are grouped, and three /admin pages stay where they are (#adnav)

Lutan asked on 2026-12-06 for the admin navigation to be grouped.

## Grouping

The four groups (Facility, Medical reference data, Daily operations, System) are the
backlog item's starting shape, and are his to change.

`SectionTile` has an optional `group`. It is layout only: the page filters tiles by
card first, then headings are drawn for what is left, so a group can never hide a
tile and an empty group has no heading. Tiles with no `group` render as one grid, so
Management and Operations are unchanged. Groups are by subject; none names a role.

## The three /admin pages not on the Settings index

- `/admin/website`: stays on Management. Its section is not Settings; it is the
  shelter's running public content, edited with the rest of the Management work.
- `/admin/shop`: stays on Management, beside the merchandise shop.
- `/admin/role-draft`: stays off both. It is a preview reached from the role's own
  home preview (`/home/[role]`), not a setting anyone looks for.

The URL prefix therefore does not say which menu a page is in. Moving URLs was not
part of this item.

## Later screens

A storage allocation or file-settings screen under `/admin` would go in System.
