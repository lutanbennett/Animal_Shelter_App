import "server-only";
import { cookies, headers } from "next/headers";
import { shelterLanguagesOfRequest } from "@/lib/shelter-settings";
import { defaultLocale, isLocale, localeCookieName, localePathHeader, localePlaceHeader, offeredLocale, type Locale } from "./locales";

/** The language the person asked for (address, else cookie), whether or not this shelter offers it. */
export async function getChosenLocale(): Promise<Locale> {
  // A path that NAMES a language (/th/…) wins; the proxy sets this header, and
  // strips any the client sent. A bare path carries none and falls through.
  const fromPath = (await headers()).get(localePathHeader);
  if (isLocale(fromPath)) return fromPath;
  const store = await cookies();
  const value = store.get(localeCookieName)?.value;
  return isLocale(value) ? value : defaultLocale;
}

/** The language to show: the chosen one if this place (app or website) offers it, else English (#lngav t3). */
export async function getLocale(): Promise<Locale> {
  const chosen = await getChosenLocale();
  // English is always offered, so most requests need no read of the shelter.
  if (chosen === defaultLocale) return chosen;
  const place = (await headers()).get(localePlaceHeader) === "website" ? "website" : "app";
  return offeredLocale(chosen, (await shelterLanguagesOfRequest())[place]);
}
