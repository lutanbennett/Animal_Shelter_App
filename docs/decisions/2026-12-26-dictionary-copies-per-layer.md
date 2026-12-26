# One copy of each dictionary in the Worker (#cfsiz t2): measured, NOT built

**Finding, not a change.** The brief said to stop at a written finding if one copy could not be had cleanly. It cannot, by an import change.

**Proof of the three copies (built with `npm run opennext:build`, 2026-12-26, this branch at main's tip).** The English string `Stocktake not saved` appears in `handler.mjs` as three separate module bodies (three matching lines), and in three chunk files under `.open-next/server-functions/default/.next/server/chunks/`:

| Layer | Chunk | Size |
|---|---|---|
| route handlers and server actions (no layer folder) | `src_lib_i18n_dictionaries_en_ts_*.js` | 1,806 KB |
| server components (`ssr/`, bundled together with other `src/lib` code) | `ssr/src_lib_0tuloldrhbb8k._.js` | 2,574 KB (holds the second copy) |
| client components rendered on the server (the `import()` in `I18nProvider`) | `ssr/src_lib_i18n_dictionaries_en_ts_*.js` | 594 KB |

Thai is the same: its own chunk under `ssr/` (1,211 KB) and the other layers' copies. The browser assets hold one more copy of each, but that is not in the Worker.

**Why.** Turbopack gives each Next layer (route handlers, server components, client components during server render) its own module graph, so a file imported from all three is emitted three times. That is how Next works, not a mistake in our imports. `get-dictionary.ts` (server, static import), `get-t.ts` and `I18nProvider.tsx` (dynamic import) are three importers in three layers.

**Options, none taken.**
1. Share one instance through `globalThis` (one layer registers, the others read). Rejected: the layers do not run in a guaranteed order (server components render before the client layer's `import()` runs), so a cold request would read an empty registry. Wrong wording on a page is worse than 4 MB.
2. Move the dictionaries out of the bundle (R2 or a KV text file) and fetch them. They hold functions (plurals, interpolation), so they would need a safe format first; a redesign, not a fix.
3. Make every layer import the same single entry, e.g. route handlers use the server-components path. Next does not allow crossing layers that way.

**Cost left on the table:** roughly 4 MB of the 36.9 MB upload, as the item estimated.

**Not changed:** no code, no deploy, no test-environment check (nothing to deploy). `#cfsiz t2` stays open: if a way is found later, the measurement above is the baseline.
