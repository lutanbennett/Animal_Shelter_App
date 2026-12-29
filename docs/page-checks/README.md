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
5. Write his answers in the result file, "no change" included, and build what he agrees to in the same stream. Anything large,
   or needing a database change, is offered to him as a new task and filed only on his yes.
6. **If he is not there, commit, say plainly that you are waiting for him, and stop.** Do not tick the task or merge as finished
   without his view. Never write down an answer he did not give.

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
