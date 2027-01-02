# Page checks (#pgchk)

One file per task in this folder, copied from [`_template.md`](_template.md) and named after the page
(`residents.md`, `account-nav-layout.md`; a two-page task may use two files or two sections of one).
[`residents.md`](residents.md) is the worked example. **Sizing and speed are the stream's own
work. The UI part is a conversation with Lutan, in the stream** (next section).

## The UI part needs Lutan

Lutan, 2026-12-29: *"there should be a dialogue in the stream asking me about UI"* and *"I'm happy for the stream to do speed
checks and sizing checks without me but the UI part of this needs a human view"*. Until then streams wrote UI suggestions in
these files and finished without asking him; only the residents list was discussed, because he stepped in.

1. Do sizing and speed first, so his time goes on the UI only.
2. Show him each page on a phone, an iPad and a PC (send him the screenshots; dev's made-up records only), and say in a line what the page is for.
3. **Ask what he would change before offering your own ideas.**
4. Then put your UI suggestions to him **one at a time**, in plain words, each with what you recommend.
5. Write his answers in the result file, "no change" included. **Build nothing:** see the next section.
6. **If he is not there, commit, say plainly that you are waiting for him, and stop.** Do not tick the task or merge as finished
   without his view. Never write down an answer he did not give.

## A review changes nothing in the app: agreed changes go on `#pgfx5`

Lutan, 2026-12-31: *"get the page review streams to add the changes to backlog items rather than updating themselves, this
allows us to capture a group of changes and run them as a dedicated stream"*. This replaces building them in the review
(`docs/decisions/2026-12-31-page-reviews-collect-changes.md`).

1. When the conversation is over, show him the **full list** of agreed changes once, sizing and speed fixes included, worded as they
   will be filed. **Wait for his yes**, then file exactly that. A change he did not agree to is not filed.
2. They go on the one STANDING item, **Build the changes agreed in page reviews** (`#pgfx5`; Lutan, 2027-01-02). Never create another:
   its task `t999` keeps it open until every page is reviewed and every change built, so a round never finds it closed. (`#pgfix` and
   `#pgfx4` were earlier per-round items, now closed.)
3. **Group by what is touched, not by page.** Read the open `#pgfx5` tasks first; if the change is there, add your page to that task.
   A header fault on six pages is one task.
4. Each task says what to change, on which pages, and which `.local/page-checks/<page>/` screenshot shows it (the file name only:
   nothing about what a real record holds). A change needing a migration is a task of its own and says so.
5. File in the `backlog` worktree in one go: fetch and merge `origin/main`, edit, commit naming `#pgfx5`. Two other reviews are filing
   at the same time, so never leave it uncommitted, and take the task id one past the item's highest as you write it.
6. The review is finished once his answers are recorded and the agreed changes are on `#pgfx5`. Tick its own `#pgchk` task in the PR,
   which carries only the result files and the test plan. It does not wait for the changes to be built.

After each round of three reviews the planner puts the open `#pgfx5` tasks into the next plan as one stream.

The repository is public. **Screenshots stay out of it**: they go to the main checkout's gitignored
`.local/page-checks/<page>/`. Write no real record, person or amount into a result file.

## What is checked, and where each result goes

| Check | How | Goes in |
|---|---|---|
| Phone (375), iPad upright (768), iPad on its side (1024) and PC (1440), English and Thai | `check-phone-width.mjs` (below), then **read every screenshot** | Sizing |
| Labels and both languages | read the screenshots and the page's code: English left in Thai, hard-coded strings, words that do not match other pages | UI changes |
| Controls gated by cards | list every button, link and form; find the card activity each action asks (action file or RPC); load the page holding **one card that only reads** and confirm the rest are not drawn | Card gating |
| Speed, measured | `time-pages.mjs` (below), three rounds | Timings |
| Speed, how it feels | something useful straight away (first paint, what is on the first screen), jumping (`jump` column), does a press show anything within 150 ms | Feel |

## Running it

Start the dev server (`node scripts/worktree.mjs dev`). In Git Bash, `export MSYS_NO_PATHCONV=1` first.

```
node scripts/check-phone-width.mjs --roles=admin --no-public --pages=/a,/b --shots=C:/Development/Animal_Shelter_App/.local/page-checks/<page>
node scripts/check-phone-width.mjs --roles=admin --no-public --pages=/a,/b --shots=... --width=768
node scripts/check-phone-width.mjs --roles=admin --no-public --pages=/a,/b --shots=... --width=1024
node scripts/check-phone-width.mjs --roles=admin --no-public --pages=/a,/b --shots=... --width=1440
node scripts/time-pages.mjs --base https://test.lannacare.org --cards <card> --pages /a,/b --rounds 3
```

- The 44 px tap rule is judged at 375, 768 and 1024 (touch screens), not at 1440. The tool exits 1 when it finds something; that is the finding, not a broken run. Count the header's buttons once, not on every page.
- `--roles=admin` is only the login used for sizing, because Admin draws every control. It says nothing about who may use the page.
- Time with **one card that opens the page and draws the most controls**, and name it.
- Time against the **test site** (a deployed build on dev's database), not `next dev`, which compiles on first visit.
  Say which site every figure came from. Dev holds less data than production, so list and search times are a floor.
- **Take timings only when nothing is building**, and copy the tool's `machine load` line into the result. A figure taken
  during a build is marked as such, not quoted as the page's speed.
- An `[id]` page needs the list page that links to it in `--pages`, or there is no example to open.
- `--pages` takes the addresses `check-menu-coverage.mjs --card=<key>` prints.
- The pages `check-phone-width.mjs` seeds no longer all exist: a `clinics` row is skipped with a warning, so `/clinics/{clinic}` is not covered by it.

## Feel

No tool presses buttons. Use `scripts/lib/driven-session.mjs` from a throwaway `scripts/_x.mjs` (never committed): click the
main filter or button, look after 150 ms for any change or busy mark, then time until the new content is there.
