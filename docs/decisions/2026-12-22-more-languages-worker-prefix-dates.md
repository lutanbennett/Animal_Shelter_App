# #mulng t7: worker prompts, language prefix and date tags read the language list

Done: (a) `worker/translate-engines.mjs` names the target language from a table with a fall-back to its code, and the
"output is in the right script" check is keyed on a `SCRIPT_OF` table (Thai only today; a Latin-script language is
not script-checked, the other checks still run). (b) `pathLocale()` / `localePathRest()` in `src/lib/public-paths.ts`
find a prefix for any non-default language in `locales`; the proxy sets `x-locale-path` to that language, the
`next.config.ts` rewrite is built from the list, the Worker cache key and `localizedHref` follow, and the seven
`locale === "th" ? "th-TH" : "en-GB"` date/number sites use `intlTag()` from `src/lib/format.ts`. `thPathRest` stays
as a Thai-only wrapper.

Found, not done: label drafting stays Thai because `propose_label_th` and `label_translations()` are Thai-named SQL
(a migration; this batch's slot is not this stream's). The editor panels (~36 forms with a fixed Thai field) and the
language and dictionary themselves are tasks t8-t10 on #mulng. `#hrotx` was already CLOSED on 2026-12-05.
