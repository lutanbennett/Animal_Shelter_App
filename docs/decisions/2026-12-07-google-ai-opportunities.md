# Google AI Plus opportunities: the judgements (#gaift)

**2026-12-07, `google-ai-opportunities` stream.** The document is `docs/google-ai-opportunities.md`. No code changed.

## `ASSISTANT_LLM_PROVIDER`: the door is built

`createLlm()` in `src/lib/assistant/llm.ts` reads it under that name, and `src/app/assistant/interpret.ts` calls
`createLlm()`. It is not a test-only variable; `scripts/lib/runtime-config.mjs` and `.env.example` list it too.
There is **one** implementation (`llm-openai.ts`, answering to `openai-compatible`, `openai`, `ollama`), so Gemini
would need no new one: `ASSISTANT_LLM_BASE_URL` set to Google's OpenAI-compatible address
(`https://generativelanguage.googleapis.com/v1beta/openai/`), plus a model id and key. The adapter appends
`/chat/completions` and sends a Bearer token and function tools, which Google documents as supported. **Never run
against Google**, so this is a code reading, not a proof.

**This corrects `#gaift`'s own text:** an in-app Gemini call does not have to turn the build red.
`check-llm-vendor-imports.mjs` catches imports only. The 2026-11-01 decision recorded that gap and Lutan left it
(accepted risk). Leaving the address unchecked was not permission to use a hosted service, so it is still his call.

## Gemini was not in the translation bake-off

Checked in `docs/decisions/2026-12-01-translation-model-bakeoff.md`: Llama 3.3 70B against Llama 4 Scout. Qwen3 was
deprecated, M2M100 takes no prompt, and Gemma 3 (Google's open model, not Gemini) was refused for an unaccepted
licence. The Desktop result files were not read.

## Read on Google's pages, 2026-12-07

Pages, not tests: AI Plus has no API credits
([plans](https://aistudio.google.com/docs/google-ai-plans)); prices
([pricing](https://aistudio.google.com/docs/pricing)); free-tier data use and human review
([terms](https://aistudio.google.com/docs/terms), effective 2026-03-23); consumer chat review and training
([privacy hub](https://support.google.com/gemini/answer/13594961)); what Plus lists
([plans page](https://one.google.com/about/google-ai-plans/), Thailand version). The terms page confirms what
`#fchat` had from recollection.

## Not established

- Which mailbox shelter correspondence arrives in, so whether A5 reaches it.
- What family members of the plan get, and how many Flow credits a short video costs.
- The Notebook source limit for Plus (100 is from third-party pages).
- Whether production's assistant settings are still unset: quoted from `#fchat` (2026-12-06), not re-read.
- Whether Gemini answers the adapter correctly (never run).
- Gemini translation cost at our volume (text volume not measured).

## `#eqzfp`

Retired, and nothing on it is open. This document answers nothing there beyond: the AI half of the plan is
person-facing only.
