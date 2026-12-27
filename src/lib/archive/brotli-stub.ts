/**
 * Stands in for `brotli/decompress.js`, which fontkit loads only to read WOFF2
 * fonts and which carries a 450 KiB dictionary in every copy (next.config.ts).
 * Every font the app gives fontkit is TTF (public/fonts/pdf).
 */
export default function decompress(): never {
  throw new Error("WOFF2 fonts are not supported: give a TTF (src/lib/archive/brotli-stub.ts)");
}
