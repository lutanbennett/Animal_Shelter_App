# Fonts for PDFs, kennel tags and memes

Ordinary files, not code, so they are outside the Worker's size limit (#cfsiz t5). Server code reads
them with `src/lib/content/pdf-fonts.ts`; browser code fetches them by address. Embedded in the PDF
because @react-pdf's built-in Helvetica has no Thai glyphs, and kept here (not on a CDN) so an archive
or receipt never depends on a third-party host.

| File | Source | Licence |
|---|---|---|
| NotoSansThai-Regular.ttf, -Bold.ttf | Google Fonts, Noto Sans Thai v29 (Latin, digits, Thai) | SIL Open Font License 1.1 |
| BebasNeue-Regular.ttf | github.com/google/fonts, ofl/bebasneue. Latin only, fixed receipt labels | SIL Open Font License 1.1 |
| Yellowtail-Regular.ttf | github.com/google/fonts, apache/yellowtail. Latin only, the receipt's "Thank you" (Lutan agreed it, 2026-10-09, as the free stand-in for Brannboll Fet) | Apache License 2.0 |
