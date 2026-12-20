# The assistant answers through Cloudflare's free Workers AI, as an interim (2026-12-20)

**Lutan, 2026-12-20:** *"Yes go with the cloudflare solution as an interim"*, and, on tests: *"I need to move forward"*. Settled; do not ask again and do not propose more testing. Backlog `#z04wr` t19. It replaces, for the interim only, the runbook rule that a hosted open model is ruled out (marked superseded in place in `docs/self-hosted-model-runbook.md`, with what moves it back).

## Step zero
`git grep "workers-ai|cloudflare.com/client/v4" -- src/lib/assistant` returned nothing and no decision file covered it: the gap was there. Carried on.

## The proof (own work, not a study)
`node scripts/assistant-cloudflare-proof.mjs` runs the real `interpretSentence()` and the real tools over an invented shelter (three animals, two enclosures) through `wrangler dev` and the Worker `AI` binding, with the sign-in already on this PC (no new key). 12 sentences, 6 in Thai, one no action. `@cf/zai-org/glm-4.7-flash`, 2026-12-20, PC otherwise quiet:

- **Tools work, Thai works.** 11 of 12 right action and right animal, with thinking off. The one miss: `Panda had rabies today` came back as a **death** (cause "rabies"), the exact fault the small local model had.
- **Speed: 1 to 4 seconds a step** typically, 2 steps a sentence. Three steps in 24 (all of them inside the proof run with thinking `medium`) took 20 to 26 s, past the 20 s step cap, which would fall back to the keyword reader. The earlier thinking-off run had one step of 9.8 s and none over 20.
- **Cost: about 55 neurons a sentence**, ~8,200 tokens in and ~250 out for two steps (the 17 tools are most of the input). **About 180 sentences a day** from the 10,000 free neurons if nothing else used them, about 110 within our limit of 6,000. Worked out from the token counts at the published rates; the binding does not return neurons.
- **Thinking.** Sending `reasoning_effort: medium` changed nothing measurable: the same output tokens (~250 a sentence), the same 11 of 12, the same death misread. So thinking is **off** for Cloudflare (`ASSISTANT_LLM_REASONING=none`). The setting exists and defaults to none; whether the service honours it on this model is not established, and no second model was tried since the first did not fail.

## What changed in the code
- `ASSISTANT_LLM_REASONING` (none/low/medium/high) and `ASSISTANT_LLM_MAX_TOKENS` are settings; with nothing set the request is byte-for-byte what it was (`reasoning_effort: "none"`, 1024).
- **A death is never drafted from a sentence that does not say the animal died** (`saysDeath`, English and Thai words, in `interpret.ts`). Thinking did not prevent it, so the check is code: such a draft is dropped and the keyword reader answers. This is a **decline, not a question**: the brief said "asks the person"; the existing question mechanism asks only for missing fields of a draft and has no yes/no, so a second mechanism was not built. The person can say it plainly ("Panda died") and get the card, which they confirm as always.
- **Used up or down.** Cloudflare's published error for the exhausted day is **code 3036, HTTP 429** (the brief and an earlier note guessed 4006; the errors page does not list it). Capacity is 3040, also 429 ("try again"): that stays `rate_limited`, not latched. 3036 becomes `allowance_used`; the conversation stops asking until 00:00 UTC (the service's own reset) and shows one plain notice, English and Thai. Any 5xx or an unreachable service stays `unavailable` (asked again after 3 minutes, as before).
- **Our own daily limit**, `ASSISTANT_LLM_DAILY_NEURONS` (unset = none, as now). `daily-limit.ts` works neurons out from tokens at settable rates. The count is the larger of this server's tally and the day's `assistant_actions` rows the caller can read (their `exchange.usage`). **Known weakness, said plainly:** the audit row is written only for a sentence that recorded something, and a Worker instance does not see another's tally, so this undercounts. It is a belt; the braces are Cloudflare's refusal on the free plan. No table was added (this stream has no migration); if an exact count is wanted, that is a migration for another stream.

## It must never cost money
- **Whether the account is on Workers Free: not established by a read.** The wrangler sign-in on this PC holds `account (read)` only and reaches no plan field. **Where Lutan sees it:** Cloudflare dashboard, Workers & Pages, Plans (it must say Free). On Free a call beyond 10,000 neurons fails and is not charged; on Paid it is charged. Do not move to Paid while this is switched on.
- Our limit 6,000 sits under 10,000 and leaves 4,000 for the translations (same account, capped by `TRANSLATE_REVIEWED_DAILY`).
- The real allowance was not used up to see the refusal: the handling is proven with a made-up 429 in a test.

## What is sent (nothing more than today's design)
Per step: the system text, the sentence, the person's last three sentences as `history` (outcome, kind, resident id), the 17 tool definitions, and what a lookup returns: resident name (and Thai name), code, enclosure, status; enclosure, zone, clinic, carer, vaccine and medicine names. Never the whole resident list: the model asks. No AI Gateway, so no logging there. Cloudflare says inputs are not used for training and not kept after the reply. `/privacy` and the manual say nothing about the assistant staying on the shelter's own computer, so there was nothing to correct; **but once switched on, `/privacy` should say the sentence and those rows go to Cloudflare**, and that sentence would be false until then, so it belongs to the switching-on task.

## The key (Lutan makes it; this stream does not)
Its own token named `assistant-workers-ai`, never the deploy key, server-side only (Pi values file and Worker secret `ASSISTANT_LLM_API_KEY`; both entries already exist in `scripts/lib/runtime-config.mjs`, and `ASSISTANT_LLM_BASE_URL` is now `both`, since a Cloudflare address is reachable from the Worker too). Steps, from Cloudflare's REST API page: dashboard, Workers AI, **Use REST API**, **Create a Workers AI API Token** (prefilled: `Workers AI - Read` and `Workers AI - Edit`), rename it `assistant-workers-ai`, Create, Copy once. The page does not say whether it can be limited to one account; the account has one. Also copy the Account ID from the same page. **Not proven by this stream:** the `/client/v4/accounts/<id>/ai/v1/chat/completions` address itself (no key to call it with); the proof used the Worker binding, which takes the same body. The switching-on task proves it live.

## Not done, said out loud
Deliverable 11 (the app on dev with the stand-in, desktop and 390 px, English and Thai): see the PR body.
