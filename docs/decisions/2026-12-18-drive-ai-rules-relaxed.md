# Drive and AI rules relaxed (#wsadd t6 answered, t10 done)

Lutan, 2026-12-18, answering #wsadd t6: **relax**. Re-reading Google's Workspace AI Tools Addendum
(`https://workspace.google.com/terms/ai-tools/`), it governs HOW a tool connects to Workspace, not whether an AI may
read a stored file. So a model may read a shelter's documents from that shelter's own Google Drive, and from the Pi's
mirror (`/mnt/lanna-mirror`) when reading many. The arrival area on the Pi is not built (t7 dropped).

## Rule by rule: kept, relaxed or removed

| Rule (where it lived) | Now | Why |
| --- | --- | --- |
| Rule 2, assistant/model/extraction code may not reach Drive (check, `drive.ts`, `serve-photo.ts`, `scripts/pi/drive-*`, Drive REST URLs) | **Kept, reworded** | Addendum item 1: a tool that is or is driven by an AI model must reach Workspace through a Google MCP. Our own code that calls a model, extracts, or is the assistant calling the Drive REST API is that case. A model reads Drive through the Drive connector instead. |
| Mirror ban (`mirror-read.ts`, `MIRROR_DEST`, `lanna-mirror`) in code and skills | **Removed** | The mirror is a local copy on our Pi; the addendum is silent on local copies. Item 2(d) (no retained user data after access is revoked) is t5's question, handled by closed-shelter retention, not by blocking reads. t5 stays open. |
| Skills may not name Drive connector tools | **Removed** | The connector is a Google MCP, which is what item 1 requires. |
| Skills may not name a Drive REST URL | **Kept** | Item 1 again: curl to the Drive API is not an MCP. |
| Suggest/extract functions may not take a Drive file id | **Removed** | A model may read the stored file; the arrival-copy design is dropped. |
| No file may name both arrival folder and mirror | **Removed** | The arrival folder is not being built. |
| Death-write allowed edge (assistant -> `archive-deceased-resident.ts`) | **Kept** | Fixed code after a person confirms; nothing reaches the model. |
| Rule 1 (`#fchat` index holds database fields only) | **Relaxed, not enforced** | Never enforced by the check. Embeddings and the like are `Google Technical Information` (30-day cap, item 2(b)); not resolved here. |

## Not enforceable by this check

A shelter's Drive or mirror read must be for that shelter only. The check reads imports, not data flow, so it cannot
see this; it stays a review rule (the mirror is laid out per `shelters.key`).
Also unresolved: an in-app model path that fetches Drive bytes by REST is banned by the kept guard; if one is wanted it
needs a Google MCP route, which is its own piece of work.

Supersedes the matching parts of `2026-12-08-drive-ai-terms-rules.md` and `2026-12-09-drive-ai-staging-order.md`.
