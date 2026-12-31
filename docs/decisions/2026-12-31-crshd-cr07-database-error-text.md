# CR-07 (#crshd t6): raw database error text no longer reaches a person

**Measured 2026-12-31** with the new lint rule: 529 places in 192 files put a `.message` in front of a person
(returned from an action or loader, or printed on a page). The review's 194 counted only `refuse(error.message)`
and `error: error.message`, and missed the pages that print a failed read.

**What a person sees now** (`src/lib/db-error-text.ts`, `dbErrorText()`):

- A sentence one of our own functions raised is kept: codes `P0001`, `P0002`, `22023`, `23001`, `23505`,
  `23514`, `42501`, unless the wording is Postgres's own (`violates`, `permission denied`, `relation`, `column`, …).
  Read from the migrations: our refusals use these codes. **This is a wording test, not a list of functions**, so a
  new raise that uses those words is hidden behind the plain sentence (safe direction), and it shows in the log.
- Everything else goes through `dbRefusal()`: refusal key, duplicate / not accepted / not allowed, or
  "something went wrong, reference …" with the raw error in the server log.

Helpers that match a constraint name (weight, prescription, projects, recurring jobs, bills settings, duplicate
supplier, microchip) still match first and fall through to `dbErrorText()`.

**Not converted, on purpose** (listed in `eslint.config.mjs`): the Admin status checks and `src/lib/status/`
(a diagnostics page whose job is the detail), Google and Cloudflare API errors (`src/lib/google/`,
`calendar-sync.ts`, `worker-domains.ts`), and cron results (`drive-links/run.ts`, `photo-retention.ts`,
`staged-sweep.ts`).
Some of these also carry database text to the Admin status page.

**A second pass the same day** found sites the first rule could not see (`catch (e)`, a plain `new Response(…)`
body, a cast `(error as Error).message`, `let message = …`); the rule now covers those. 529 was the first
count, not the total.

**get-t.ts registers the reader's words with `db-error-text.ts`** rather than being imported by it: eleven lib
files that use the helper are also imported by browser components, and the build fails on a server-only import.
A route that never loads get-t answers in English.

**The rule** (`eslint-rules/no-raw-error-message.mjs`) fails a `.message` on an error-named value that is returned,
printed in JSX, put in an `error`/`message`/`detail`/`note` property, or passed to `refuse`/`setError`. **It cannot
see** a message first stored in a variable with another name, or an error value named something else.
