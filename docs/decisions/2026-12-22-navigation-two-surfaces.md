# Navigation: two surfaces, six hubs, and a personal layout


Written from a design session with Lutan, 2026-12-22. Everything measured below was read in the main
checkout that day (`main` @ `a44c489a6`); nothing here is from memory.

## What he asked

*"design session with me to discuss structure of the navigation for admin, it's a bit out of control"*,
and then, widening it: *"It's wider than just admin, the whole interface for an admin role is almost
impossible to find anything"*.

## What was actually wrong

**The thing that makes this app navigable is card filtering, and Admin bypasses it.** Every other role's
home is built from the cards it holds (`src/lib/home/tiles.ts`). Admin holds no cards, so there is nothing
to build a home from, and `src/app/home/page.tsx:41` redirects Admin to `/admin`. **Admin is the one role
with no home screen**, and so the one role that sees every doorway unfiltered.

Counted on the day:

- **90 links in the sidebar** for an Admin — 7 at the top, **79 in the subject accordion**, 4 pinned at the
  bottom. The accordion (`src/lib/menu/subject-menu.ts`, added by `#mgnav` on 2026-12-09) holds 82 paths of
  which 79 draw for a login that opens everything.
- **68 tiles across three hub pages** — Operations 16, Management 33, Settings 19.
- **Five different grouping vocabularies over the same material**: the sidebar's 7 subjects, Management's 5
  groups, Operations' 4, Settings' 4, and Set up your shelter's 7.
- **The two systems are duplicates, not complements: 59 of the 63 unique hub-tile links are also sidebar
  links.** Only 4 pages are tiles-only; 23 are sidebar-only, and 15 of those 23 are sub-pages of something
  already on a tile (six under Bills, four under Medical, the five imports).
- **The accordion shows one group at a time.** `open={g.items.some((i) => i.href === current) || undefined}`
  — a heading is open only while you stand on a page inside it, nothing remembers what you opened, and the
  group closes behind you when you leave. So 79 links sit behind seven shut headings.
- **The same pages are hand-maintained in four lists** — the route registry (82 entries), `SUBJECT_GROUPS`
  (82 paths), the three hub pages' tile arrays (63 hrefs), and the setup steps. **They disagree because
  nothing makes them agree.** Five real pages are in no registry at all: `/residents`, recent changes, the
  assistant log, security and set-up.

**And the deeper finding: three attempts in three weeks, each adding a surface and removing none.** `#adnav`
(7 Dec) grouped the admin tiles; `#mgnav` (9 Dec) added the complete subject menu; `#ainav` is the third.
Built as it stood, `#ainav` would have been the fourth place to look.

## The decision

**Two surfaces, each with a job the other cannot do.** Lutan's three reasons for keeping classical
navigation, in his words: *"how does a user browse for a function that they dont know the name of, also how
do they get to something to be able to pin it as a favourite and third some people dont like using AI and
prefer to navigate"*.

| | Home | Left-hand menu |
| --- | --- | --- |
| For | you know what you want | you don't know what it is called |
| Holds | pins, five most recent, the AI harness, the review hub's waiting counts | everything, grouped |
| Fails when | you cannot name it, or the model is slow or absent | you have ninety links |

**Six hubs: Residents · Money · Place and things · People · Public face · The shelter.**

- **A sidebar heading opens its hub** — the same technique Operations and Management use today
  (Lutan: *"we could also simplify the accordian by using similar technique as the operations and
  management use today where they open up a navigation hub for the subject"*). The hub page is the
  browsable surface, because it is the only one that carries a sentence of description per entry; a label
  alone is no help when you do not know the name.
- **Medical is a sub-hub under Residents**; Set up is one under The shelter.
- **A group becomes its own nav page only when it earns it**: more than about eight tiles, or it already has
  sub-pages of its own (Bills, Who does what, Set up). **Never a third level.** Findability falls as a tree
  deepens: three levels for 82 pages means three guesses about where something lives.
- **Residents opens the resident list** with its subject tiles on that same page, so the most-opened page in
  the app does not move a click further away.
- **"Animals" becomes "Residents" everywhere** (Lutan: *"Animals needs to be called residents for
  consistency"*). The nav link, the page and the import sheet already say Residents; four user-facing group
  labels said animal — "Animals" in the sidebar, "Animal care" on Management, "Animals today" on Operations,
  "Your animals and people" in Set up.
- **Suppliers live under Money, not People** (Lutan: *"I dont think suppliers belong under people they are
  organisations"*). Measured: `supplier` appears in 27 files under `bills/` and 34 under `management/`,
  against 4 in deliveries and 3 in contacts. **The rule it implies: an organisation lives with the work it
  is part of** — vets under Medical, suppliers under Money — rather than in a bucket of names.

## The page is the unit

Lutan, settling it: *"The navigation hub takes you to a page, that page is the key so the navigator will be
looking to take you to a page not a hub"*.

- **The navigator routes to pages, never to hubs.** This is what makes a per-person layout safe: rearranging
  hubs cannot break the navigator, because the catalogue still points at the same page.
- **Each page declares its home hub in one registry**, and the sidebar, the hub pages and the navigator's
  catalogue are all derived from it. Four hand-maintained lists become one, and they cannot drift.
- **Cross-listing: every page has exactly one home hub, and any number of other hubs may list it.** This
  already exists and is deliberate — `subject-menu.ts` says *a path in two groups, or a page that sits on two
  hubs, is deliberate: both entries show*, and `/admin/website` and `/admin/shop` already appear on
  Management. A listing is the same tile, not a differently-labelled copy. **Homes first, cross-listings
  added later as needed** (his instruction).
- **The manual must name pages, not paths.** 184 places in `src/lib/manual/en.ts` name a menu location — 85
  "Management →", 54 "Settings →", 22 "Operations →", 23 "in/under Settings". They break under this change
  whatever we do, since Management stops existing as a navigation idea.

## A personal navigation layout

Lutan: *"give the admin the freedom to set up their own navigation but it would require strict rules around
all items must be shown"*, and then the shape: *"a page that has the groupings in boxes and the user can drop
and drag items from one box to another to change their nav hubs, it would also need a replicate button to
allow them to replicate a nav item to add it to more than one box but delete would only work for a replicated
nav item not the original"*.

- **Keyed to the login that changed it**, so it can never take anything away from anyone else. His reasoning:
  *"it's keyed to the user that changed the navigation for themselves"*.
- **Delete only ever removes a replica.** Drag moves an original from one box to another, so **every original
  is always in exactly one box**. "All items must be shown" therefore holds *by construction* — the editor
  cannot express a layout that strands a page, so there is nothing for a check to refuse. This is a better
  mechanism than a validation rule.
- **A replica is the same page** — same label, same icon, same page behind it. Not a copy that can drift.
- **A new page lands in its default hub in every profile, flagged as new**, and can be moved from there.
  Lutan: *"when we create a new page we will add it to a default nav hub and it will drop into all admin's
  navigation profiles in that nav hub, the individual admins can then rearrange later if they prefer it
  somewhere else"*.
- **It needs one small table keyed on the login**, the same shape as the two that landed on 2026-12-21 for
  pinned cards and recent visits (`#ainav` t1).
- **The layout never widens access.** A row for a page the login's cards do not open is simply not drawn —
  the same render-time re-check as pins (`#ainav` t2). Lutan is right that for Admin the case cannot arise,
  since Admin's access is the `perms.isAdmin` short-circuit; the check is there so this can extend to other
  roles later without being redesigned.
- **This does not replace the default arrangement, it sits on top of it.** There has to be a default for a
  new shelter, for a new page, and for whoever never opens the editor — and the manual can only describe
  that one.

## Six judgement calls he delegated

*"not sure, use your best judgment and we can look at it and adjust later if needed"*:

1. **Stock stays together under Place**, with the hub renamed back to **"Place and things"** (the app's own
   older label). Splitting the two stock views from the counting that feeds them — stocktake, deliveries,
   stock between counts — would be worse, and "what have we got, do we need to buy" is one job. Medication
   stock and diet stock are the **first two cross-listings** when wanted, onto Medical and feeding.
2. **"System" becomes "The shelter"**, which is more than a rename: as a leftovers bucket it had the same
   fault as the Settings group it replaced. Given the meaning *things about the shelter itself*, it absorbs
   three greys honestly.
3. **Foundation papers and board ids** → The shelter: the shelter's own registration and officers.
4. **Recurring jobs** → The shelter: it defines everybody's daily tasks, so it belongs to no one subject.
5. **The management dashboard** → The shelter. Read on the day: a month report of intakes, deaths,
   sterilisations, vaccinations and costs. "How the shelter is doing", not a subject.
6. **The review hub is not a subject.** It is everything waiting for a person, which is the home page's job,
   so its counts go on the home; `/review` stays as its own screen.

**The shelter will run to about fourteen entries and so needs a second sub-hub** — connections and files is
the natural seam. That is a count to check against the real list, not a decision taken here.

## What this supersedes

- **The three hub grids stop being a second copy of the menu.** They become the browsable view of a subject.
- **Operations and Management stop existing as navigation ideas.** They are audiences — field work versus
  office work — not subjects, and a shelter that names its roles whatever it likes cannot be expected to know
  which of the two its job lives in.
- **Settings dissolves into the subjects.** A setting sits with the thing it configures: vaccination types
  under Medical, diets under feeding, enclosures under Place and things. Only genuine plumbing stays behind.
- **`#mgnav`'s subject accordion, three weeks old, is largely undone** in favour of headings that open their
  hub. Its requirement — a complete menu — is met on a different surface, and meeting it means **the 23
  sidebar-only pages must be added to the hubs**, which is the real work in this change.

## What it does not change

- **Cards decide access, always.** Everything here is layout: which box a tile sits in, and in what order.
  Nothing in it grants or denies anything, and the personal layout is per-login precisely so that it cannot.
- **The Admin bypass is untouched.** Admin's access remains the `perms.isAdmin` short-circuit.
- **Nothing becomes reachable only through the navigator.** The catalogue is generated from the same registry
  the menu draws from, so the two cannot drift apart — which is `#ainav`'s own caveat made structural.

## Costs recorded on purpose

- **Any page becomes two clicks instead of one.** Correct only because the home gains pins, five recent and
  the harness, which cover the pages you reach for often.
- **184 manual references to a menu location have to be rewritten** to name pages.
- **23 pages must gain a hub** or the completeness `#mgnav` bought is lost.
