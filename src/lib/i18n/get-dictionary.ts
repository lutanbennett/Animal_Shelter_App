import en from "./dictionaries/en";
import th from "./dictionaries/th";
import lo from "./dictionaries/lo";
import type { Locale } from "./locales";

const dictionaries = { en, th, lo };

export function getDictionary(locale: Locale) {
  return dictionaries[locale];
}
