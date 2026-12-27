# How PDFs and exports would move to their own Worker (#cfsiz t6)

**Written down, not built.** Build it only if the app passes 56 MiB. On 2026-12-27 it is **36.1 MiB** (36,961 KiB, the meter's figure from a real test deploy), so there is **19.9 MiB** of room before that line.

## What makes PDFs and exports today

**PDFs** (`@react-pdf/renderer`, fontkit, yoga, Thai fonts). These are the heavy part.

| Renderer | Reached from |
|---|---|
| `src/lib/manual/manual-pdf.tsx` | `src/app/manual/pdf/route.ts` |
| `src/lib/donations/receipt-pdf.tsx` (via `receipts-server.ts`) | `src/app/management/donations/receipts/[id]/pdf/route.ts`, and filing to Drive from `src/app/management/donations/actions.ts` |
| `src/lib/archive/resident-summary-pdf.tsx` (via `archive-deceased-resident.ts`) | `src/app/residents/[id]/deceased/actions.ts`, `src/app/assistant/actions.ts`, and `refreshDeceasedArchiveIfNeeded` from the resident edit, photo and adoption-update paths |

**Spreadsheet exports** (CSV text): `src/app/residents/export`, `bills/export`, `bills/vet-costs/export`, `bills/import/template`, `admin/assistant/export`, `admin/setup/import-template/[sheet]`, `management/expenses/export`, `management/tax-pack/export`, `management/donations/e-donation/export` (each a `route.ts`).

**Recommendation: move only the PDF rendering. Leave the CSV exports where they are.** They are a few lines of text building over loaders the pages also use, so moving them saves next to nothing and would duplicate the database and permission code.

## How it would sit

- A second Worker, `pdf-worker/`, with **no public address** (no routes, `workers_dev: false`). The main app reaches it through a Cloudflare service binding, so the browser still sees one address and every URL above is unchanged.
- **The main app keeps sign-in, card checks and data loading.** It builds the plain document object each renderer already takes (plus image bytes) and sends that; the PDF Worker returns the PDF. The PDF Worker has no database, no keys and no permission logic, so the card rules stay in one place.
- **Shared:** the three renderer files, their fonts and assets, the yoga loader and `next.config.ts`'s aliases for it, and the types of the three inputs. One repository, one source; `deploy.mjs` would deploy the PDF Worker first, then the app, and show both sizes.
- **The Pi** has no size limit and keeps rendering in-process. One function, `renderPdf(kind, input)`, calls the binding when there is one; the Cloudflare build must alias the local renderers out, or they stay in the bundle and nothing is saved.
- **Costs:** a second thing to deploy and keep in step with the app (an input shape changed in one and not the other fails only at run time), and the manual's images passing between the two.

## What it would save: about 5 to 7 MiB

Measured 2026-12-27 by building the app twice on one machine through the same commands (Wrangler dry run, the shrink step, a second dry run), once as it is and once with the three renderer files replaced by empty stubs. Nothing was uploaded.

| | As it is | Renderers stubbed | Difference |
|---|---|---|---|
| Total Upload | 36,960.86 KiB | 29,406.72 KiB | 7,554 KiB (7.4 MiB) |
| of which code (`index.js`) | 34,592 KiB | 29,407 KiB | 5,185 KiB (5.1 MiB) |
| of which `.wasm` and font modules | 2,369 KiB | 0 | 2,369 KiB |

The stubbed figure was the same on two builds. **The top of the range is not proven.** Only the yoga modules (about 140 KiB) in the second row are plainly the PDF code's. The rest are image-rendering modules belonging to Next's `@vercel/og`, which no file in `src/` imports; the stubbed build stops carrying it. Why the PDF code brings it in was not established. So: about 5 MiB of code for certain within the limits of a stub, and up to about 7.4 MiB if `@vercel/og` really does leave with it. A split build would settle it.

**For whoever looks at size next:** an unused `@vercel/og` of about 2 MiB is worth chasing by itself (#cfsiz t5), and is much cheaper than a second Worker.
