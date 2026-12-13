// Bill kinds nest to any depth (0535). The one place that walks the tree. Pure and client-safe. The database refuses a loop,
// but every walk here still stops on a kind it has seen, so bad data cannot hang a page.

export type TreeKind = { id: string; parentId: string | null };

/** The groups a kind sits in, nearest first. */
export function ancestorIds<K extends TreeKind>(all: readonly K[], id: string): string[] {
  const parent = new Map(all.map((k) => [k.id, k.parentId]));
  const out: string[] = [];
  const seen = new Set([id]);
  for (let at = parent.get(id); at && !seen.has(at) && parent.has(at); at = parent.get(at)) {
    seen.add(at);
    out.push(at);
  }
  return out;
}

/** Everything under a kind, at any depth. */
export function descendantIds<K extends TreeKind>(all: readonly K[], id: string): Set<string> {
  const out = new Set<string>();
  for (const k of all) if (k.id !== id && ancestorIds(all, k.id).includes(id)) out.add(k.id);
  return out;
}

/** Parent first, then everything under it, siblings in the order given. A kind whose parent is not in the list reads as top level. */
export function treeOrder<K extends TreeKind>(all: readonly K[]): (K & { depth: number })[] {
  const ids = new Set(all.map((k) => k.id));
  const out: (K & { depth: number })[] = [];
  const seen = new Set<string>();
  const walk = (k: K, depth: number) => {
    if (seen.has(k.id)) return;
    seen.add(k.id);
    out.push({ ...k, depth });
    for (const c of all) if (c.parentId === k.id) walk(c, depth + 1);
  };
  for (const k of all) if (!k.parentId || !ids.has(k.parentId)) walk(k, 0);
  for (const k of all) walk(k, 0);
  return out;
}

/** The labels from the top group down to the kind itself. Empty for a kind that is not in the list. */
export function labelPath<K extends TreeKind & { label: string }>(all: readonly K[], id: string): string[] {
  const byId = new Map(all.map((k) => [k.id, k]));
  if (!byId.has(id)) return [];
  return [id, ...ancestorIds(all, id)].reverse().map((x) => byId.get(x)!.label);
}
