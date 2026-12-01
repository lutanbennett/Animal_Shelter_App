// The rule Lutan chose on 2026-12-01 (docs/decisions/2026-12-01-backlog-tag-guard.md):
//   if a pull request changes an OPEN backlog item's line, that item's `waiting:` tag must change
//   or have its `since:` re-stamped; and an item TICKED in the pull request must lose its tag.
// It compares two versions of docs/backlog.md by item id, never the prose, so it has no heuristics.
import { TAG_RE, parseTag, stripTag } from "./backlog-waiting.mjs";

const ITEM_RE = /^- \[([ xX])\] <!--#(\w+)-->/;

// id -> { open, line } for every item line carrying an id.
export function itemsById(text) {
  const out = new Map();
  for (const line of text.split("\n")) {
    const m = line.match(ITEM_RE);
    if (m && !out.has(m[2])) out.set(m[2], { open: m[1] === " ", line: line.replace(/\r$/, "") });
  }
  return out;
}

// Returns { faults: [{id, kind, msg}], counted: {changedOpen, ticked, added} }.
export function compareBacklog(baseText, headText) {
  const before = itemsById(baseText);
  const after = itemsById(headText);
  const faults = [];
  const counted = { changedOpen: 0, ticked: 0, added: 0 };
  for (const [id, now] of after) {
    const was = before.get(id);
    if (!was) {
      counted.added++; // a new item arrives with its own fresh tag; check-backlog-waiting judges that tag
      continue;
    }
    if (now.open && was.open) {
      if (now.line === was.line) continue;
      counted.changedOpen++;
      const tagWas = parseTag(was.line)?.raw ?? null;
      const tagNow = parseTag(now.line)?.raw ?? null;
      if (stripTag(now.line) !== stripTag(was.line) && tagNow && tagNow === tagWas) {
        faults.push({
          id,
          kind: "stale-tag",
          msg: `#${id}: the item's line changed but its tag did not (${tagNow}). Set the tag to what the item is waiting on NOW, or re-stamp since: if it is still right.`,
        });
      }
    } else if (!now.open && was.open) {
      counted.ticked++;
      if (TAG_RE.test(now.line)) {
        faults.push({
          id,
          kind: "ticked-with-tag",
          msg: `#${id}: ticked in this PR but still carries ${parseTag(now.line).raw}. A done item waits on nothing; remove the tag.`,
        });
      }
    }
  }
  return { faults, counted };
}
