# Placement timeline: what the build settled (#rtmln t4)

The design is `2027-01-01-animal-timeline.md` and the Medical build `2027-01-02-medical-timeline-build.md`; nothing there
is re-opened. Same page (`/residents/[id]/timeline`), same `Timeline` component, zoom and day card. No migration.

## The switch

A drop-down (`TimelineSwitch`) beside the heading, offering only the timelines this login may open, kept in the address
as `?view=medical|placement` next to `?zoom=`. An address asking for one the login cannot open falls back to the one it
can. It is not drawn when only one is open.

## The tile and the page

The hub tile and the page open when the login may open **either** timeline: Medical as before (a medical kind), or
Placement, which needs `resident.record` at read (`SECTION_READS.housing`, the housing history's own activity). Opening
the hub already requires that activity, so in practice every hub reader now gets the tile. That is the honest result of
"each kind asks its own page's activity", not a choice.

## Which activity each kind asks (`PLACEMENT_KIND_READS`, `src/lib/timeline/placement.ts`)

| Kind | From | Activity | Opens |
| --- | --- | --- | --- |
| Origin | `residents.group_origin_id` | `reference.origins` (what `/admin/origins/[id]` asks) | the origin's page |
| Intake, move, foster, return, adoption, deceased | `placement_history` | `resident.record` (housing) | the housing history |
| Hospital (red bar, start to end) | `SendToHospital` placement | `resident.record` | the housing history |
| Adoption update | `adoption_updates` | `resident.record` (its section) | the update's own page, with its photos |

Both `ReturnFromHospital` and `ReturnToShelter` are drawn as "Returned". `DeceasedInError` (a withdrawn death) is not
drawn. The origin is drawn on the intake date (else the first placement), since an origin carries no date of its own.

## "Approved" adoption updates

`updateIsApproved`: an update is left off while it is **waiting for staff**, that is offered to the website
(`share_publicly`) with its words not yet answered (`text_approval` null), the same test the review queue counts. Once
staff answer (public or private only) it shows; an update staff recorded as private never enters the queue and shows.
Proved on dev with an inserted waiting update (`WAITING-PROOF rtmln t4`), which stayed off.

## Found, not fixed

- The brief asked for a proof with "a login that cannot see updates". Updates are read under `resident.record`, the same
  activity as placements and as the hub itself, so no login can read placements but not updates: a login without it
  cannot open the animal at all. The proof used a management login and a login holding only `view_health_schedule`.
