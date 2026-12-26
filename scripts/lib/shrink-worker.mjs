// Re-prints Wrangler's bundled Worker with Thai/Lao letters as themselves (utf8) and no spare
// whitespace. Wrangler offers no `charset` option, and esbuild's default writes every non-ASCII
// letter as a six-byte \uXXXX escape. A re-print changes how the text is written, never what the
// code does: no identifier is renamed and no syntax is rewritten (#cfsiz t1,
// docs/decisions/2026-12-26-worker-bundle-utf8-and-whitespace.md).
import { readFileSync, writeFileSync } from "node:fs";
import { transform } from "esbuild";

export async function shrinkWorker(file) {
  const src = readFileSync(file, "utf8");
  const out = await transform(src, {
    charset: "utf8",
    minifyWhitespace: true,
    format: "esm",
    target: "es2024",
    // the same two newer-syntax flags Wrangler's own build passes, so nothing is lowered
    supported: { "import-source": true, using: true },
    legalComments: "none",
  });
  writeFileSync(file, out.code);
  return { before: Buffer.byteLength(src), after: Buffer.byteLength(out.code) };
}
