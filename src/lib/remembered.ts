/**
 * A small in-memory store of one value per key, kept for `ttlMs` in this server instance. For shared, public facts only
 * (never anything that depends on the signed-in person). `read` answers null for "no answer", which is not kept.
 */
export function rememberedFor<T>(ttlMs: number, now: () => number = Date.now) {
  const kept = new Map<string, { value: T; until: number }>();
  return {
    forget(key: string) {
      kept.delete(key);
    },
    async get(key: string, read: () => Promise<{ value: T } | null>): Promise<T | null> {
      const hit = kept.get(key);
      if (hit && hit.until > now()) return hit.value;
      const answer = await read();
      if (!answer) return null;
      kept.set(key, { value: answer.value, until: now() + ttlMs });
      return answer.value;
    },
  };
}
