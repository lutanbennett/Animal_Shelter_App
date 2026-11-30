import test from "node:test";
import assert from "node:assert/strict";
import { PROVIDER_ERROR_CODE, SIGN_IN_PROVIDERS, oauthOptions, providersFromSettings, signInProvider } from "./sign-in-providers.ts";

test("an unknown or absent provider behaves exactly as before: Google", () => {
  for (const bad of [undefined, null, "", "apple", "GOOGLE", "Azure", "github", 1, {}]) {
    assert.equal(signInProvider(bad), "google");
  }
});

test("each listed provider is accepted as itself", () => {
  for (const p of SIGN_IN_PROVIDERS) assert.equal(signInProvider(p), p);
  assert.deepEqual([...SIGN_IN_PROVIDERS], ["google", "azure"]);
});

test("Google's request is unchanged from before the list", () => {
  assert.deepEqual(oauthOptions("google"), { queryParams: { prompt: "select_account" } });
});

test("Microsoft asks for the email scope, which Supabase requires of Azure", () => {
  assert.equal(oauthOptions("azure").scopes, "email");
});

test("every provider has its own error code, and Google's is the one the login page already knew", () => {
  assert.equal(PROVIDER_ERROR_CODE.google, "google");
  assert.equal(PROVIDER_ERROR_CODE.azure, "microsoft");
});

test("Microsoft is offered only when Supabase says the Azure provider is on; Google always", () => {
  assert.deepEqual(providersFromSettings({ external: { google: true, azure: true } }), { google: true, azure: true });
  assert.deepEqual(providersFromSettings({ external: { google: true, azure: false } }), { google: true, azure: false });
  for (const bad of [null, undefined, {}, { external: null }, { external: { azure: "true" } }, "x"]) {
    assert.deepEqual(providersFromSettings(bad), { google: true, azure: false });
  }
  // Google stays offered even if Supabase reports it off: hiding the only way in is never this code's call.
  assert.equal(providersFromSettings({ external: { google: false } }).google, true);
});
