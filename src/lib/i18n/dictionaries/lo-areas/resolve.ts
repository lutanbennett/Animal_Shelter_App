// A flat path such as "review.parts.photos.residents" is ambiguous when en.ts has a key that itself contains a dot
// ("photos.residents" inside "parts"). Walk en.ts and take the longest run of parts that is a real key at each level.
// Returns the real key path, or null if the path does not name a string in en.
export function resolvePath(en: unknown, flat: string): string[] | null {
  const parts = flat.split(".");
  function walk(node: unknown, i: number): string[] | null {
    if (i === parts.length) return typeof node === "string" || typeof node === "function" ? [] : null;
    if (!node || typeof node !== "object") return null;
    for (let j = parts.length; j > i; j--) {
      const key = parts.slice(i, j).join(".");
      if (Object.prototype.hasOwnProperty.call(node, key)) {
        const rest = walk((node as Record<string, unknown>)[key], j);
        if (rest) return [key, ...rest];
      }
    }
    return null;
  }
  return walk(en, 0);
}
