# #mrhub t1: the shape of the medicines-and-food hub and the facility set-up hub

Drawn with Lutan on 2026-12-30, one hub at a time, as HTML mock-ups with made-up names and figures. Nothing is built.
His answers, in his words: **"Yes, keep separate"** (today's lists) and **"Yes, both"** (asked: "Do both drawings look right to build from?").

A hub tells you something before you press anything. Each part is drawn, and each control shown, only if the login's cards allow
what the page or action it replaces asks (read from the same place). The hub opens if any one part opens. Admin sees everything.

## Medicines and food (mrhub t2)

**Screen 1, the hub.** A summary line naming what needs attention (runs out soon, below reorder point); four figures: to reorder
now, animals on medicine, animals on a special diet, expected cost in the next 30 days; links to today's jobs; a Medicines list
and a Food list (name, amount left, how long it lasts, animals on it); Add medicine, cupboard order, Diets (recipes); the 7 / 30
day forecast with its date picker, as the stock pages have now.

**Screen 2, one medicine or food** (tap a name). Figures: left (and when counted), days until it runs out, reorder date, animals
on it, cost in 30 days. Sections: stock and reordering, who is on it, settings. A food here is an ingredient (`diet_types`,
what is bought and counted); a diet is a recipe of ingredients, so recipes stay their own pages, reached from the hub.

| Part | Replaces | Asks |
|---|---|---|
| Stock, reordering, forecast, medicines | `/management/medications` | `stock.medications`: read shows, edit for the controls |
| Stock, reordering, forecast, food | `/management/diets` | `stock.diets`: read shows, edit for the controls |
| Who is on it | (from `/operations/medication-list` and `/medical/diets` data) | `medical.prescriptions` read; `medical.diet` read |
| Medicine settings: name, unit, strength, merge, conversions | `/admin/medications` | as that page: `reference.types` edit and the item's stock cell (`canEditItemSettings`) |
| Add medicine button | stays a link to `/admin/medications/new` | that page's own check |
| Diets (recipes) button | stays a link to `/admin/diets` | `diets.settings` |

**Stay as their own screens, linked from the hub:** the medication list (`medical.prescriptions` read), the feeding list and
special diets (`medical.diet` read). Staff use them on a phone while walking the enclosures.

## Facility set-up (mrhub t3)

One screen. A summary line (enclosures over capacity, not placed on the map); figures: zones, enclosures, spaces free
(capacity less animals there), how many are on the map; "Print and put up" (QR codes, playing cards); then each zone with its
spaces free, and each enclosure's animals against capacity and whether it is on the map; add zone, add enclosure, edit the map.

| Part | Replaces | Asks |
|---|---|---|
| Zones and their edit / add | `/admin/zones` | `facility.enclosures` edit |
| Enclosures and their edit / add | `/admin/enclosures` | `facility.enclosures` edit |
| Map status and "Edit the map" | the button to `/admin/facility-map`; the editor stays its own full screen | `facility.enclosures` edit |
| QR codes for enclosures | link to `/enclosures/tags` | `facility.enclosures` read |
| Playing cards | link to `/enclosures/playing-cards` | `facility.signage_print` read |

The daily Enclosures screen (`/enclosures`, who is where) stays as it is. The drawing showed the figures without saying what a
login that may only print sees; the build should show it the print links and no more than its cards read elsewhere.

No migration is needed by either drawing: `enclosures.capacity` and `map_shape` and the stock columns already exist.

## For the planner: page reviews (#pgchk) to hold, not edited here

These review pages whose menu buttons a hub replaces; the halves named are the ones affected:
t29 (`/management/diets`), t30 (`/management/medications`), t84 (`/admin/enclosures`), t85 (`/admin/facility-map`),
t88 (`/admin/medications`), t101 (`/admin/zones`). Not affected, because the pages stay: t32, t35, t40 to t42, t82, t83.
