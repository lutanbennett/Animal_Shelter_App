import test from "node:test";
import assert from "node:assert/strict";
import { PROVIDER_ERROR_CODE, SIGN_IN_PROVIDERS, choiceRefusal, offeredFor, oauthOptions, providersFromSettings, shelterChoice, signInProvider } from "./sign-in-providers.ts";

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

// #prvpk: a shelter picks its own buttons.
const both = { google: true, azure: true };
const googleOnly = { google: true, azure: false };

test("a shelter with no choice (null) gets everything the environment offers", () => {
  assert.deepEqual(offeredFor(both, null), both);
  assert.deepEqual(offeredFor(googleOnly, null), googleOnly);
});

test("a shelter may hide a provider the environment has on", () => {
  assert.deepEqual(offeredFor(both, ["google"]), { google: true, azure: false });
  assert.deepEqual(offeredFor(both, ["azure"]), { google: false, azure: true });
  assert.deepEqual(offeredFor(both, ["google", "azure"]), both);
});

test("a shelter can never show a provider the environment has off, and the floor is Google", () => {
  assert.deepEqual(offeredFor(googleOnly, ["azure"]), googleOnly);
  assert.deepEqual(offeredFor({ google: false, azure: false }, null), googleOnly);
});

test("an unreadable column reads as null (everything), never as nothing", () => {
  for (const bad of [undefined, null, "google", [], ["gogle"], [null], 3, {}]) assert.equal(shelterChoice(bad), null);
  assert.deepEqual(shelterChoice(["azure", "x"]), ["azure"]);
  assert.deepEqual(shelterChoice(["azure", "google"]), ["google", "azure"]);
});

test("the save refuses an empty choice, an unknown name, and hiding the saver's own provider", () => {
  assert.equal(choiceRefusal([], ["google"]), "empty");
  assert.equal(choiceRefusal(["microsoft"], []), "unknown");
  assert.equal(choiceRefusal(["azure"], ["google"]), "ownProvider");
  assert.equal(choiceRefusal(["google"], ["azure"]), "ownProvider");
  assert.equal(choiceRefusal(["google"], ["google"]), null);
  assert.equal(choiceRefusal(["azure"], ["email"]), null);
  assert.equal(choiceRefusal(["azure"], []), null);
  // linked to both: keeping either one keeps a way back in
  assert.equal(choiceRefusal(["azure"], ["google", "azure"]), null);
});
