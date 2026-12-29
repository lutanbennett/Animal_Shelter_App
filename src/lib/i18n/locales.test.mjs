import test from "node:test";
import assert from "node:assert/strict";
import { locales, localeFromAcceptLanguage, initialLocaleCookie, switcherLanguages, offeredLocale } from "./locales.ts";
import { languagePlace } from "../public-paths.ts";

test("Thai only when it is the first preference", () => {
  assert.equal(localeFromAcceptLanguage("th"), "th");
  assert.equal(localeFromAcceptLanguage("th-TH,th;q=0.9,en;q=0.8"), "th");
  assert.equal(localeFromAcceptLanguage("TH-th"), "th");
  assert.equal(localeFromAcceptLanguage("en-GB,en;q=0.9,th;q=0.8"), "en");
  assert.equal(localeFromAcceptLanguage("en"), "en");
  assert.equal(localeFromAcceptLanguage("tha"), "en");
  assert.equal(localeFromAcceptLanguage("fr"), "en");
  assert.equal(localeFromAcceptLanguage(""), "en");
  assert.equal(localeFromAcceptLanguage(null), "en");
});

test("a language the list does not hold falls to the default; listed ones match by name", () => {
  assert.equal(localeFromAcceptLanguage("vi-VN,vi;q=0.9"), "en");
  for (const l of locales.filter((x) => x !== "en")) {
    assert.equal(localeFromAcceptLanguage(l), l);
    assert.equal(localeFromAcceptLanguage(`${l}-XX,en;q=0.5`), l);
  }
});

test("a first visit from a Thai phone starts the cookie at th", () => {
  assert.equal(initialLocaleCookie(undefined, "th-TH,th;q=0.9"), "th");
  assert.equal(initialLocaleCookie("garbage", "th"), "th");
});

test("the toggle wins: any valid cookie, including en on a Thai phone, is left alone", () => {
  assert.equal(initialLocaleCookie("en", "th-TH,th;q=0.9"), null);
  assert.equal(initialLocaleCookie("th", "en"), null);
});

test("an English or unknown phone gets no cookie", () => {
  assert.equal(initialLocaleCookie(undefined, "en-US"), null);
  assert.equal(initialLocaleCookie(undefined, undefined), null);
});

test("hard constraint (#t48xh): a bare address from a Thai phone with no cookie still starts Thai", () => {
  // The proxy sets no path header for a bare address, so it falls through to this.
  assert.equal(initialLocaleCookie(undefined, "th-TH,th;q=0.9,en;q=0.8"), "th");
  // and a visitor who chose English with the toggle keeps it
  assert.equal(initialLocaleCookie("en", "th-TH,th;q=0.9,en;q=0.8"), null);
});

test("the switcher draws only the languages offered there (#lngav)", () => {
  assert.deepEqual(switcherLanguages(["en", "th"], "en"), ["en", "th"]);
  assert.deepEqual(switcherLanguages(["en"], "en"), []);
  assert.deepEqual(switcherLanguages(["en"], "lo"), ["en"]);
});

test("a language switched off shows English; one still on is kept", () => {
  assert.equal(offeredLocale("th", ["en"]), "en");
  assert.equal(offeredLocale("th", ["en", "th"]), "th");
  assert.equal(offeredLocale("en", ["en"]), "en");
});

test("public pages use the website list, login and the app use the app list", () => {
  for (const p of ["/", "/adopt", "/th/adopt", "/r/AB12", "/e/1", "/adopter-update"]) assert.equal(languagePlace(p), "website", p);
  for (const p of ["/login", "/my", "/residents", "/access-requested", "/thailand"]) assert.equal(languagePlace(p), "app", p);
});
