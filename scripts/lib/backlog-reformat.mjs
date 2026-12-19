// Pure rules for check-backlog-reformat.mjs (#bkfmt). A backlog data file rewritten wholesale is
// unreviewable and conflicts with every other stream: a 2-space re-indent of backlog-tasks.json made a
// 6,239-line diff twice in two days (2026-12-17/18). The file is pinned to a ONE-space indent.
export const MIN_LINES = 100;   // below this a big share is just a small file
export const SHARE = 0.5;       // refuse when more than this share of lines changed

/** Lines of a that are absent from b (multiset difference), cheap stand-in for a diff. */
function missing(a, b) {
  const m = new Map();
  for (const l of b) m.set(l, (m.get(l) || 0) + 1);
  let n = 0;
  for (const l of a) { const c = m.get(l) || 0; if (c > 0) m.set(l, c - 1); else n++; }
  return n;
}

export function changedShare(oldText, newText) {
  const o = oldText.split("\n"), n = newText.split("\n");
  const size = Math.max(o.length, n.length);
  const changed = Math.max(missing(o, n), missing(n, o));
  return { size, changed, share: size ? changed / size : 0 };
}

/** Findings (strings) for one file; empty = fine. oldText null = file is new. */
export function judge(file, oldText, newText) {
  const out = [];
  if (file.endsWith("backlog-tasks.json")) {
    let ok = false;
    try { ok = newText === JSON.stringify(JSON.parse(newText), null, 1) + "\n"; } catch { /* corrupt: check-backlog-tasks reports it */ ok = true; }
    if (!ok) out.push(`${file}: not the pinned one-space JSON layout (re-indented, or no final newline)`);
  }
  if (oldText != null) {
    const { size, changed, share } = changedShare(oldText, newText);
    if (size >= MIN_LINES && share > SHARE)
      out.push(`${file}: ${changed} of ${size} lines changed (${Math.round(share * 100)}%) - looks like a rewrite, not an edit`);
  }
  return out;
}
