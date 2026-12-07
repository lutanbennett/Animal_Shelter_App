# Google AI Plus: what it is worth to us (#gaift), 2026-12-07

**The split: the subscription buys tools a person sits in front of. It buys nothing the app can call.**
Google's plan documentation says AI Plus is not eligible for API credits.
An app that calls Gemini needs its own API key, billed per token.

- **(a) = your attention.** You can do it yourself. No code, no extra money, nobody's approval.
- **(b) = your permission.** It needs code or configuration, a metered key, and your 2026-11-01 decision changed.

**Recommendation: try A1 and A2. Leave all of (b) alone for now.**

## Before pasting anything into Gemini

Google says people may review consumer Gemini chats and, depending on your settings, uses them for training.
The paid plan has no different terms. Turn that setting off in Gemini's history/activity settings, and still
never paste adopters', donors', carers' or staff members' names, phone numbers, addresses or messages.

## (a) Your attention only

| # | Idea | What you would do | Worth it if | Verdict |
|---|---|---|---|---|
| A1 | **Gemini Notebook over the manual**: ask "how do I…" instead of reading `/manual` | Open `/manual`, print to PDF, add it to a notebook | Ten real staff questions, at least nine answered correctly, including some in Thai | Try it. Re-add the PDF after releases or it goes stale |
| A2 | **Drafting adoption write-ups and social posts** | Paste the animal's facts (name, age, temperament; no people), edit the draft, save it as the bio | Five animals take clearly less time than writing them yourself | Try it. Check every fact: it will invent charm |
| A3 | **Funder and grant research** (Deep Research) | Ask for animal-welfare funders open to a Thai shelter, then open each source | It finds one real, open one you did not know | Cheap to try. The links are the evidence, not the summary |
| A4 | **Your own letters and notices**, drafting and a Thai gloss | Paste your own text, with no personal details | You send it with fewer rewrites | Fine for your own writing. Not a check on the app's Thai |
| A5 | **Gemini in Gmail** for shelter correspondence | Use it in the Gmail account that holds the plan | It saves time on mail you actually receive there | **Only helps if shelter mail arrives in that account** (not established). The plan lists family sharing for five others; what they get was not checked |
| A6 | **Google Flow adoption video** from photos (200 credits a month) | Upload a few photos, generate, watch it closely | An honest clip that you would post | **Weakest.** It generates movement that never happened, which can mislead an adopter about the animal |

**On the decision files:** a notebook over `docs/decisions/` **does not stand up as a staff aid.** There are about
1,500 files, written for developers, many superseded, and a notebook will quote an old answer as current. They also
exceed the reported 100-source limit for Plus (third-party figure), so they would have to be merged first. Use the
manual. In any notebook, use only what is already public in the repository, never your Desktop network notes.

## (b) Your permission

**What your decision was protecting** (`docs/decisions/2026-11-01-drop-anthropic-sdk.md`): no model vendor's SDK in
the product, no metered call possible, and the assistant's text not sent to a hosted service.

**The build will not necessarily stop it.** `scripts/check-llm-vendor-imports.mjs` goes red only if a file *imports*
a vendor SDK, including Google's. Google also offers an OpenAI-compatible address, and the app's existing plain-`fetch`
adapter takes any address and key. So the assistant could be pointed at Gemini by settings alone with every check green
(read in the code, never run). Only your decision stands in the way.

| # | Idea | Adds or replaces | Build work | Money | What you give up |
|---|---|---|---|---|---|
| B1 | Gemini behind the **assistant** | Gives it a language model (production has none set, per `#fchat` 2026-12-06) | Settings on the Pi, then testing | About US$2 per 1,000 sentences | Sentences, with animals' and people's names, go to Google |
| B2 | **Ask the Files page in words** (`#fchat`) | Adds search by sentence | B1 plus a new intent | As B1 | As B1. **You have already said no paid API for this** (2026-12-06) |
| B3 | A **"draft the write-up" button** | Replaces the copy and paste in A2 | New code | Under US$2 per 1,000 drafts | Animal records go to Google |
| B4 | Gemini as the **translation** engine | Replaces the Cloudflare Workers AI model | A new engine in `worker/translate-engines.mjs` | Cents to a few dollars a month at our volume (not measured) | Bios and clinical notes go to Google as well as Cloudflare. **Do not start this now** (below) |
| B5 | **Reading lab reports** on upload | Replaces the hand-run blood-work loading | New code, medical checking | Not estimated | Medical records go to Google |

**Money, as an estimate:** `gemini-3.5-flash-lite` paid tier, US$0.30 per million tokens in and US$2.50 out
([Google's pricing page](https://ai.google.dev/gemini-api/docs/pricing), read 2026-12-07), assuming about 5,000 tokens
in and 200 out per sentence. It is small, but it is a paid dependency with a billing account behind it.

**The free API tier is not a way round.** Google's [API terms](https://ai.google.dev/gemini-api/terms) say free-tier
input is used to improve its products, human reviewers may read it, and personal information must not be sent.

**Translation:** Gemini was **not** in the `#u2bo6` comparison. It compared Llama 3.3 with Llama 4 Scout
(`docs/decisions/2026-12-01-translation-model-bakeoff.md`). Do not add it or re-run it: two bilingual managers have a
marked comparison to give, and asking them again spends the scarcest thing here.
