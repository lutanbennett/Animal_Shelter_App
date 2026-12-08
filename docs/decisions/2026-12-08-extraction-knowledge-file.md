# The AI's knowledge file: a public companion to the private lessons file (#kbase)

2026-12-08.

## What was found at step zero

There is no `lessons.md` in the repository and none was ever committed on any branch. **It does exist outside it:**
`LCA blood work\lessons.md` on Lutan's OneDrive (7,641 bytes, last written 2026-10-17), read and updated by
`/upload-blood-work` since 2026-10-15 (`2026-10-15-upload-blood-work-skill.md`). So `#kbase` and `#xtrac` are right
that it exists; a check of the repository alone cannot see it.

## Decision

`docs/extraction-knowledge.md`. It holds only what can be public: general reading rules, the seeded panel types and
the measurements. Real layouts, tables, aliases and corrections stay in the private file, which overrides it.

- Not called `lessons.md`, so that "the lessons file" keeps one meaning.
- In `docs/`, because no code reads it yet. When extraction is built, it moves or is loaded from there.
- No store, embeddings or stored document text: Lutan held off on the first two, and `#wsadd` rules out the third
  for now.

## Left open

`#kbase` stays open. A report that is read still does not leave its text behind. On the private file's custody the
item says it is in no backup, while the 2026-10-15 decision says OneDrive backs it up; neither was tested here.
