# /upload-blood-work: the script stages reports locally, the session never opens Drive (#wsadd part 2)

Follows the rules in `2026-12-08-drive-ai-terms-rules.md`, which named this skill as the one path breaking them.

## What changed

- **The session reads** only local copies in `.local/blood-work-inbox/` (gitignored) under the checkout the script runs
  from, and is told never to open a report in Drive.
- **Code does all the Drive work**, with no model in it: `upload-blood-work.mjs stage` (replaces `inbox`) lists the
  inbox and downloads each file; `load` and `park` copy and move in Drive as before. The local copy is deleted once the
  report is loaded or parked.
- **`drive-ai-boundary` now reads `.claude/skills/`** and fails on a Drive connector tool name, a Drive REST URL or the
  mirror's path, in any file there. Today that is three skills (`clean-streams`, `plan-day`, `upload-blood-work`).

## Open: where reports come from (Lutan's)

Reports still arrive in the Drive inbox, so the copy the session reads came out of Drive through the API. The rules
file forbids extracting from the Pi mirror for that reason; it does not say whether a one-step staging copy is the same
case. **Not established.** Options:

- **(A)** reports are saved straight into a folder on this PC, and the script writes the original to Drive. Clearly
  inside the shape; changes what a person does. Needs an upload step the script does not have yet.
- **(B)** keep the Drive inbox and the staging built here. No change for anyone.

Recommended: (A), before 2027-02-01. Nothing enforces before then.

## What the check still does not catch

- A skill that says "use the Drive connector" in words, naming no tool.
- `.claude/agents/`, `CLAUDE.md`, the private lessons file, and a session that opens Drive unprompted.
- A connector tool added or renamed after today.

## The Addendum text

Tried once more, 2026-12-08: `workspace.google.com/terms/`, `workspace.google.com/terms/ai-tools-addendum/` and
`developers.google.com/workspace/ai-tools-addendum` all returned 404. Still unread.
