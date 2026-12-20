// Throwaway Worker for `scripts/assistant-cloudflare-proof.mjs`, run under `wrangler dev` only, never deployed.
// POST /v1/chat/completions  ->  env.AI.run(model, body): the same account allowance the translations use,
// reached with the wrangler sign-in already on this PC, so no new key. Reports the model's raw answer.
export default {
  async fetch(request, env) {
    if (request.method !== "POST") return new Response("POST /v1/chat/completions", { status: 405 });
    const body = await request.json();
    const model = body.model;
    delete body.model;
    try {
      const out = await env.AI.run(model, body);
      return Response.json(out);
    } catch (err) {
      return Response.json({ error: String(err?.message ?? err) }, { status: 502 });
    }
  },
};
