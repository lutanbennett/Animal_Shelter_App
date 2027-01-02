@AGENTS.md

# Working on this repo

One developer, one machine, **several Claude sessions at once** — each in
its own git worktree, on its own branch, with its own dev server. These
rules keep `main`, GitHub and the dev database in step while two or three
features are built in parallel; follow them without being asked.

## Hard-coded security is forbidden

**Lutan, 2026-10-24, after saying it several times elsewhere:** *"Hard coded security in the system
is forbidden."* *"The only thing that can give permissions to do something in the system has to be a
card — no exceptions."* And, the rule in full:

> *"A role is a placeholder that gets no permissions until a card is assigned.*
> *The cards assigned will define page access and read write permissions.*
> *It's that simple and there are to be zero exceptions to this rule."*
>
> *"New cards will be created for specific activities."*

- **THE SCOPE OF THE RULE: Admin sits OUTSIDE the card system.** Lutan, 2026-10-25: *"I am happy for
  admin access = all to be hard coded"*, *"It should sit outside the card system"*, *"Admin always
  has access to everything"*, *"No matter what cards exist or don't exist."* The rule governs how a
  role's access is **derived from its cards**; Admin's is derived from nothing and Admin is not a
  participant, so *"zero exceptions"* stays literally true **within** the card system. The bypass is
  the `perms.isAdmin` short-circuit in `src/lib/permissions/can.ts` and, in the database,
  `has_permission()`'s `r.is_admin` (`0277_admin_by_flag_and_profile_photo_medical.sql`, which moved `has_permission()`, `is_admin()`, `my_permissions()`, `holds_app_role()` and `reassign_recurring_job()` off the name `'admin'` onto the `roles.is_admin` column that `0275` added; since `0387` `roles_one_admin_idx` is `(shelter_id) nulls not distinct where is_admin`, so one Admin per shelter, and `roles.key` is unique per shelter, so a shelter may name a role `admin`). **Four things follow, each
  closing off a wrong turn:** **(1) Admin is never given cards** — not to satisfy the rule, not to
  make a check pass, not as tidying. **(2) Admin is not debt** — no entry in `mechanisms[]`, no
  baseline, never ratcheted down. **(3) It is not a precedent** — Admin only, all-or-nothing (one further, narrower exception was recorded 2026-11-13: the adopter website account, below);
  nothing else sits outside the card system by citing it. **(4) Do not reimplement it as "Admin
  holds every card"** — the short-circuit returns true *before* reading any cell, which is what *"no
  matter what cards exist"* requires; a card-shaped version silently fails the day a card is added.
  **Removing it would lock the shelter out:** Admin holds no cards on production, and Settings → Who
  does what is the screen you would need in order to give it any. **Settled. Never put it to him
  again.**
- **Forbidden:** any code or column that grants or denies the ability to do something, other than a
  card. A role is exactly the set of cards it holds. Nothing keyed by role may change what a card
  does, or whether it shows.
- **The test:** does it grant or deny the ability to do something, or decide whether a card shows?
  Then it must be a card. Does it only decide layout or ordering (the order roles are listed on an
  admin screen)? Then it is not security.
- **No card for the activity?** Create one. Never write "but there is no card for this" and add a
  fallback.
- **A card applies the access that lets its activity be performed.** It is not a requirement list
  checked against the role, and there must be no state in which a card does nothing.
  The `card-grants-applied` check (`scripts/lib/readonly-checks.mjs`; it supersedes
  `role-cards-coverage`, #911) asks "does any card in the catalogue grant nothing wherever it is
  held?" The answer must always be none. **It passes:** no card in the catalogue grants nothing
  wherever it is held. Measured on production, 2026-11-07, after the `0.43.5` migrations, where it
  answered "Every held card is fully applied wherever it is held". That is a dated measurement, not a
  standing guarantee: re-run `node scripts/check-production.mjs` before relying on it after the card
  set or its grants change.
- **Why it matters:** `cardTile()` in `src/lib/home/tiles.ts` re-checks a card against access the
  card itself applied, and lets the page rules veto it; the tile then silently isn't drawn, with no
  message and no record. That is how faults "come out of nowhere".
- **The scope of the rule: Admin sits OUTSIDE the card system.** Lutan, 2026-10-25, asked directly: *"I am happy for
  admin access = all to be hard coded."* and, deciding its shape: *"It should sit outside the card system."* The rule governs how a
  role's access is derived from its cards. Admin's access is derived from nothing and Admin is not a participant in that system, so
  "zero exceptions" stays literally true *within* it. The invariant, in his words: *"Admin always has access to everything. No
  matter what cards exist or don't exist."* `src/lib/permissions/can.ts` (`if (perms.isAdmin) return true;`, line 69 on 2026-10-28; re-check with `grep -n "isAdmin) return true" src/lib/permissions/can.ts`, answered from `my_permissions()`'s `isAdmin`; the SQL decides Admin by `roles.is_admin`, not the name, since `0277`; confirm with `grep -n "r.is_admin" supabase/migrations/0277_admin_by_flag_and_profile_photo_medical.sql`) satisfies that because it answers before looking at a single cell or card. Admin holds no cards (production,
  2026-10-25), so removing it would lock the only administrator out of Settings → Who does what, the screen needed to give Admin
  cards again: a one-way door. Three things follow, and they close off the three wrong turns:
  - **Admin is never given cards**, not to satisfy the rule, not to make a check pass, not as tidying. Giving Admin every card would
    NOT satisfy the invariant: the day a card is added, Admin would silently lack it. The plan to card-up Admin and then delete the
    bypass is superseded and must not be revived.
  - **Admin is not debt.** It is not a mechanism, carries no baseline, and is never counted down. It is recorded as
    `outsideTheCardSystem` in `docs/hard-coded-security-registry.json`, which the check ignores on purpose.
  - **It is not a precedent.** It is that `perms.isAdmin` line in `can.ts` (the SQL decides Admin by the `roles.is_admin` flag, moved there by `0277`), Admin only, all-or-nothing. Nothing else gets to sit
    outside the card system by citing it.
  Settled. Do not re-open it and never put it to him again.
- **ONE SECOND EXCEPTION, RECORDED 2026-11-13: the adopter/foster-carer website account.** Lutan was offered three shapes
  for the gate (an app login holding one new card scoped by a database rule; a website-only account outside the card system;
  not now), was told in terms that the second would be **the first non-Admin exception to his own zero-exceptions rule**,
  and answered in writing: *"Yes, an exception"*
  (`docs/decisions/2026-11-13-adopter-portal-card-exception.md`). **Its scope, and nothing wider:** a non-staff account that
  (1) signs in on the **public website**, not the app; (2) may post progress updates and photos **only on residents it has
  adopted or fosters**; (3) has them **approved by staff before publishing**; and (4) **can reach nothing else at all**.
  **Like Admin, it is not a precedent:** it is that one account class, and nothing else may sit outside the card system by
  citing it or Admin. **Everything a non-staff account could do beyond posting updates on its own animals stays
  card-governed**, and **staff approval of those updates is itself card-governed.** It does **not** touch the Admin bypass
  and does **not** loosen the rule for any app login. **Shape settled 2026-11-13 (`docs/decisions/2026-11-13-adopter-portal-schema.md`):** an ordinary sign-in holding no role and no card, linked to the contact by its verified email, scoped by the open Adopt or Foster placement (`adopter_may_submit`, 0371); it records itself under `outsideTheCardSystem.websiteAccount` in `docs/hard-coded-security-registry.json`, as a named exception and not debt; `scripts/check-portal-account.mjs` proves a login with no cards reads nothing. The screens are `adopter-portal-app`'s. Settled; do not put it to him again.
  **Dated confirmation 2026-12-06 (`#adrec`, `docs/decisions/2026-12-06-adopter-account-record.md`):** the account class STILL EXISTS. Lutan said *"adopter no longer has an account, it's an anonymous submission"*; what shipped on 2026-12-05 (`#adupd`) is an anonymous form that needs no account, run **beside** the account, not instead of it. The signed-in path is live in code (`loadAdopterScope` in `login/actions.ts`, `complete-sign-in.ts`, `proxy.ts`; `src/app/adopter-update/`) and `adopter_may_submit` (0357, 0371) is applied. The exception is unchanged and its scope is not widened.
- **The target is zero, and the check asserts zero** (2026-10-25,
  `docs/decisions/2026-10-25-no-coded-security-inventory.md`; it replaced the ratchet of
  `2026-10-24-hard-coded-security-ratchet.md`). `node scripts/check-hard-coded-security.mjs` has no
  baselines and counts no rules. It prints `no coded security outside the Admin bypass` only when none
  is left, and otherwise `NOT CLEAN` with each surviving rule named first. Any read of a role by its key
  or of a retired role column, any unrecorded service-role file or environment variable, and, in a
  migration from `0262`, any policy not resolving through `has_permission()`/`is_admin()` or any
  `security definer` function not calling a card or Admin function, **fails the build**
  (its own CI job, `hard-coded-security`, which blocks). A rule that survives today is a *named record*
  in `docs/hard-coded-security-registry.json` under `stillDecidesAccess` with a backlog item, never a
  count; removing the rule means deleting its record in the same change. The counts of callers and
  pages the old check printed are shown under their own heading as card-derived code, not as security.
  What the check **cannot** see: the live database (it reads migration files; use
  `node scripts/check-production.mjs`), a role rule written in a shape its patterns miss, whether a
  service-role call site is guarded, and Cloudflare/Supabase Auth settings. That residue is on you.
- **If a hard-coded rule blocks your work:** record it in `docs/card-access-faults.md` (from `claude/cards-grants-app`; if it is not on `main` yet, say so in your PR), raise it,
  and do not patch around it or add another.

## No code may fall back to a role BY NAME — a different rule from the one above

**Lutan, 2026-10-26:** *"We need to remove the fallback to volunteer profile that keeps appearing, I
want the system to enable full flexibility of roles to be named whatever a shelter wants them to be
named as so having any fallback to a named role will break longer term."*

A shelter must be able to call its roles whatever it likes. So **no line may say "if I do not
recognise this role, treat it as the volunteer"** — or as any other named role.

**This is NOT the hard-coded-security rule, and the difference is the whole reason it needs writing
down.** That rule governs what **grants or denies** access. This one also covers code that merely
**marks or selects content**: being shown the wrong page of the manual grants nobody anything, so
`check-hard-coded-security.mjs` is right to pass it — those files are correctly recorded in
`docs/hard-coded-security-registry.json` as *content marking, not access*. **The check will never
catch this, which is exactly why the rule has to be read rather than enforced.**

- **The test:** does the code name a role key, and does something differ when it does not match?
  Then it is this fault, whether or not it decides access.
- **Widen, never narrow, when a tag does not match.** The safe default is already in the codebase:
  an untagged release note reads as everyone's, so an unrecognised role is **shown** the note, not
  hidden from it. The manual's old `audience.ts` did the opposite — it narrowed a 2IC to the
  volunteer's manual — and that is the shape to avoid.
- **Three things that look like this and are NOT:** a list that fixes the **order** roles appear in
  on an admin screen (`CLAUDE.md` already allows ordering, and an unknown role sorts last rather
  than becoming another role); a label lookup that **falls through to the role's own name**; and
  anything about the public website's Volunteer **page**, which is a page about volunteering and has
  nothing to do with roles.
- **Admin is unaffected.** It sits outside the card system and is decided in SQL by the `roles.is_admin` flag (`0275`, read by the functions since `0277`), not on
  a role name.

## All analysis is by CARD, never by role — a third role rule, and the one about CONCLUSIONS

**Lutan, 2026-10-28, said TWICE in one day:** *"Can we stop analyzing against Roles. All analysis must
be against cards as Roles are just a transient grouping of cards."* Earlier the same day, mid-review:
*"Let's keep the review to cards not roles. As roles are only transient groupings and all will be
updated once we finish the cards."*

**He had to repeat it because the first time was recorded in one document and then broken within the
hour** — the planner wrote the instruction into `docs/card-access-faults.md`, then sized Card review 2
as *"doctor 9, management 10, 2IC 5"*. So it lives here instead, where every session reads it first.

- **The test, before you write any finding, band, brief, backlog note or release note:** if the
  sentence names a role, **would it still be true after the card assignments are rebuilt?** He has said
  they will be: *"I will build all of the card assignments up once we have finished all cards"*. If
  not, it is not a finding. **Restate it as the card that carries the behaviour.**
- **Worked example, from the same day.** *"Five of six roles can download the whole resident list"* is
  not a finding — the roles change next week. *"Eight cards carry the whole-list download, because*
  `src/app/residents/export/route.ts` *asks only* `resident.record` *at read"* is one, and it is
  actionable: you can see which card to narrow.
- **Roles still appear in exactly two places, and NEITHER is analysis:** saying who is affected
  **today**, clearly labelled as transient context; and **ordering** on an admin screen, which
  `CLAUDE.md` already allows. **A count per role measures nothing durable.**
- **THIS IS NOT THE NO-NAMED-ROLE-FALLBACK RULE ABOVE, and the difference is the point.** That one
  governs what **code may read**. This one governs what **a person or a session may conclude and
  report** — prose, tables, bands, briefs. A perfectly card-driven codebase can still be analysed,
  briefed and reported entirely by role, and that is what was happening.
- **IT REACHES THE INSTRUMENTS, WHICH IS WHY PROSE ALONE WILL NOT HOLD IT — AND THE INSTRUMENTS ARE NOW
  MOSTLY CARD-SHAPED.** Every brief and band is written from their output, so their shape matters.
  **Read each one before you describe it** (a version of this passage described them from memory and was
  wrong, and a stream repeated it into a PR body, `#mcvst`, 2026-12-10).
  - `scripts/check-menu-coverage.mjs` **is card-shaped, and has been since 2026-10-28** (#1047 / #1054 /
    #1058, ticked as `#wzukp`). Its first line reads *"Menu coverage, asked of CARDS: which pages can a
    login holding EXACTLY ONE card (and nothing else) reach"*; it takes `--card=<key>`. `--roles` is an
    **opt-in** walk, DEV only, whose own comment calls it *"transient context"*: do not quote it as a
    finding. **There is no outstanding backlog item to make it card-shaped.**
  - `scripts/check-production.mjs` runs the named checks in `scripts/lib/readonly-checks.mjs`. Measured
    2026-12-10: **29 checks; 7 are keyed on a role** (`role-cells`, `role-cards`, `role-cards-coverage`,
    `cards-union`, `fault-residents-lifecycle`, `fault-clinic-visit-save`, and `doctor-cells`), and
    **six of those seven say in their own `asks:` that they are TRANSIENT CONTEXT, not a finding**
    (`doctor-cells` is the exception: a deliberate test-role probe). The card-shaped ones that
    superseded them are `card-grants-applied`, `card-cells-backed`, `card-lifecycle-enclosures`,
    `card-clinic-visit-save`, `fault-maintenance-delete`; the rest ask nothing about access. So it is
    **not** "mostly keyed on roles": quote a role-keyed answer only as labelled context.
- **The shape to copy is already in the repo.** `fault-maintenance-delete` was rewritten on 2026-10-28
  (#1040) from *"which roles hold Do Maintenance"* to *"does any card grant `maintenance.delete`"*.
  Same subject, card-shaped — and it turned a check that reported the intended design as a fault on
  every run into one that **guards a decision**.
- **One modelling caveat worth knowing before you promise a card-shaped answer:** reachability is not a
  property of a card alone. A page can be reached from a tile on the home, through a group doorway, or
  because another card in the set opens the section (`opensAnyIn`). So *per card* means **a login
  holding exactly that card and nothing else** — `node scripts/dev-signin.mjs --cards <card> --port <yours>`
  already models that. Where a page needs two cards together, **report it rather than hiding it**.
- **Admin is unaffected.** It sits outside the card system and is decided in SQL, not on a role name.

## A button is shown only if the login's cards let it do that action

**Lutan, 2026-10-27:** *"If a user cannot perform an action via the card that is assigned the buttons
should not be available for example if I can view residents the buttons should not to edit the
resident should not be visible."* It was raised by the resident photo gallery, which drew Delete,
*set as profile photo* and *move to folder* for a login holding only View residents; the database
refused each press.

- **The rule:** every control that triggers an action — button, link, form, menu item — is drawn
  only when `can(perms, <activity>, <level>)` is true, where `<activity>` is **the one the action's
  own server check or RPC asks**, read from the same place, so the control and the action cannot
  disagree. Find it in the action file (`can(perms, …)`) or the RPC body (`has_permission('…')`);
  never guess it from the control's label. Pattern: `SECTION_READS` for the hub's tiles
  (`docs/decisions/2026-10-26-resident-hub-tiles-follow-cards.md`); a gallery or other shared
  component takes a `can…` prop that **defaults to false**, so a caller that forgets offers nothing.
- **Hiding is the courtesy, never the security.** The server and database checks stay exactly as
  they are. Never remove or weaken one because its button is now hidden.
- **The one named exception: the review hub (`/review`), 2026-12-20.** It draws a count for a queue the login's cards do not open, with a padlock and no link, because Lutan
  asked for it (2026-12-19: a reviewer should see a queue growing without holding its card). It is **the number only, never a name, preview or hover**, it is opened by a card of its own
  (`hub.waiting`), and the queue's own address still refuses. Nothing else borrows it (`docs/decisions/2026-12-20-review-hub-shape.md`, section 5).
- **Not a licence to name a role.** The gate asks a card-derived activity, never a role key or name
  (the two sections above). **Admin sees everything** through the `perms.isAdmin` short-circuit in
  `can.ts`, unchanged.
- **Before you finish a page,** list its action controls and the activity each one's action asks. A
  control you pass and leave ungated goes in your decision file as *found, not fixed*, with the file
  and the activity it should ask.

## Document first: ask what the document could have filled in

**Lutan's guiding vision, 2026-12-14** (`docs/decisions/2026-12-14-document-first.md`), given as
*"a guiding vision to aspire to for all the work we are doing"* and explicitly **not** a backlog
item: *"loading a document will automate the majority of the work in the system… a user can take a
photo of a bill and the recognition does 90% of the work related to data - creating records,
matching things etc."*

**This is a direction, not a gate. No PR is blocked for not achieving it.** It changes what you
consider in scope while you are already in the file.

- **The question, asked of any feature that takes a document in:** *what else could this have
  filled in, that the person is currently typing by hand?* His examples: a bill that creates the
  vet visit (`#obvst`), a bill that creates a delivery that adds to inventory.
- **The manual way always stays.** He said so in the same breath. Automating a path is never a
  reason to remove its manual twin.
- **90% is the target, and the last 10% is a QUESTION, not a silent guess.** Do what can be done,
  show what was done, ask about what was ambiguous. Guessing to reach 100% is worse than asking.
- **Duplicates are the risk this creates**, because one real event can arrive twice from two
  documents, in either order. `#obvst.t2` states the rule: whichever document arrives second
  attaches to the event the first one recorded.
- **Where we are, measured 2026-12-14:** eleven API routes take a file upload and **none reads the
  file's contents** - every document-first thing we have (the blood work loader, the bills
  converter) lives in tooling outside the app. So the extraction is proven; the product surface is
  not. Size work from that, not from "can we read a bill".

- **The recognition is NOT here yet, and that is not a reason to design around its absence.**
  Lutan, 2026-12-14: *"we should always consider in our design how can we make the system capable
  of achieving the vision assuming the system will end up with that capability."* It hangs off
  `#z04wr` (run our own AI model) plus a hardware purchase. He is not asking you to build it
  early - he is asking you not to build things that have to be torn out when it lands. Four
  concrete forms, all **design instructions and not claims about today's code**: keep the
  original document and not only the values read off it (a later model gets re-run over documents
  we already hold); record whether a value was typed or extracted, so a re-run cannot quietly
  overwrite a person's own edit; let the model fill **the same form a person uses** rather than
  giving it a write path of its own (`#updct`'s one-door shape); and keep creation idempotent, as
  `#obvst.t2` requires.
- **The quiet trap: a screen that only makes sense with a human typing into it.** Nothing fails
  and nothing is logged - the vision just becomes expensive to reach. Ask of any form you build
  whether something other than a person could fill it.

## Times are quoted in Thai time, never UTC

**Lutan, 2027-01-03:** *"I am working from Thailand so times quoted need to be Thai time not UTC."*

- **Any time you say to him or write for him is Thai time (ICT, UTC+7)**, marked as such (`00:28 Thai time`).
  That covers chat, status updates, PR bodies, reports, backlog notes and decision files.
- **Tools report UTC** (`date -u`, `gh`, CI, Cloudflare, Supabase, `time-pages.mjs`): add 7 hours before you quote
  one, and mind the date, which rolls over at 17:00 UTC.
- **Machine-read fields keep the format they already have** (the `stream-usage:` comment's `started=` and `merged=`, JSON
  timestamps, migration names), so scripts reading them are not broken. This rule is about what a person reads.

## Where am I?

First thing in any session: `git rev-parse --show-toplevel` and
`git branch --show-current`.

- **`C:\Development\Animal_Shelter_App` is the main checkout and is only
  ever on `main`.** It is the sync and merge station, not a place to
  build features. If you are here and asked to build something, create a
  worktree for it (below) and tell the user to open a session on that
  folder — do not branch in this checkout.
- **`C:\Development\Animal_Shelter_<feature>` is a workstream**: branch
  `claude/<feature>`, port from its `.port` file. Feature work happens
  here, and only work for *this* feature. If there is a `.brief.md`,
  that is the task — `/plan-day` wrote it from the backlog item — so read
  it before anything else.
- **`C:\Development\Animal_Shelter_Backlog`** is the backlog branch (below).

## Workstreams

`git worktree list` is the registry: every `claude/*` branch has a
worktree and every worktree has a live session or a PR waiting. Aim for
two or three at once; more than that and merging becomes the bottleneck.

1. **Start one:** `node scripts/worktree.mjs new <feature>` in any
   checkout. It branches `claude/<feature>` from `origin/main`, copies
   `.env.local`, runs `npm ci`, records the next free port in `.port`
   and writes a gitignored `.claude/launch.json` aimed at that port.
   Never branch from another feature branch. **Then the session: `/plan-day`
   creates the worktrees and briefs and names, per stream, the folder, the
   port and the model and effort to set. **YOU OPEN EACH SESSION YOURSELF BY
   DEFAULT; the planner starts them only when you ask it to, and then with the
   dials already set.** His instruction, 2026-12-04: *"I want the option to
   either ask you to start them or start them myself"*, and *"The default should
   be start them myself unless you are asked."* **So the planner hands back the
   list and stops: it does not ask every time, and it never starts them
   unprompted.** This REPLACES a line that said
   starting them was ruled out by a decision of 2026-11-03 — **he says that was
   never a decision, and his account outranks the file**; a planner had in any
   case been starting them for him in the days before this was written, so the
   rule and the practice had drifted apart, exactly as they had over
   merge-on-green. The session's first
   move is to read `.brief.md`; `node scripts/worktree.mjs dev`
   starts `next dev` on its port, and so does `preview_start` with `name: "dev"` (a checkout
   without the file gets one from `node scripts/worktree.mjs launch`). (`/plan-day` picks the day's workstreams from the backlog
   and creates them.)
2. **One feature, one branch,** commit as you go. `.githooks/post-commit`
   pushes every commit and `.githooks/post-merge` every merge or pull
   (git runs no hook at all for a merge that stops on conflicts — the
   commit that resolves it is what pushes), and `worktree.mjs sync`
   pushes as its last step. Prefer new commits over `--amend`/rebase —
   those need a manual `git push --force-with-lease`. `list`'s
   `unpushed` column is the check that it all worked.
3. **Pick non-overlapping work.** Streams should touch different areas
   (a `/admin` page, a resident-hub tab, the `worker/`). The files nearly
   every UI feature touches — `src/lib/manual/en.ts`, `src/app/NavLinks.tsx`,
   `docs/backlog.md` — will conflict trivially; two
   streams both adding nav entries or rewriting the same manual topic will
   conflict badly. Decisions are the exception by design: each is its own
   file in `docs/decisions/` (`<date>-<slug>.md`), so two streams never touch
   the same path. Add a file; never append to `docs/decisions.md` (frozen
   baseline). This replaced a `merge=union` append-only file, which git
   merged cleanly but GitHub's mergeability check (it ignores merge drivers)
   read as CONFLICTING/DIRTY, so CI never ran on the second PR opened.
4. **Finish: the merge train.** When a feature is done and verified:
   `node scripts/worktree.mjs sync` (merges `origin/main` in), then
   `node scripts/gates.mjs` (typecheck, lint, test, build — four gates; prints each exit code), then open the PR
   with `gh pr create` (signed in as the user; fall back to GitHub in the
   user's Chrome if `gh` is missing). CI runs the
   same three checks. **Then merge it yourself as soon as every check is
   green — every PR, feature PRs included. Do not ask.** Lutan's decision,
   2026-11-01, asked directly (see "Every PR merges on green" below).

   **Record your own usage on the PR, immediately before `gh pr merge`.** A feature stream (not a
   release cut or record, not a handover) calls `mcp__ccd_session_mgmt__get_usage` and
   `mcp__ccd_session_mgmt__get_session` with **`session_id: "self"`** (both require the field; omitting it fails on `get_session`; self: the process is alive, so it
   cannot be `unavailable`, and it cannot read the planner's window), then posts ONE comment on its
   own PR with `gh pr comment`, in this one-line form:
   `stream-usage: slug=<feature> tokens=<context.tokensUsed> messages=<Messages category> model=<model> effort=<effort> band=<lo-hi>k@<model>/<effort> started=<session start> merged=<now UTC> compacted=<yes|no|unknown> rescoped=<yes|no> finished=<yes|blocked>`.
   **Run the comment and the merge as TWO PLAIN COMMANDS** (2026-12-17): `gh pr comment <n> --body "stream-usage: …"`, then `gh pr merge <n> --merge` on its own. No `cd` prefix, no `$(date …)` or other `$( )` inside, no `;` or `&&` chaining: write `merged=` as text you read first with a separate `date -u`. An allow rule matches only a plain command, so a compound one goes to auto mode's check, which refuses the merge as *Merge Without Review*; on 2026-12-17 that stopped every stream for a one-run approval.
   `band=` is copied from your brief's header (`unmeasured` if none); it makes the comment self-describing, so a figure from other dials reads as "band does not apply", not an overrun. A comment with no `band=` is the old form and is not a fault. Any field you cannot read is `unmeasured`, **never a guess** and never a figure from a neighbour. **If the call itself errored or returned nothing, write `toolfailed` instead (e.g. `tokens=toolfailed`) and quote the error in the PR body**: `unmeasured` then means the field was absent from a good reply, and `toolfailed` means the tool broke, so the planner can tell a harness fault from a skipped step (`docs/decisions/2026-11-17-stream-usage-chain.md`).
   `compacted=yes` if the window was compacted or cleared (the figure is then a remainder, and a
   floor-sized `messages` on a long session is the tell); `rescoped=yes` if you were corrected
   mid-flight or the job changed size; `finished=blocked` if you stopped early. You report; the
   planner still judges which figures reach a band. **A comment, not a commit:** a commit after green
   CI re-runs CI, and the comment is durable and tied to the PR
   (`docs/decisions/2026-10-28-stream-usage-pr-comment.md`). Then
   `node scripts/worktree.mjs done <feature>` from another checkout
   removes the folder and the branch locally and on `origin`, prunes
   git's registry and checks that all of it actually happened. It
   refuses a branch with commits `origin` does not have (no flag
   overrides that) and a folder any process has open — usually the
   session that built it, so close that session first. Merges are
   serial: after each one, every other live workstream runs `sync` so the
   next PR is already integrated. A branch that outlives its PR is how
   work gets stacked and lost.

   **If `gh pr create` is refused, stop and hand it to Lutan.** Tell him
   the exact refusal, leave the work committed and pushed on its branch,
   and wait. Never get the change onto `main` by another path. A refused
   step is something to report, not something to work around, and the
   worst workaround is committing to the `backlog` branch: the daily
   `git merge backlog` then carries the change into `main` with no PR,
   no CI and no review, and it looks as if nothing happened. On
   2026-10-07 a `CLAUDE.md` rule reached `main` exactly that way
   (`docs/decisions/2026-10-07-tick-the-items-your-work-closed.md`).
   "`gh` is missing" above means the command is not installed; a
   refusal is not that.

   **Do not offer Auto-fix.** The desktop app's PR bar has an Auto-fix
   switch, and the harness prompts every session to offer it once the PR
   is open. Leave it off and say nothing about it: with three streams a
   batch that is one approval card per PR, and across 2026-09-23 to
   2026-09-28 not one of them ever had a red check to act on. Lutan
   turns it on from the PR bar himself if he wants it. Mention it only
   if CI has actually gone red, and then in a clause, not a question of
   its own.

   **Never end a turn believing a notification will arrive.** Bind the
   PR with the `ccd_pr` tools, but treat the CI monitor as a nudge, not
   a guarantee: before you stop, either merge, or say plainly that you
   are waiting and what Lutan should ask you next. Then, when you are
   next prompted, **re-read `get_status` first** rather than assuming
   you are still mid-wait.

   This is not hypothetical. On 2026-09-28 #201 bound its PR, its
   `get_status` call succeeded, and it was still never woken when all
   three checks went green — they sat merged-ready for an hour while
   the session looked exactly like one that was still working. The
   background-command and Monitor waits used up to 2026-09-27 did
   complete reliably; the harness that ships with the desktop app now
   forbids them and points here instead, so this is the mechanism we
   have, and it needs the belt-and-braces above.

   **Never write scratch output above the repo.** Worktrees are siblings under
   `C:\Development\`, so `> ../gates-x.out` or `| tee ../clean.log` lands loose in
   that folder, outside every repo, where nothing cleans it. On 2026-10-21 four
   such files (`clean.log`, `gates-*.out`/`.txt`, 18–20 Oct) were found there. Send
   logs to your scratchpad directory; nothing in the repo writes to `..`.
   Where things *do* go: **Claude's working files** in the session scratchpad;
   **files a person will open or forward** on Lutan's Desktop (`OneDriveDesktop`);
   **files to keep with the project but never commit** (local notes, one-off reports,
   data exports) in the gitignored `.local/` folder of the main checkout. The repo
   is public, so anything holding production or personal data says so in its file
   name. Nothing is ever written to `C:Development` itself, which holds only
   checkouts.

   **Do not hand the bulk of a task to a long background agent.** Work
   in short foreground batches instead. A foreground command that fails
   gives you an error; a background agent that dies gives you silence,
   and silence is indistinguishable from progress. The same day, the
   `admin-actions-result-sweep` stream delegated eleven files to one
   background agent, which produced a 0-byte output file and no edits —
   the session then sat idle waiting for a notification that was never
   coming.

   **Commit before you wait or delegate.** Both failures above were
   recoverable only because little had been done; the sweep still had
   an hour of elapsed time against one uncommitted file. A commit is
   the only checkpoint that survives a session stalling.
5. **Stale streams.** `node scripts/worktree.mjs list` shows each
   worktree's dirty files, how far it is beyond `main`, unpushed
   commits, and `held`: whether any process has the folder open, with the
   Claude session's name when it can be read. A worktree with nothing
   beyond `main` and `free` is a leftover — `done` it (with `--force`
   if it has junk changes) rather than reusing it. `HELD` means someone
   is still in it: ask, don't tear it down. `list` also names *husks* —
   `Animal_Shelter_*` folders git no longer knows — which `done <name>`
   clears. `/clean-streams` does this round in one go: it checks each
   leftover's PR is merged, asks, then `done`s the ones confirmed.

## Every PR merges on green

**Claude merges its own PR as soon as every check is green, with no
approval round-trip. Every PR: feature PRs, a release's two, the
handovers.** Lutan's decision, **2026-11-01**, asked directly — the
question was whether a feature PR should keep waiting for his go, and the
answer was *merge on green*.

**It had already stopped being a gate in practice, which is why he was
asked.** On 2026-10-31 all three of batch 6's streams merged themselves on
full green without being told to, each having first checked the CI run's
commit matched its own head. Nothing went wrong, and the rule as written
said they should have waited — so either the rule or the behaviour was
wrong, and he settled it. **The three batch-7 briefs were corrected the
same day**, before their sessions opened.

**What the merge is still conditional on, and none of this is softened:**

- **Every check green on YOUR head commit.** Read it rather than assume it:
  `gh run view <id> --json status,conclusion,headSha` and confirm
  `headSha` is the commit you pushed last. **A green run against an older
  commit is not a green run**, and silent CI on a pushed commit means the
  PR has gone CONFLICTING, not that it is still running.
- **`audit` showing `skipped`** on a PR with no `package.json` change is
  normal, **and is not a pass** — it means nothing was checked, on purpose.
- **A red check is never merged past**, on any PR. A red `test-plan` is
  always somebody's real mistake and never "nobody has signed yet"; a red
  `audit` on a PR that ran it is a real finding to read.
- **If `gh pr merge` is refused** (auto mode sometimes refuses it as *Merge
  Without Review*), **say so plainly and leave the PR green and ready.**
  Never get the change onto `main` by another path.

**What this does NOT change:** the gates, the seven CI checks, the test
plans and `gh pr create` are all exactly as they were. What is removed is
Claude *waiting* for a yes on a PR that has already passed every one of
them.

### The history, which is why this section is long

The release side got here first, and the reasoning is worth keeping because
it is the reasoning that was eventually applied to everything.

**A release's own two PRs — the cut and the record — have been merged by
Claude as soon as CI is green since Lutan's decision of 2026-10-13**, after
`0.28.0` cost him five interventions where two were genuinely his.

**The same now applies to the two handover documents' PRs**
(`docs/planner-handover.md` and `docs/release-handover.md`) — Lutan,
2026-10-21: *"the release function has an automerge set so I don't need to
tell it to merge, could that be done here as well rather than relying on me
to tell you to merge all the time."* The release handover was already
covered, because `docs/release-procedure.md` rule 3 puts it in the same PR
as the record; **what this adds is the planner handover's own PR.**

Why it is safe on exactly these two and nowhere else: a handover **outranks
nothing** — each says so in its own opening lines — it is read by one chat,
it is rewritten within nine streams or one release, and **a wrong one is
corrected by its successor rather than by a reviewer.** Lutan has never
reviewed one, and asking him to merge it made a gate out of bookkeeping,
which is the same fault the record PR had.

**There is no auto-merge switch, and do not add one.** Neither GitHub nor
the app has auto-merge enabled on this repository, and the release side has
never used one — the mechanism has always been this rule. A second
mechanism doing the same job would be one more thing to keep in step, and
the app's switch would merge a PR nobody had read the checks on.

What stays his, and is not negotiable by a later session: **major versus
minor**, because it mails every admin and cannot be undone, and the
**production Worker deploy**, by his instruction of 2026-10-02. **Test and
UAT deploys are CLAUDE'S, decided 2026-11-28**
(`docs/decisions/2026-11-28-test-and-uat-deploys-are-claudes.md`): a stream
runs `deploy.mjs --env test` / `--env uat` itself, `--plan` first, and proves
what it deployed by a real run or a readback rather than by reasoning. **It had
never been settled**, and the cost was that any proof living on UAT got written
up as waiting on him — `#pltst`'s own words were *"ask him rather than
assume"*, and nobody had. **This changes nothing about production.** The target
shape of a release is **two touches — one answer and one command.** If a
release asks him for a third, that is a fault to write down in the record,
the way any other avoidable cost is.

Three things about this worth not re-deriving:

- **Nothing about what ships changed.** `gates.mjs`, all seven CI checks
  and the test plans are exactly as they were. What was removed is Claude
  *waiting* for a yes on a PR that has already passed every one of them.
- **The record PR is not a gate and must never be presented as one.** By
  the time it exists the release is deployed and verified; it describes a
  release that already shipped. Saying "ready to merge when you say"
  about it — as `0.28.0` did — invents a blocker out of bookkeeping, and
  that was the single largest avoidable delay in that release.
- **This resolves a contradiction, it does not create one.**
  `docs/release-procedure.md` has listed "Cut PR, gates, CI, merge" as
  Claude's since it was written, while the merge train above said "once
  the user says so". A session reading both followed the stricter one and
  asked. They now agree.

**SUPERSEDED 2026-11-01 by the decision at the top of this section**, which
extended merge-on-green to every PR. What this line used to say — *"feature
PRs are unchanged"* — is no longer true, and it is kept rather than deleted
because a session reading an older decision file or test plan will meet the
old rule and need to know which way it went. **What it got right and still
holds: a red check is never merged past on any PR, release or not.**

## Testing

Since 2026-09-23 every feature carries a test plan checklist, and it is
part of the PR rather than an afterthought. The test manager writes it
from `docs/test-plan-template.md`; it is filled in during verification
and committed as `docs/test-plans/<feature>.md` on the feature branch, so
the record of what was checked sits beside the change in git history for
good. `node scripts/check-test-plan.mjs` is what CI runs — run it locally
before pushing.

- **Every PR, no exemptions — including schema-only ones.** Ruled
  2026-09-23: an exemption for migration-only PRs was granted and then
  reversed within minutes. A schema PR's checklist is mostly
  `n/a: no UI surface, no code reads these columns yet`, which costs
  about a minute and is exactly the record you want on the day that
  migration turns out to matter. Writing the `n/a` reason *is* the check.
  Do not reopen the exemption without asking the user.
- **Two signatures, certifying different things.** *Automated checks by*
  covers gates, scripts, server-side behaviour and any browser check
  actually driven — Claude may sign this for work it genuinely ran.
  *Manual verification by* is signed **only by the person who looked**, or
  `n/a: <reason>` where there was nothing to look at, and a **Left for
  manual verification** table makes the handover concrete. Claude never
  signs that line on someone's behalf unless that person has looked and
  explicitly asks in chat, and the line then says so (ruled 2026-09-23).
  A signature that does not
  correspond to someone having looked is worse than none: it turns an
  unknown into a false assurance, and it is the first artifact anyone
  reaches for when something has gone wrong.
- **`test-plan` goes red only when the plan is wrong, and never blocks the
  merge.** It validates content, not presence — every line ticked or
  reasoned `n/a`, both signatures, `Result:` one of three values. A plan
  that is complete and correct but **unsigned** exits 0
  (changed 2026-09-24): that is the normal state for most of a PR's life,
  and it still prints what it is waiting for. So a red `test-plan` is
  always someone's mistake to fix — never noise, and never just "nobody
  has signed yet".
  **TWO MORE STATES STOPPED GOING RED ON 2026-11-05, by the same reasoning,
  after Lutan asked why every stream was failing this check**
  (`docs/decisions/2026-11-05-test-plan-pending-and-unfinished.md`). Of the
  nine red PR runs before that, `test-plan` was the cause of four, and
  **neither cause was ever a defect**:
  - **`pending: <what is outstanding>` is now accepted on a CHECKLIST line**,
    exactly as the two signature lines had always accepted it, and is printed
    as *awaiting a person*. Before, a line that genuinely waited on somebody —
    Lutan's own upload, a deploy — had nowhere to say so, so a stream either
    went red for telling the truth or wrote `n/a:` for something that was not
    n/a. **The check punished the honest plan and taught streams to mislabel a
    real wait.** A bare `pending:` with no detail still fails.
  - **A plan still being written passes and says so.** An unfilled template
    placeholder, a missing `Result:` line and an unsigned sign-off are reported
    under *still being written* instead of as problems. The plan is committed
    with the first commit and filled in as the work proceeds, so CI saw it
    half-written on every push in between — ordinary working churn, reported as
    failure.
  **Nothing was weakened.** A line nobody addressed at all, an `n/a:` or
  `pending:` with no reason, a `deferred:` outside section 8, a release-notes
  tick with no release note, `Result: fail`, and a missing plan **all still
  fail** — each proven against a fixture in that PR, alongside the three real
  plans that had gone red for nothing.
  The history is worth knowing, because the obvious fix is the wrong one.
  The job once carried `continue-on-error: true` for a real reason: a
  correct-but-unsigned plan failed the workflow every few minutes with
  several sessions pushing, and a red people are emailed about hourly is
  one they filter. But suppressing the job lost the signal too — a
  genuinely broken plan also reported green. Putting the distinction in
  the script gets both; **do not reintroduce `continue-on-error`, and do
  not make the script fail on an unsigned plan.**
  **`test-plan` is ADVISORY, permanently. DECIDED 2026-10-20 by Lutan:
  "we will NOT make this mandatory it stays as advisory". Do not raise it
  again, and do not list it anywhere as a decision he owes.**
  This closes what used to stand here as a staged rollout — *"see how we
  go, and if it is working smoothly then we can change to a hard block"*.
  That wording described a trial with a decision pending at the end of
  it, so every document built from this file carried "`test-plan` as a
  required check" as something still waiting on him, and on 2026-10-20 a
  planner put it to him as an open question. **It was not open. The trial
  ended and the answer was no.**
  Nothing about the script changes: it still goes red only when a plan is
  genuinely wrong, a correct-but-unsigned plan still exits 0, and
  `continue-on-error` still must not come back. What is settled is only
  that it will **not** be promoted in branch protection.
  **If you find branch protection already requiring it, say so rather
  than assuming it was intended** — against this decision, that is a
  change nobody asked for.
- **Because it does not block, a PR can reach `main` unchecked.** Closing
  that is release-time work: before any production deploy, confirm by hand
  that every PR in the release has a completed checklist and stop if one
  slipped through. `docs/release-smoke-test.md` is the short per-release
  pass that goes with it, copied to `docs/releases/<date>.md`. It is
  deliberately **not** under `docs/test-plans/`, because a release record
  filed there would satisfy a feature PR's gate with no feature verified;
  `check-test-plan.mjs` rejects it if you try.
- **The release-notes line is answered for real.** §7 asks whether a
  shelter user would notice the change. Tick it only if
  this PR added its own `src/lib/release-notes/<slug>.json` (since 2027-01-02, stream-flow; a line in `src/lib/releases.ts`'s `unreleased` still counts), written for
  a user. Otherwise write `n/a: <why nobody would notice>`. The checker fails a tick
  with no new line, and a PR touching `src/app/`, `src/components/`,
  `src/lib/manual/`, `src/lib/i18n/` or `worker/` with no new line and no
  answer. An empty `unreleased` otherwise looks exactly like "nothing visible
  shipped" (decisions.md, 2026-09-24).
  **Never tick it while the PR's own decision file or backlog note records a manual step still
  outstanding** (a deploy, a hand edit on the Pi): the note promises users it works now, and
  #518's false one reached every admin in `0.25.0`. Write `n/a: <the step>`; the note goes in
  the PR that closes the step (`docs/decisions/2026-10-11-release-note-truth-rule.md`).

Everything merged up to `f32f2c1` (PRs #51–#54) is the agreed baseline and
predates the rule.

## Getting a signed-in dev session (for the browser check)

**Decided 2026-10-22 (`docs/decisions/2026-10-22-dev-signin-route.md`).** Two streams in two days
reported "no signed-in session"; the fix is a script, not a request to anyone. Follow it before you
write a single `pending: no signed-in session` line, because that line is now a fault, not a state.

1. Start your dev server on your own port (`preview_start` with `name: "dev"`).
2. `node scripts/dev-signin.mjs <role> --port <your port>` (add **`--aal2`** to get an aal2 session on dev, so the pages below that demand the second step can be pressed; `docs/decisions/2026-11-19-dev-aal2-path.md`) — `<role>` is a `roles.key` (`admin`,
   `management`, `doctor`, `volunteer`, `second_in_command`, `head_of_medical`, …; `staff` is retired).
   It keeps one disposable login per role on the dev project (`dev-signin-<role>@example.invalid`),
   gives it a fresh random password it never prints, and prints a one-line snippet.
3. Paste that snippet into `javascript_tool` on `http://localhost:<port>`. It sets the session
   cookies and goes to `/my`. The header then shows `dev-signin-<role>@example.invalid · <Role>`.
4. To test another role, run the script again and paste again. `node scripts/dev-signin.mjs --remove`
   deletes every login it made.

**Pressing something (a save, a delete, a form)? Do NOT paste the snippet; drive headless Chrome instead.**
Measured 2026-11-21 (`docs/decisions/2026-11-21-driving-a-browser-proof.md`, `#bprf7`): the snippet is ~2.7 KB of base64, and a model
pasting it into `javascript_tool` has to retype it. One paste lost 180 characters, the app read the broken cookie as no session, and
showed `/login?error=expired` two minutes after sign-in. That is what "my dev sign-in kept expiring" was (`#shlog`, #1790). The pane is
for **reading** a page (and the pane notes below); **a proof that presses something is driven with `playwright-core`**, already in
`node_modules`, no install, no dependency. `scripts/lib/driven-session.mjs` runs `dev-signin.mjs` for you and loads its cookies into
Chrome, so nothing is retyped. Copy this into a scratch `scripts/_x.mjs`, run `node scripts/_x.mjs`, **delete it, never commit it**:

```js
import { signedInPage } from "./lib/driven-session.mjs";
const base = "http://localhost:<port>";   // same args as dev-signin.mjs: a role, or --cards a,b; --aal2; --shelter X
const { browser, page } = await signedInPage({ args: ["management", "--port", "<port>"], base });
await page.goto(base + "/residents");  // press: page.fill(...), page.getByRole("button", { name: "Save" }).click()
await page.waitForTimeout(4000);        // a server action takes seconds; then reload and READ THE ROW BACK
await browser.close();
```

Headless Chrome has a real `requestAnimationFrame`, so the pane's direct-load hydration fault below does not apply. Two gotchas from the
run: a form the browser refuses to submit shows nothing (print `page.locator(":invalid")` before concluding the app is dead), and public
text fields wait for approval, so they will not read back. Prove it by saving, reloading and reading the value, not by the page loading.

What this does **not** need: no password from anyone (`DEV_TEST_USER_PASSWORD` stays unread), no
Google button, and **no `/auth/callback` Redirect URL** — password sign-in never leaves the app, which
is why the old "ask for your port to be added" step was a dead end. Nothing about dev's auth is relaxed.

Know its limits, and say so in the test plan when they bite:

- **A shelter header is sent by `next dev` from `DEV_SHELTER_ID` (in `.env.local`).** `worktree.mjs` copies it into a new
  worktree. Since the per-shelter policies (0392, 2026-11-17) **an unset value means no shelter, and no shelter means no rows**: signed in, every
  list reads empty. It does nothing outside `next dev`. Scripts that write through the service role must send it too (`scriptShelterHeaders`),
  or the rows they write take a null shelter and are invisible. Mechanism: `docs/decisions/2026-11-16-dev-and-ci-send-the-shelter-header.md`.
- **The session is aal1 (password only).** Pages that demand the second step redirect to it. A page
  that *loads* is not the same as an action that *runs*, so the list is two lists. **Re-measured
  2026-10-28** (clicked through, `requestAnimationFrame` firing; the 2026-10-22 reading listed all four
  as reachable and something has narrowed it since, so treat any list here as dated and re-check):
  - **Page loads at aal1:** `/management/purchasing`, `/admin/who-does-what`, `/admin/diets`.
  - **Redirects:** `/admin/security` goes to `/admin/security/verify` ("Set-up isn't open yet"). It
    cannot be driven without a real authenticator code: write `n/a: aal2 required, no authenticator`.
  - **Actions:** Purchasing's Print and Download CSV are present. On Who does what, #1014 reported
    that the Delete role press asks for the authenticator code (not re-pressed on 2026-10-28, because
    it deletes from the shared dev database). Diets edits were not pressed. The Delete role button is
    not on that page's first view (#1024: no button matching delete, save or add at load); where it appears
    is not established, so a brief asking for that press must say where. Not turned into a check script: see
    `docs/decisions/2026-10-28-aal1-list-stays-prose.md`.
  If a page you changed does not open, write down which page and what it asked for.
- **A login holding exactly some cards: `node scripts/dev-signin.mjs --cards <a,b> --port <yours>`, with NO role.** `<a,b>` are **card keys, not activity names** (`website_photos`, not `website.gallery`; on a key it
  does not know the script refuses and prints the real ones). The script
  **refuses** a role and `--cards` together (`give a role or --cards, not both`). Given `--cards` alone it builds a disposable role
  of its own holding exactly those cards, so no real role is disturbed and no other running stream is signed out. The login is keyed by card set **plus your port** (`dev_signin_cards_<hash>_<port>`, `--label x` to override), so two
  streams holding the same card each get their own login and neither signs the other out. Calling it again from the SAME port re-keys
  that port's login, so only that port's **later** snippet is valid. `--remove --cards a,b --port N` removes that port's login only.
- **A login on a SECOND shelter (no flag = the DEV_SHELTER_ID shelter, #dsgnr): add `--shelter <key|id>`** (`shelters.key`, e.g. `test-shelter-2`; 2026-11-19,
  `docs/decisions/2026-11-19-dev-shelter-login.md`), to a role (`admin --shelter test-shelter-2 --aal2`) or to `--cards`. The role is
  made **on that shelter** (key tagged `_s<first 6 of its id>`, so the same card set on two shelters is two roles and two logins; the
  throwaway Admin is `dev_signin_admin_<port>_s<id6>` and is made only when the shelter has no Admin of its own). **THE LOGIN DOES NOT
  CHOOSE THE SHELTER; THE DEV SERVER DOES.** `next dev` sends `DEV_SHELTER_ID`, so start the server as
  `DEV_SHELTER_ID=<that shelter's id> npm run dev -- --port <yours>` (a shell value beats `.env.local`); stop it and start it normally
  when you are done. `--remove admin --shelter X --port N` / `--remove --cards a,b --shelter X --port N` remove that one only; nothing is
  left behind. Do not touch `test-shelter-2`'s own rows or other streams' roles there.
- **Never run `--remove` while other streams are running:** it deletes every login the script has ever made, including their
  live ones.
- **The snippet holds a live dev session token.** Never paste it into a PR, a test plan or a commit.
- **Cookies belong to `localhost`, not to a port**, so every dev server in that browser shares one
  signed-in role at a time. Run the script again to switch.
- **The dev database is shared by every stream**, so what you write is visible to the others.
- The cookie lasts 50 minutes. If a page sends you to `/login`, run the script again.

### A dev model for the assistant

Dev has no language model, so assistant paths that need one cannot run. **`node scripts/dev-assistant-model.mjs --dev`** starts a scripted stand-in and `next dev` pointed at it
(`--force-tag-failure denied` to see the tags-did-not-attach notice). Good for a save path and a failure notice, **not** for judging whether the assistant understands a sentence.
Read `docs/dev-assistant-model.md` first (decisions: `2026-11-06-dev-assistant-model.md`).

### The built-in browser pane lies about pages you load by their address

Measured 2026-10-28 (`docs/decisions/2026-10-28-website-contact-tab-not-an-app-fault.md`, extended
the same day by two streams). In the pane, **`requestAnimationFrame` never fires on a page loaded
directly by its address**. React streams a page body inside a Suspense boundary and swaps it in with
an inline `$RC(...)` call that waits on `requestAnimationFrame`, so the swap stays pending, the page's
own client chunks are never requested and **only the layout hydrates**. An un-hydrated form is a plain
HTML form: Save submits a GET with every field in the address bar and saves nothing.

- **Reach every page by clicking through from another page.** A client-side navigation never uses
  that swap and works. (`/my`, the first screen after sign-in, is a direct load and shows only the layout.)
- **Before recording anything that looks dead, run `requestAnimationFrame(()=>0)`** in
  `javascript_tool`. If it never fires, stop and retest in real Chrome before suspecting the app.
- **A hidden pane stops painting and `requestAnimationFrame` stops there too**, even on a page reached
  by click. **Taking a `screenshot` wakes it** (re-measured 2026-10-28: `never` before, `fires` after).
- **The screenshot frame is 800x600 while the page is 1024x768**, so pixel coordinates read off a
  screenshot do not map to the page and a click can land on nothing, which looks exactly like a dead
  control. Use `element.click()` through `javascript_tool` when a pixel click seems to miss.
- **A plain-GET form submission in the pane is a symptom of this, not a finding.** Do not file it as
  an app fault or a `docs/card-access-faults.md` row.

## Measuring the public site: load moves the score

**From PR #1207 (`docs/decisions/2026-11-02-public-site-speed-bisect.md`).** Lighthouse on this machine moves a score
**12–17 points** with machine load, which produced a false "the public site has got slower" finding and cost a whole
bisect stream.

- **Never benchmark this site while any other stream is building.**
- **Interleave the variants rather than measuring in commit order**, so drift cannot line up with one variant.
- **Bracket the run with the baseline twice**; if the two baselines disagree, the drift shows and the run is not a reading.
- **Record the machine load beside every figure.** A timing without its machine load is not a reading, exactly as a count
  without its database is not one.

## A local model and a build cannot share this PC

**Lutan, 2026-12-08:** *"A lesson here for streams that require AI testing, they should be done outside of normal batch
work when the PC is quiet."* And minutes later, on its scope: *"If it's on another device it's fine but this PC is
trying to do builds in parallel with AI testing and it struggles to do both."*

**While the model runs on the development PC**, a run that loads it is a measurement and needs the machine to itself.
**It is a contention rule, not a ban on AI work**: it stops applying the day the model runs on another device.
(`docs/decisions/2026-12-09-quiet-pc-contention-rule.md`.)

- **Do not run a local model while any stream is building**, and do not start a build while one is loaded.
- **One model resident at a time.** Ollama holds a model warm for about five minutes: unload it before loading the next.
- **Record the machine load beside every figure**, as above. A timing taken while swapping measures the swap.
- **Planning it:** if the measurement is the deliverable, the stream gets a quiet slot of its own; if it only has to try
  a model briefly, it runs in a batch and leaves that step until its siblings' builds are done.

## A bot pull request (Dependabot) is owned by whoever meets it

**Decided 2026-11-06 (`docs/decisions/2026-11-06-dependabot-pr-ownership.md`).** Merge-on-green covers a PR a
stream opened. Dependabot opens one and then nobody is responsible for it, and `test-plan` is red on every one
(a bot writes no plan), so the one signal that a human is needed looks like the normal state. #1161 sat open from
1 to 5 November, `MERGEABLE`, for exactly that reason. `/plan-day` step 2 now lists open PRs it did not open;
**whoever sees one settles it, without asking**:

- **Merge it yourself** when all three hold, and say so on the PR: **(1)** GitHub reports `MERGEABLE`;
  **(2)** the only red check is `test-plan`, which is advisory and never blocks (any other red is a real
  finding, as everywhere); **(3)** every pinned commit hash in the diff has been **resolved against GitHub and
  really is the tag the comment claims** (`gh api repos/<owner>/<name>/git/ref/tags/<tag>`, following an
  annotated tag to its commit). The workflows pin actions by hash, so a wrong hash runs someone else's code in
  CI; check (3) is the one that matters.
- **Read it first, do not merge on sight,** anything touching `package.json` or `package-lock.json`: that is
  the one that can change what ships. Read the changelog for breaking changes and run the gates on it. If it
  needs a plan, carry it on a `claude/dependabot-<n>` branch
  (`docs/decisions/2026-10-07-dependabot-prs-carried-on-a-branch.md`).
- `check-test-plan.mjs` is **not** taught to skip bot PRs: that is an exemption, and "no exemptions" stands.

## A red `audit` check is not a blocker, and never has been

CI's `audit` job (`npm run audit:prod`) reports known-vulnerable
**production** dependencies. It is `continue-on-error: true`, so it **cannot
fail a CI run and cannot block a merge** — verified 2026-10-07 across the last
30 pull-request runs: not one concluded `failure` because of `audit`. Every
failed run also had `test-plan`, `public-views` or `lint` red, and that was the
cause. If `audit` is the only red on your PR, there is nothing to wait for.

This needs saying here because the section above documents a red `test-plan` at
length and said nothing about `audit`, so a session meeting one had no guidance
and re-derived the answer from scratch. On 2026-10-07 that cost the production
release manager 45 minutes of a stalled release, and it had been red on every
PR for two days before anyone asked why.

What a red `audit` actually asks for: read the advisory, establish whether the
flaw is **reachable in this app**, and fix it if there is a fix that is not
worse than the finding. Then write what you concluded on the PR and in
`docs/decisions/`, so the next session does not start over. Worked examples:
`docs/decisions/2026-10-01-next-og-advisory-handled-as-routine.md` and
`docs/decisions/2026-10-07-sharp-override.md`.

**Scope changed 2026-10-25 (Lutan; `docs/decisions/2026-10-25-audit-on-releases-not-every-pr.md`).** The PR `audit` job runs
only on a PR that changes `package.json` or `package-lock.json`, and shows **skipped** on every other PR. Skipped is not a pass: it
means nothing was checked, on purpose. **It works as designed since 2026-10-28 (#1041):** `check-docs-only.mjs` now appends
`deps-changed=` to `GITHUB_OUTPUT` beside `docs-only=`, which the job's condition in `ci.yml` reads. (From 2026-10-25 to 2026-10-28
it was never written and the job skipped everything, release cuts included; that is why older decision files and release records
say "never runs". They were true then. Re-check with `grep -n GITHUB_OUTPUT scripts/check-docs-only.mjs`: both values on the one line
means the gate works.) So **a release cut, which always changes `package.json`, runs it for real, and a docs-only record PR skips it.**
Since #1055 the job runs `npm run audit:register`, which passes only an advisory with a dated entry in `docs/advisory-register.json`
(a reason in checkable terms and a decision file) and **fails on any id not on it**, so a red `audit` is a real finding again, not
the known `glob` noise; read the job log. It still cannot block a merge. The advisory check someone acts on is also a step in every
production release (`docs/release-procedure.md`, "Audit the production dependencies"), with the daily `advisories.yml` run between.
He asked *"If the audit check always fails in a CI and is ignored is it actually adding value?"* and chose this. Everything above
about a red `audit` on a PR that does run it still holds.

Two standing rules. **Do not change `advisories.yml`, and do not change the PR job's `continue-on-error`, timeout
or retry, to make the red go away**: the PR job and the daily `advisories.yml` disagree about failing on purpose by
design (`ci.yml`: "Do not 'tidy' the two to match"; `docs/decisions/2026-10-02-scheduled-audit-fails-on-purpose.md`),
and hiding the red was proposed and rejected on 2026-10-06. (Scoping *when* the PR job runs is the 2026-10-25 change
above, not that.) **Do not run `npm audit fix --force`**: it
is free to move a dependency *backwards* across a major version, and on
2026-10-07 the only fix it offered was dragging the entire Cloudflare build and
deploy chain back to `wrangler@4.15.2`.

## Answering a decision on a backlog item

When a stream or a chat records an answer on an item, the item must read
correctly *without* its last paragraph. Anything that skims the backlog reads
the title, and nobody re-asks a question they believe is already with the user,
so a false block is silent. `assistant-retention` was decided 2026-10-10 and
parked as blocked by every `/plan-day` for nine days because its title still
said a decision was pending; Lutan was asked three times for answers he had
already given twice.

1. **Rewrite the title** so it alone says what is still open.
2. **Mark the superseded passage in place** (`SUPERSEDED 2026-MM-DD: …`), never
   leave it to be read as current.
3. **Say plainly if nothing is left to decide** (`Nothing left to decide; buildable now`).

Two neighbouring faults, same shape:

- **One item, one consolidated block.** Do not append a sixth dated note; fold
  the notes into one. Six notes on the Home Assistant item in one day buried it.
- **Do not assert what you could ask for in one line.** A Home Assistant Green
  was assumed to have 128 GB from its model name, ~108 GB was "inferred as
  consumed", and a paragraph sent a future session hunting through backups. The
  box has 28 GB. Ask, or write "not established".

`node scripts/check-stale-titles.mjs` lists candidates (an answered body under a
"decide/settle/waiting" title). It is a heuristic with false positives, always
exits 0, and `/plan-day` runs it; it is not in CI on purpose.

## Stories and tasks: an item's state is derived, and every stream keeps its story's tasks

**Lutan, 2026-12-09:** *"we need the backlog items as user stories and then we need individual tasks
under each user story, that will allow us to work through the action items and be in agreement
regarding next action and who should it be allocated to."* (`docs/decisions/2026-12-09-backlog-stories-and-tasks.md`.)

- **An open item is a story; `docs/backlog-tasks.json` holds its tasks**, an ordered array per item id:
  `{ id, text, state, by?, since, blockedBy? }`, or `{ id, text, done: "<date>" }` once finished (it stays, struck
  through). `state` is one of the nine (`buildable stream lutan director decision person event parked purchasing`);
  `decision` carries `by:`. **Every task has an `id` (`t1`, `t2`, …) that never changes and is never reused** (`#tskid`): a new one is one past the highest its item has used, so tick a task rather than delete it. `blockedBy` is an item id or `<item>.t<n>`; when you tick a task others are blocked by, remove their `blockedBy` (the check names them). **The page and the terminal now show that same id** (`mlogo.t2`), on done tasks as well as open ones, so a number read anywhere can be quoted anywhere (Lutan, 2026-12-14: *"a task id should remain with the task forever, even when it's closed"*). Until then they showed the position among OPEN tasks, which moved whenever anything was ticked and showed nothing at all on a done task — so a number quoted in a message went stale silently. If you meet `mlogo.2` in an older note, it is a position and not an id, and it may point somewhere else now.
- **The story's state is NOT typed anywhere: it is the state of its first open task.** The `<!--waiting:-->`
  tag is gone from item lines and so is its guard (`check-backlog-tags.mjs`, #tgsmd closed by removing it).
- **EVERY STREAM UPDATES ITS STORY'S TASKS AS IT COMPLETES ITS WORK**: tick the task it finished, add
  what it found, in the same PR. **A PR that touches an item's line edits its tasks in the same breath.**
- `node scripts/check-backlog-tasks.mjs` (pre-commit and a blocking CI job) refuses an open item with no open
  task, a bad state, a `decision` with no `by:`, a bad date, or a `blockedBy` that names nothing.
  `node scripts/backlog-waiting.mjs --who lutan` lists his **tasks**, each naming its story.
- **The `waiting:lutan` rule below still holds, applied to a task:** a task is his only if it needs his hands.

## `waiting:lutan` means his HANDS, not his opinion

**Lutan, 2026-12-01:** *"An answer required from me to progress an item is not assigned to
me, it's buildable with some simple answers provided. The only things assigned to me should
be items that need my hands on a keyboard."*

- **`waiting:lutan` is for work only he can physically do**: a press on production's console,
  a dashboard change, a deploy that is his, a Google grant, a password on the Pi, something on
  his own network. If a stream could do it the moment he said a word, it is **not** his.
- **An item that needs an ANSWER is `buildable`** — and it must carry the answer *in the item*,
  as two or three concrete options with a recommendation, short enough to answer in one word.
  "Needs a decision from Lutan" with no options is not a question, it is a wait.
- **Something waiting on other people is `person`**, not `lutan`, even when he is the one who
  must arrange it. **Something he has deliberately deferred is `parked`**, not `lutan`: an item
  he has already answered "not now" is not something he owes.
- **The test, and it is the one that catches the common mistake:** write down what he would
  physically do next. If the sentence is "he would tell us X", retag it `buildable` and write
  the options. If it is "he would click / type / sign in / plug in", it is his.
- **Why it matters:** twenty-two items pointed at him on 2026-12-01 and six were waiting on a
  sentence. A list that mixes the two makes the real ones — the deploys and presses nothing can
  proceed without — impossible to pick out, so the genuine blockers sit.
- **This is also how a WRONG one happens.** `#g5z6q` was tagged his because a decision file said
  the proof *"needs a working calendar connection"*, a Google grant. Nobody tested that sentence.
  The item asked which shelter a notice *names*, which is read from the database, so the third
  party was never in the question
  (`docs/decisions/2026-12-01-cancelled-visit-notice-driven.md`). **Before tagging an item his,
  say which part of the question actually lives at the thing only he can reach.**

## The main checkout

Once a day, before starting streams, in `C:\Development\Animal_Shelter_App`:
`git checkout main && git pull`, fold in the backlog branch (see below):
`git merge backlog`, then `node scripts/check-backlog-sections.mjs` (stop with its message if it fails; it reads `main`'s copy of the file, not the backlog worktree's), then `git push`, then
`git -C ../Animal_Shelter_Backlog merge --ff-only main` (the post-merge
hook pushes it; `git -C ../Animal_Shelter_Backlog status -sb` should not
say `ahead`). Then `node scripts/guarded-install.mjs` in the main checkout (it is `npm ci`, and refuses while a build holds the checkout): last, so a failed install cannot hold back the
push, and after the pull, the only step that can change `package-lock.json`. Skipped, a dependency a merged
stream added leaves the checkout unable to build, and it fails minutes into a build rather than at the pull
(a `--no-pi` test deploy died on `@anthropic-ai/sdk`, 2026-10-31). New streams
branch from `origin/main`, so this is what makes fresh backlog items and
yesterday's merges visible to them. `/plan-day` does this step.

## Nothing is written to the backlog without Lutan's yes

**Lutan, 2026-12-21:** *"NO automatically writing items to the backlog without confirming with me
first."* It happened on 2026-12-20 and again on 2026-12-21 (his account; the second is in the
planner session of that day).

- **Before you add an item or a task, show him exactly what you would write and wait for a yes.**
  This holds for a planner, a stream, a groom and a backlog manager alike, and for a follow-up you
  "only noticed". No exceptions for small ones.
- **Verify the gap in the code first, then ask.** Read `origin/main` (the code, the migrations, the
  merged PRs) and the backlog itself, and put to him only what is really missing, worded as exactly
  that gap. On 2026-12-21 two tasks were filed unchecked: a "Thai tap page" that already existed and
  a "death leaves its enclosure" that a death already does.
- **A task filed by mistake is DELETED, not ticked.** Ticking it counts it as finished work and
  corrupts the progress figures. Ticking is for real work that was done.
- **What this does not change:** a stream still ticks the task its own PR finished, and recording his
  ANSWER on an existing task (the answer he just gave you, in his words) is not a new item. A
  finding you want filed is offered to him first, never written and then reported.

## The backlog branch

`backlog` is the one permanent branch besides `main`, and it only ever
touches the three backlog data files: `docs/backlog.md`,
`docs/backlog-names.json`, which holds one short name per open item, and
`docs/backlog-tasks.json`, which holds each open item's tasks. It
is checked out as a git worktree at
`C:\Development\Animal_Shelter_Backlog` (a fresh clone recreates it with
`git worktree add ../Animal_Shelter_Backlog backlog`), so backlog edits
never depend on what any workstream is doing — mid-feature, dirty tree,
dev server running, none of it matters.

- **To add, reword or reprioritise an item** — in any session, at any
  point — edit `C:\Development\Animal_Shelter_Backlog\docs\backlog.md`
  and commit there (`git -C ../Animal_Shelter_Backlog commit -am
  "Backlog: <what>"`); the post-commit hook pushes it. No `claude/*`
  branch, no PR. Never edit `docs/backlog.md` on `main` directly.
  **A new item also needs a name in `docs/backlog-names.json`** (three to
  six words, unique among open items), and that file is committed on this
  branch with it — `node scripts/check-backlog-waiting.mjs` refuses an open
  item that has none. **A new item also needs at least one open task in
  `docs/backlog-tasks.json`** (see "Stories and tasks" below), committed with it.
  **Those three files are the whole allowance.** Everything
  else is still refused there, because the daily `git merge backlog` reaches
  `main` with no PR, no CI and no review: a `CLAUDE.md` rule rode along that
  way on 2026-10-07 and a misfiled line on 2026-10-19. The names and tasks files are let
  through because they are backlog *data* in the same risk class as the backlog
  itself — a flat map of id to name, read by the checks and executed by
  nothing (`docs/decisions/2026-11-23-backlog-names-on-the-backlog-branch.md`; the tasks file on the same reasoning, `docs/decisions/2026-12-09-backlog-stories-and-tasks.md`).
  New items go **in the section their subject belongs to**, and above `## Completed`.
  **Appending to the end of the file is ALWAYS WRONG**, however well it satisfies "above
  `## Completed`": `## Fundraising` is the last section, so an item appended there lands in
  Fundraising **by construction**, passes the checker, and is invisible to anyone reading
  Security or Architecture. **Six items in two days had to be moved by hand** — a card-access
  item, a wording note, an app fault and three more — and every one of them had followed the
  instruction as it was then worded. One filed *below* `## Completed` is invisible to every
  session and the pre-commit hook refuses it; **`scripts/check-backlog-sections.mjs` tests
  POSITION ONLY and will never catch a wrong section**, so this one is on you to read.
  (Lutan chose this wording fix over a checker warning, 2026-10-29.)
- **Ticking the item a feature completes** stays on the feature branch,
  as part of finishing it — that is the one edit to `docs/backlog.md`
  that belongs in a PR.
- **Syncing** is the daily step above: merging `backlog` into `main`
  makes new items visible everywhere; fast-forwarding `backlog` to `main`
  afterwards picks up the ticks that came in through PRs. The
  fast-forward always works because `main` has just absorbed `backlog`.
  If the merge conflicts (a PR ticked an item while `backlog` reworded
  it), resolve it in the main checkout, commit, and carry on.
- `backlog` is exempt from the workstream rules. It is never deleted.

## Rebuilding the backlog page: ONE generator, and it is the tracked one

**Lutan, 2026-12-02, after it regressed again:** *"we keep regressing each time I start a new
chat."* He is right, and the cause is not carelessness in any one session — it is that the page
has two generators on this machine, one of them stale, and nothing in the repo said which to run.

**The rule, and it is the whole section:**

```powershell
node scripts/gen-backlog.mjs . .local/backlog.html
```

**While the bills are still being loaded, run `node scripts/bills-tally.mjs` first**, in the main checkout: it
counts bills, receipts and slips on production (read only) for the panel Lutan asked for at the top of the page.
Skipped, the panel keeps the old count and its old time (`docs/decisions/2026-12-26-bills-tally-on-the-backlog-page.md`).

Then publish `.local/backlog.html` to the **existing** artifact's URL with the Artifact tool
(`action: "list"` finds it — **Lanna Care Backlog**, pinned in his sidebar; never create a second
one, and read the live version first, as the tool requires).

- **`scripts/gen-backlog.mjs` is the ONLY generator.** It is tracked, it is reviewed, and it is the
  one that produces the page he actually reads.
- **Its first argument is a CHECKOUT PATH, not a file.** Given `.` it renders *that checkout's*
  `docs/backlog.md`, so **run the daily sync first** (`## The main checkout`) or you will publish a
  page missing everything filed on the `backlog` branch — it reports that in one quiet line you will
  not notice.
- **NEITHER CHECKOUT IS THE RIGHT ONE UNTIL BOTH DIRECTIONS OF THE SYNC HAVE RUN, and the two go
  wrong in opposite ways.** Measured 2026-12-03: `main` carried four ticks the `backlog` branch did
  not, because features tick their own item in their PR, so rendering the **backlog worktree** showed
  four finished items as open. Rendering `.` has the mirror fault — anything filed on `backlog` and
  not yet merged is simply absent. **So the fix is the sync, not the path:** `git merge backlog` into
  `main`, then `git -C ../Animal_Shelter_Backlog merge --ff-only main`, and only then does it stop
  mattering which you pass. **`git rev-list --count origin/main..origin/backlog` and the reverse must
  both be `0` before you publish**; two zeros is the one cheap proof that the page cannot be wrong in
  either direction.
- **`.local/gen-backlog.mjs` IS NOT IT.** A copy sat there, dated 12 November, named by the
  backlog-manager handover, and gitignored so no diff ever showed it rotting. It was renamed to
  `STALE-DO-NOT-USE-gen-backlog.mjs.txt` on 2026-12-02 so it cannot be run by that path. **If a
  runnable `.local/gen-backlog.mjs` ever reappears, it is a trap: get rid of it, do not use it.**

**What the stale copy silently drops, so you can recognise the regression from his description
rather than re-deriving it:**

| He says | What is actually missing |
| --- | --- |
| *"short title reverted to long title"* | it never reads `docs/backlog-names.json`, so every row falls back to its full title |
| *"the tags for stage are missing"* | no `waiting:` state chip (`buildable`, `lutan`, `director`, `parked`, …) on any row |
| *"what happened to the filters"* | the filter buttons act on those chips, so with no chips there is nothing to filter |

All three are **one fault with three symptoms.** If he reports any one of them, you published from the
wrong generator; do not go looking for three bugs.

**Prove it before you publish, on the file you are about to send** — the page is 550 KB, so grep it,
do not read it:

```powershell
node -e "const s=require('fs').readFileSync('.local/backlog.html','utf8'); for (const p of ['wfilter','data-wstate','class=\"nm\"']) console.log(p, (s.match(new RegExp(p,'g'))||[]).length)"
```

Every count must be non-zero, and `class="nm"` must equal the open-item count the generator printed.
**Zero on any of them means the stale generator.**

- **Verifying the FILE is not verifying the PAGE**, and say which you did. The built-in browser pane
  is not signed in to claude.ai, so a rendered check needs his own browser — worth asking for, not
  worth a silent assumption either way.
- **Republishing is part of a grooming round, not a favour afterwards.** The page is how he reads the
  backlog, so it is stale from the moment you sync and he will see it before you tell him anything.

## Database migrations

- Files live in `supabase/migrations/` and are numbered sequentially. The
  next number is one more than the highest file **on `main`**, so an
  unmerged branch never "owns" a number.
- **Schema changes land first, as their own small PR.** A feature that
  needs a migration is two streams in sequence, not one: a
  `claude/<feature>-schema` branch holding only the migration (additive,
  re-runnable, harmless to code that doesn't know about it), merged and
  applied to dev the same day; then the feature branch created from the
  updated `main`. Aim for one in-flight branch carrying a migration at a
  time; nothing reserves the slot, so `check-migration-numbers.mjs` settles the number: one past `origin/main`'s highest, no gaps. It asks `gh` for open PRs when it can (the hook never does), but **UNDER NO CIRCUMSTANCES PLAN MORE THAN ONE MIGRATION-CARRYING STREAM IN A BATCH** (Lutan, 2026-12-17, after batch 10 was set up with three queued behind each other and had to be backed out entirely: *"Under no circumstances are you to plan more than one migration in a batch"*). No queueing, no "the second waits", no exceptions; a migration found while writing a brief takes that stream OUT of the batch and goes back to him; `worktree.mjs streams` exits 1 on two: on 2026-11-25 CI (`--base origin/main`) failed #1880's `0440` as a gap and said to take `0439`, which #1881 held and had applied to dev, while the bare command passed on both branches (so bare and `--base` disagree for this check too, as for `check-test-plan.mjs`). **The second PR WAITS:** the first merges, it runs `node scripts/worktree.mjs sync`, pushes, and its number is correct with no rename. **Never rename onto a number another open PR holds, above all one already applied to dev.** If it says
  your file is already applied to dev, do NOT renumber it: stop and report. If two streams both
  need schema, their migrations go in one schema PR.
- Apply with `node scripts/apply-migrations.mjs` (`--dry-run` first for
  anything non-trivial, `--status` to look). It records each file in
  `schema_migrations` in the target database and applies only what is
  pending — never POST SQL by hand or paste files into the SQL editor.
- **`--dry-run` cannot validate a file that depends on another pending
  file, and reports it as FAILED.** Each file is dry-run in its own
  `begin … rollback`, so the previous file's changes are gone before the
  next one runs. On 2026-09-24 `0076_shelter_friends.sql` came back
  `FAILED: column c.archived_at does not exist` — a column added by the
  still-pending `0075_contacts_archive.sql` and rolled back before `0076`
  built a view referencing it. Both then applied cleanly, because a real
  apply commits each file before the next one starts. Same mechanism as
  the enum caveat: add-value and use cannot share the runner's per-file
  transaction. **The trap is that a red dry-run normally means "do not
  apply", and here the correct action was to apply.** So when a dry-run
  fails on something an earlier pending file would have provided, read
  both files before concluding the migration is broken — and report which
  it was, because "the dry-run failed" and "the file is wrong" are not the
  same statement.
- Only apply a migration from the branch you are about to merge. If a
  branch is abandoned, its migration must be reverted from the dev
  database (write a down-migration, apply it, delete both files) before
  the number is reused.
- A migration whose columns, views or functions are read by app code starts with
  `-- consumer: <repo path>[, <path>]` (`none` if nothing reads it). `apply-migrations.mjs`
  then warns, never blocks, when that file is not yet in the release assumed live
  (`docs/decisions/2026-10-02-migration-consumer-header.md`). No header, no check.
- Applied files are never edited; write a new one. Write every file to be
  re-runnable (`if not exists` / `or replace` / `drop … if exists`) as the
  existing ones are.
- To exercise a migration against real rows without keeping anything, run
  a `begin; … rollback;` block through the same API with a `do $$ … $$`
  harness whose `raise exception` assertions surface as errors.
  **A harness that claims to prove shelter scoping must set `request.jwt.claims` with `role=anon`
  (as `shelter_logo.sql` does), or say in its own comment that it proves nothing about anon.** A
  harness and the Management API send no claims, so `is_trusted_caller()` is true and every
  per-shelter policy stands aside; the 6 rows seen at #1788 were that artefact, and `0430` was
  written to fix a leak anon never had (`docs/decisions/2026-11-22-scoping-harness-claims.md`).

## Finishing a feature

Tick the item in `docs/backlog.md` (follow-ups you notice go on the
`backlog` branch, not the PR), record non-obvious design
choices as a new file in `docs/decisions/` (`<date>-<slug>.md`), and keep `README.md` accurate.
Commit messages say why, not just what.

**Then tick what else your work closed, not just your own item.** Search
`docs/backlog.md` for the files, tables, functions and features you changed
(`grep -n` on each name), and for every *other* open item, ask "can the
outcome this item describes still happen?" If not, tick it in the same PR
with a note saying what closed it (commit or PR, migration number, the line).
If it is only partly closed, add a note saying which part. A stream ticks its
own item and nothing else, and that is how the backlog fills with phantoms. On
2026-10-07 `/plan-day` spent four streams on work that had already shipped,
and a sweep then found five more open items that were already done, two of
them closed by work in an unrelated area. One was finished on 2026-09-30 and
cited by every Security item, yet still read open a week later. Finding a line
that agrees with an item is not the test; whether the bad outcome can still
happen is.

## Writing about the house network: the value goes in the Desktop notes

**This is a writing rule, not a scrub.** Nobody is being asked to go hunting
through git history, and a history rewrite was considered and rejected on
2026-11-01. Apply it as you write; there is nothing to go back and clean.

**The rule, in one line: put the VALUE in the network notes on Lutan's Desktop
and the MEANING in the repo.** *"Its WAN-side MAC, not the LAN-side one"* tells a
future reader everything the digits would and costs nothing. Where a document
needs an example address, use a placeholder (`<your model machine's address>`),
not a real one. Addresses, MACs, device models and network names live in the
Desktop notes.

**Why it bites: the repo has been public since 2026-09-18, on purpose** (private
would cap GitHub Actions at 2,000 free minutes a month against roughly 30,000
used, so CI would stop), **and git history keeps every version — so a value
committed once cannot be taken back by editing the file.**

**The headline of the search behind this is reassuring, and worth knowing before
you worry.** On 2026-11-01 nothing secret was found: no env file, credentials
JSON, private key, JWT or service-role-shaped string has ever been committed on
any branch, and no MAC, Wi-Fi name, tunnel id or account id is in the tree. What
*was* published is a drive serial (since removed), four LAN addresses and two
device models — none of them a credential. **Nothing was rotated and no history
was rewritten.** `docs/decisions/2026-11-01-hardware-identifiers-in-a-public-repo.md`
holds the full reasoning and names the scans, so nobody re-derives them.

**It is not only a disclosure rule, and this is the shape to copy.** The drive
serial was sitting inside an `fdisk` command, which made that line a latent
wrong-disk command in a private repo too (#1158). The tidy-up was a side effect
of a better command.

## A trap in this shell: `git show <rev>:<path>` lies about dotted paths

Git Bash rewrites any argument containing `:` as a Windows path list, so
`git show origin/main:.claude/skills/plan-day/SKILL.md` reaches git as
`origin\main;.claude\skills\plan-day\SKILL.md` and dies with *ambiguous
argument*. Reproduced 2026-10-13: `package.json` and `docs/backlog.md` work;
anything starting with a dot (`.claude/`, `.github/`) breaks. Piped, the error
disappears: `… | grep -c foo` prints `0`, exactly what "the file does not
contain it" looks like. A session once concluded a merged change had been
reverted from `main` this way; it had not.

**Never trust an empty or zero result from `git show <rev>:<path>` here.** Use
`git grep <pattern> <rev> -- <path>` or `git ls-tree -r <rev> --name-only -- <path>`,
or prefix the command with `MSYS_NO_PATHCONV=1`. (Kept in `CLAUDE.md`, not
`AGENTS.md`, because `next dev` rewrites that one.)
