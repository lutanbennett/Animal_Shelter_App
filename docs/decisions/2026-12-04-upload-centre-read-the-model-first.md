# #updct: can the assistant read a document at all? Not today. Do not build yet.

> **CORRECTED 2026-12-04: the read this file asks for is DONE. Production has no assistant model at all.** Measured by the planner over Meshnet on 2026-12-04: **no `ASSISTANT_` line in any env file the Pi can load, no `ollama`, and no OpenAI-compatible endpoint listening.** So section 1 ("not reachable from here", and its "one command") is finished work: do not go and read the Pi again. And the question *"can the model read an image or a PDF?"* (section 2) **has no subject, because there is no model**; `qwen3:8b` was a runbook suggestion that was never installed. Sections 1 to 3 stay as the record of what was asked, not as work to do.

2026-12-04, `claude/assistant-reads-documents`. Research only: no code, no migration, no change to any
assistant configuration. Answers the item's one cheap question, and records what could not be answered.

## Answer in one line

**Do not build the upload centre yet.** Nothing in the assistant can send a document to a model today, the
model it is documented to use cannot read one, and which model production really runs is not reachable
from a worktree. The cheap path that needs no model (a fixed "what have you got?" menu) is worth more than
the AI read and is a separate, smaller item.

## 1. What production's assistant is: NOT REACHABLE FROM HERE

Read in the repo: the provider comes from `ASSISTANT_LLM_PROVIDER`, `ASSISTANT_LLM_BASE_URL`,
`ASSISTANT_LLM_MODEL`, `ASSISTANT_LLM_API_KEY` (`src/lib/assistant/llm.ts`), registered in
`scripts/lib/runtime-config.mjs` lines 65-69. `ASSISTANT_LLM_BASE_URL` and `ASSISTANT_LLM_TIMEOUT_MS` are
**Pi-only** (`where: "pi"`): they live in the Pi's `.env.deploy.production`, and the model call runs on the
Pi (`2026-10-30-assistant-local-model-reachable.md`). The values are not in the repo, `.env.local` or
`wrangler.jsonc`, and the Worker never holds the base URL. Nothing in `docs/` records that a model was ever
pulled (`2026-10-30-assistant-openai-compatible.md`: "No live model was run").
**The one command that answers it:** `ssh lanna-pi-mesh "grep ASSISTANT_LLM /path/to/.env.deploy.production"`
(path per `docs/pi-hosting.md`; the key is never printed by name-only grep of the model line), or
`curl http://<model machine>:11434/v1/models` from the Pi. Stopped here as instructed.
The only model the repo names is the runbook's first choice, **`qwen3:8b`** (`docs/self-hosted-model-runbook.md`),
which is a *suggestion in a runbook*, not a measurement of production.

## 2. Can that model read an image or a PDF? No (for the one named); and a PDF never directly

`qwen3:8b` is a text-only model; the Qwen family's image readers are separate vision builds. Source: Ollama's
and Qwen's own model pages, **from knowledge, not re-fetched or run in this session**, so treat it as
"expected, to be confirmed by the one command above". Whatever model it is, a PDF is not accepted by an
OpenAI-shaped chat endpoint on Ollama: a PDF has to be turned into page images (or its text extracted) first.

## 3. Cost: NOT MEASURED

Self-hosted, so the honest unit is **seconds of the model machine**, not currency, and no vision model is
running to time. The existing text path already warns a CPU model "reads the whole prompt" before answering
and is capped at 25 s a step (`self-hosted-model-runbook.md`); an image adds many hundreds of input tokens per
page, so a multi-page invoice on a CPU model is very likely beyond that cap. That is an inference, not a
reading. **Video: not promised.** A model does not "watch" a video; it would be sampled frames, each priced as
an image. Out of scope for any first version.

## 4. Does the code path allow it? No: a code change, in two places

`src/lib/assistant/llm.ts` line 49-51: `LlmPart` is only `text | tool_call | tool_result`; there is no image
or document part. `toWire()` in `src/lib/assistant/llm-openai.ts` keeps only `text` parts and joins them into
a string `content`, so even a model that could see would be sent nothing. **To change:** add an image part to
`LlmPart`, and make `toWire()` emit `content: [{type:"text",...},{type:"image_url",image_url:{url:"data:..."}}]`
for it. A model that reads PDFs behind this client is still a no today. Also, the document would have to reach
the Pi's server action, which has the 1 MB server-action limit (`2026-09-25-upload-failures-...`) and the
direct-to-Drive upload route for large files (`2026-10-20-videos-uploaded-straight-to-drive.md`).

## 5. Screens it would replace, and the ones it cannot

From `type="file"` inputs in `src/`. **Could be replaced by one door** (staff, card-governed, a document
that belongs to a resident or a purchase):
- `src/app/bills/BillsInbox.tsx`, `src/app/bills/import/ImportBills.tsx`: bill intake.
- `src/components/BillPhotoField.tsx`, `BillPhotosSection.tsx`, `src/app/maintenance/[id]/MaintenanceBills.tsx`: bill photos.
- `src/app/clinic-visits/[id]/ReportSection.tsx` and `src/components/AttachmentUploader.tsx`: lab and clinic reports.
- `src/app/medical/photos/MedicalPhotoUploader.tsx`, `src/app/photos/add/AddPhotosFlow.tsx`: resident photos.
- `src/app/management/medications/MedicationStockCards.tsx`: medication label photos.

**Cannot be replaced** (not "a document for a resident", different audience, or content authoring):
`admin/website/*` (hero, gallery, logo, donation channels, page photos), `admin/facility-map/PlanUpload.tsx`,
`admin/shop/ShopLinksEditor.tsx`, `platform/content/*`, `memes/*`, `reels/ReelForm.tsx`,
`management/foundation-papers/PapersPanel.tsx`, `management/shelter-friends/new/FriendWizard.tsx`,
`contacts/[id]/ShelterFriendCard.tsx`; and the non-staff ones that sit outside the card system by decision,
`adopter-update/AdopterUpdateForm.tsx` and `services/report-animal/ReportForm.tsx` (public).
**Honest count: about five staff screens collapse; roughly twenty do not.** Those five are still reached from
the resident or purchase they belong to, where the page already knows the resident, which is why a wrong
match cannot happen there. **A door that must first work out the resident is a step backwards on exactly those
screens**, so "simplifies the interface considerably" is not yet shown.

**What the two proven paths prove:** `upload-blood-work` (+ `scripts/upload-blood-work.mjs`) shows a
reviewed, ask-when-unsure, refuse-rather-than-guess load into the clinic visit works for one document type.
It does **not** prove the model reads documents inside the app: there Claude Code reads the PDF in a session
the user is present in, not the shelter's self-hosted assistant, and the bill path is a form, not a reader.

## 6. Decision

**Do not build the upload centre now.** Order of work if he wants it:
1. Confirm production's model with the one command in section 1 (a ten-second read, needs his hands or ssh).
2. If a vision model is wanted: that is the hardware conversation under `#zero-ongoing-cost`; measure seconds
   per page on it before anything else.
3. Then a first version covering only **a vet bill and a blood-work report**, refusing everything else, with
   no upload-centre card: each filing applies the activity's own cards (`can(perms, ...)` as its own action
   asks), every record marked "from an upload" and one-press correctable; a resident is never guessed (ask,
   and the shelter's record decides).
Until 1 and 2 exist this is research, not a build.
