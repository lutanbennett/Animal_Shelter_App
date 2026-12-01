// A throwaway Worker that `scripts/translation-bakeoff.mjs` runs under `wrangler dev` for the length of
// one bake-off and then stops. It exists so the comparison goes through the SAME code the cron uses —
// the Workers AI engine, the per-tier prompt, cleanOutput and checkOutput in worker/translate-engines.mjs —
// with only the model changed, which is what TRANSLATE_MODEL is for. It is never deployed.
//
// POST { model, text, tier } → { text, rejected }: `text` is what the model wrote after cleanOutput,
// `rejected` is checkOutput's reason when the cron would have refused it (null when it would have kept it).
// A refused answer is still returned, because the managers should see what each model actually wrote.
import { ENGINES, cleanOutput, checkOutput } from "../../worker/translate-engines.mjs";

export default {
  async fetch(request, env) {
    if (request.method !== "POST") return new Response("POST { model, text, tier }", { status: 405 });
    const { model, text, tier } = await request.json();
    const request_ = { text, from: "en", to: "th", tier };
    const engineEnv = { ...env, TRANSLATE_MODEL: model };
    try {
      const out = cleanOutput(await ENGINES["workers-ai"].translate(engineEnv, request_));
      let rejected = null;
      try {
        checkOutput(text, out, request_);
      } catch (err) {
        rejected = String(err?.message ?? err);
      }
      return Response.json({ text: out, rejected });
    } catch (err) {
      return Response.json({ error: String(err?.message ?? err) }, { status: 502 });
    }
  },
};
