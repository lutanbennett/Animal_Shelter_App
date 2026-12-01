# Translation model bake-off: the tool, the second model, and what is left (#u2bo6)

**2026-12-01, `translation-model-bakeoff` stream.**

## What was missing

The item asked two bilingual managers to compare two models on twenty real bios and twenty real vet
notes. Only one model had ever drafted (`workers-ai:@cf/meta/llama-3.3-70b-instruct-fp8-fast`), so
there was nothing to compare.

## Step zero, measured on dev (`qxkmhwybjggxvsfxsxbd`), 2026-12-01, Management API query

`translations` grouped by `engine` and `status`: 74 `draft` from `workers-ai:@cf/meta/llama-3.3-70b-instruct-fp8-fast`
(latest 2026-11-30), 4 `draft` from `claude-opus-5`, 6 `approved` from `human`, 1 `pending` marked
`mt-retry:3:…`, and 66 `pending` with no engine. **Four distinct engine values, one machine model.**
78 drafts in all. (The 2026-11-06 reading of 149 with an engine and 137 drafts is no longer what dev
holds; dev is shared and its rows come and go.) `translatable_fields` has no `machine`-tier row, so
the machine tier is not built.

## What was built

`scripts/translation-bakeoff.mjs`, plus `scripts/translation-bakeoff/worker.mjs`, a Worker that
runs only under `wrangler dev` for one run and is never deployed. The Worker calls the cron's own
Workers AI engine from `worker/translate-engines.mjs` with `TRANSLATE_MODEL` set per call, so each text
gets **the existing per-tier prompt** (`PROMPTS.reviewed` for bios: natural, keep names and breeds;
`PROMPTS.machine` for clinical notes: literal, keep drug names, doses, units, numbers and dates),
then `cleanOutput`, then `checkOutput`. A draft that `checkOutput` would refuse is still shown, with
the reason. Wrangler's own login reaches Workers AI. **Nothing is written to any database.**

## The texts: how they are chosen

Up to `--count` (default 20) **distinct** bios (`residents.bio`, at least 40 characters) and up to
20 distinct clinical texts (`clinic_visits.reason` and `.notes`, `weight.notes`,
`prescriptions.notes`, `blood_tests.results`, at least 12 characters), each set ordered by md5 of
the text. So the same database always gives the same set, and both models get the same texts.

**Dev has no real texts.** It holds 8 distinct fixture bios and 8 distinct fixture clinical texts
(the "ZZ walkthrough visit" kind). The dev run proves the tool works, not which model is better.
**Real texts exist only on production**, so the comparison the managers mark has to come from
production (below).

## The second model: `@cf/meta/llama-4-scout-17b-16e-instruct`

Constraints: open weights, zero ongoing cost, nothing on site. In practice that means Workers AI.

- **Qwen3** (`@cf/qwen/qwen3-30b-a3b-fp8`), the family the item named: tried, and Workers AI
  answered `5028: … was deprecated on 2026-11-20`. Not available.
- **Gemma 3** (`@cf/google/gemma-3-12b-it`): tried, and Workers AI answered `5018: This account is
  not allowed to access`. That model needs a licence accepted on the Cloudflare account. Accepting
  an agreement is Lutan's to do, so it was not accepted. If he accepts it, the comparison can be
  re-run with `--models @cf/meta/llama-3.3-70b-instruct-fp8-fast,@cf/google/gemma-3-12b-it`.
- **M2M100** (already an engine): it takes no prompt, so it cannot follow the per-tier instruction.
  That makes it the straw man.
- **Llama 4 Scout**: worked on every dev text, with no refusals. Thai is an officially listed
  language for both it and Llama 3.3, so neither is being asked to do something it was not built
  for. It is a newer generation with a different (mixture-of-experts)
  design, so it is a fair opponent and not a weaker copy of the current model.

The managers are not told which model is better, and this stream does not say either.

## The layout

Two pages go into a `Translation comparison <date> (<env>) - PRIVATE` folder on Lutan's Desktop:

- `comparison.html` is for the managers. It opens with plain instructions. Each item shows the English,
  then "Version 1" and "Version 2", with four tick boxes (1 better, 2 better, both fine, both
  wrong) and a line for a reason. Which model is "Version 1" is set **per item** from a hash of the
  text, so it can be repeated but has no pattern a reader can pick up. It prints one item per block.
- `answer-key.html` is for Lutan. It says which model each version was. He keeps it back until both
  managers have finished.

**The content is real shelter text and the repository is public, so none of it is committed, put in
the PR or put in a test plan.**

## How the verdict comes back

**A printed copy each, ticked by hand, handed to Lutan (or a photo of it).** A session then counts
the ticks against the answer key, writes the counts on the backlog item, and the schema stream builds
for the model the managers chose. This is the lightest durable option: the paper is the record, and
no screen or form is built for a one-off choice between two models by two people.

## The production reading: refused here, so it is Lutan's

The script has a counts-only mode. From this worktree, the command
`node scripts/translation-bakeoff.mjs --reading --env production` was refused by the auto-mode
classifier: *"Permission for this action was denied by the Claude Code auto mode classifier. Reason:
[Unauthorized Access]."* It was not retried or worked around, and this worktree has no
`.env.deploy.production`. So the reading is **not read** and is Lutan's. From the main checkout he runs:

    node scripts/translation-bakeoff.mjs --reading --env production

and, for the real comparison, the same command without `--reading`.

## Not done, on purpose

The machine-tier schema has not been built, and no migration file has been left ready for it. That
waits on the managers' choice. `#u2bo6` is not ticked; its title and tail now say what is left.
