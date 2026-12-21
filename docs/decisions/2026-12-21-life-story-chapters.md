# The chapters of one animal's life story, and which have a public data path (#lifst t2)

2026-12-21, `claude/life-story-chapters`. A report: no migration, no page, no change under `src/`.
Measured on `origin/main` (migrations to `0596`, the views' latest definitions, and the code that reads them).
The 2026-12-16 claims on the item were re-checked, not copied.

## In plain English, for Lutan

The one-page story needs eight chapters. **Three can be shown publicly today** (arrival and bio, the
approved after-adoption updates, and the adoption date, with its gate). **One is half there** (photos, but
not the rescue photos or videos). **Four have no public data path at all**: the origin story, updates while
the animal is at the shelter, fostering, and the adoption as an event with a picture. So the page is the
small part. Most of the work is data underneath it.

Nothing here changes who may see what. The public gate stays as you set it on 2026-12-16: only animals
the shelter marks public are shown, and the whole history is an in-app view behind its own card. The public
page only gains chapters that were approved for publishing. An animal who has died shows nothing publicly,
as today.

| Size | Chapters |
| --- | --- |
| Page only, on existing data | arrival and bio; after-adoption updates; adoption date (as a date only) |
| Needs a public view (one migration each) | photos by chapter; updates while at the shelter; fostering periods |
| Needs a new concept | the adoption as a dated event with a picture; a dated shelter-update log, because notes today are single columns on rows with no dates |
| Depends on `#ostry` | the origin story and its photos and videos |

## The chapters

Gate wording: `public_ok` = text approved for the website (`text_approval`, 0343). "Public" = readable
signed out through a view granted to anon.

| # | Chapter | Where it lives | Public path today? | Approval gate | Missing to show it |
| --- | --- | --- | --- | --- | --- |
| 1 | Origin story | `group_origins` holds only a name (0001, per shelter since 0403); resident `bio` is the nearest thing | **No** | n/a | Everything: `#ostry` adds the story and media to the origin, then a public view of it |
| 2 | Origin photos and videos | `attachments` (`media_kind` photo/video, 0229) | **No** (`public_resident_photos`, 0231, is photos only and carries no chapter) | photo gate in the view, medical files excluded | A way to tag a file as origin media, then a public view (`#ostry`) |
| 3 | Arrival, bio, temperament | `residents` via `public_resident_cards` (latest 0571) | **Yes**: `intake_date`, `bio`, `temperament_notes` | text masked unless `text_approval = 'public_ok'`; row only for the current shelter | Nothing. `/adopt/journey/[id]` already draws it |
| 4 | Updates while at the shelter | Free-text note columns on residents and visits; no dated log. Hashtag registry `resident_note_sources` lists note boxes but is access-controlled, not public | **No** | none exists | A dated, publishable update concept with its own approval, then a public view. A new concept, not just a view |
| 5 | Fostering | `placement_history`, `placement_type = 'Foster'` (start date, open or ended) | **No**: no public view reads it. `/foster` is a site page about fostering | none | A public view of a resident's foster periods (dates only, no carer), gated like the cards |
| 6 | The adoption | `placement_history`, `'Adopt'` | **Partly**: `public_recent_adoptions` gives the date, name, species and photo, **only for the last 90 days and only while the placement is open** (0061, rebuilt 0343) | resident public, not deceased | A longer window or a permanent view; a dated adoption event with a picture is a new concept |
| 7 | After adoption | `adoption_updates` + `attachments` | **Yes**: `public_adoption_updates` (photos and video, newest first, no dates) | `share_publicly`, `text_approval = 'public_ok'`, resident public, not deceased | A date column if the page wants a timeline (decision 2026-10-16 left it off deliberately) |
| 8 | Photos on sub-pages | `attachments` | **Partly**: `public_resident_photos` (photos, medical excluded); videos are not in the view | as chapter 2 | A video view and a chapter tag; the sub-page pattern is also wanted on ready-for-adoption pages |

## Two gates that must not be merged carelessly

- `/adopt/journey/[id]` reads `public_recent_adoptions`, so a resident who is not adopted is a 404.
- `/adopt/[id]` reads the available-now gate. One page needs one question, "may this animal be shown
  publicly at all", with each chapter drawing only if it has something approved to show.
- `public_resident_cards` has no filter on `is_public_visible` in its own `WHERE`; the page-level gates do that
  work. A new combined page must ask for it explicitly.

## What the 2026-12-16 measurement got right and what moved

Confirmed: updates after adoption public (video included); bio, temperament, arrival public; origin story
absent; shelter-stage updates have no view; fostering has nothing per animal; adoption is a status change
read through a 90-day view. **One refinement:** the adoption date is public today, but only for 90 days.

## Suggested order (for the planner to file, not filed here)

1. `#ostry` (origin story and tagged media), the largest dependency.
2. A public foster-periods view (small migration).
3. A dated, approvable shelter-update concept (new concept; needs a design chat first).
4. A permanent adoption event view, then the single page that reads all of it.
