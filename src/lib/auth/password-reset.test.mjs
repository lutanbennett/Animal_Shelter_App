import test from "node:test";
import assert from "node:assert/strict";
import { GoTrueClient } from "@supabase/auth-js";
import { isRecoveryExchange, RECOVERY_LANDING } from "./password-change.ts";

// #rstsk: the callback knows a reset link from the exchange itself. This runs the installed auth-js against a fake server, so an
// upgrade that stops reporting redirectType fails here instead of silently signing people in without asking for a new password.
const user = { id: "00000000-0000-0000-0000-000000000001", aud: "authenticated", email: "a@example.invalid" };
const session = { access_token: "a.b.c", refresh_token: "r", expires_in: 3600, token_type: "bearer", user };

async function exchange(ask) {
  const store = new Map();
  const client = new GoTrueClient({
    url: "http://auth.invalid",
    flowType: "pkce",
    autoRefreshToken: false,
    detectSessionInUrl: false,
    persistSession: true,
    storage: { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => void store.set(k, v), removeItem: (k) => void store.delete(k) },
    fetch: async (url) => new Response(JSON.stringify(String(url).includes("/token") ? session : {}), { status: 200, headers: { "content-type": "application/json" } }),
  });
  await ask(client);
  const { data, error } = await client.exchangeCodeForSession("code");
  assert.equal(error, null);
  return data;
}

test("a reset link's exchange says it is a recovery, with no cookie of ours involved", async () => {
  const data = await exchange((c) => c.resetPasswordForEmail(user.email, { redirectTo: "http://localhost/auth/callback" }));
  assert.equal(isRecoveryExchange(data), true);
  assert.equal(RECOVERY_LANDING, "/account/password?reset=1");
});

test("any other emailed link is not a recovery", async () => {
  const data = await exchange((c) => c.signInWithOtp({ email: user.email }));
  assert.equal(isRecoveryExchange(data), false);
});
