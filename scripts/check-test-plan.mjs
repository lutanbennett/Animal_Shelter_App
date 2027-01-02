// exit-ok: every child process is a *Sync call and nothing opens a socket, so no handle is open at process.exit (its one await is a dynamic import of node:fs)
// Enforces CLAUDE.md's "no merge without a signed-off test checklist".
//
// A PR must add or update a completed docs/test-plans/<feature>.md. There are no
// exemptions: a small change is not excused from the checklist, it just fills it
// out quickly, because most lines are honestly `n/a`. The point of the rule is
// that someone looked at every line and said why it did not apply — so an
// untouched `- [ ]` fails, and so does an `n/a` with no reason after it.
//
//   node scripts/check-test-plan.mjs                 # against origin/main
//   node scripts/check-test-plan.mjs --base <ref>
//
// CI runs this on pull requests (.github/workflows/ci.yml, job `test-plan`).

import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { roleTaggedNoteTexts, untaggedAdminNotes } from "./lib/release-note-tags.mjs";
import { readPendingNotes, pendingNotesAt, noteText, notesAsTsBlock, NOTES_DIR } from "./lib/release-notes-dir.mjs";

const args = process.argv.slice(2);
const baseArg = args.indexOf("--base");
const base =
  baseArg !== -1
    ? args[baseArg + 1]
    : process.env.GITHUB_BASE_REF
      ? `origin/${process.env.GITHUB_BASE_REF}`
      : "origin/main";

const git = (a) => execFileSync("git", a, { encoding: "utf8" }).trim();
// For probes that may miss (a folder absent at a revision): no stderr on the reader's screen.
const gitQuiet = (a) => execFileSync("git", a, { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim();

// Three buckets, because they mean different things to whoever reads the red.
// `problems` is work that is wrong or missing. `awaiting` is a correct plan
// waiting on a person. `unfinished` is a plan still being written. `deferred` is
// a pre-production gate that cannot be true yet and has an owner. Printing them
// as one flat list made a missing signature look identical to a skipped check,
// and a red nobody can read is a red people learn to ignore.
//
// `unfinished` exists because a plan is committed with the first commit and
// filled in as the work proceeds, so CI sees it half-written on every push in
// between. That is the ordinary working state, not a defect, and failing on it
// taught people that a red here means nothing — the same reasoning that stopped
// an unsigned plan failing on 2026-09-24. Red is reserved for a plan that is
// wrong: a line nobody addressed at all, an `n/a` with no reason, a `deferred:`
// outside the deploy gate, a release-notes tick with no note, `Result: fail`.
const problems = [];
const awaiting = [];
const unfinished = [];
const deferred = [];
const note = (file, line, msg) =>
  problems.push(file ? `${file}${line ? `:${line}` : ""} — ${msg}` : msg);
const awaits = (file, msg) => awaiting.push(`${file} — ${msg}`);
const unwritten = (file, line, msg) =>
  unfinished.push(file ? `${file}${line ? `:${line}` : ""} — ${msg}` : msg);

// A field still holding its template placeholder, e.g. `<name>`. Judged by shape
// rather than by the known names, so a plan copied from a newer template with a
// placeholder this script has never heard of still reads as unwritten.
const isPlaceholder = (s) => /^<[^>]*>$/.test(String(s).trim());

const isPlan = (f) => /^docs\/test-plans\/.+\.md$/.test(f);

// Paths where a change is probably something a shelter user would notice: the
// pages, their components, the manual and translated copy, and the Worker
// (release mail, scheduled jobs). Deliberately broad — a refactor here gets an
// `n/a: <reason>` on the release-notes line, which costs a sentence, whereas a
// user-visible change that slips past leaves the release register quietly
// untrue. Noisy in the right direction.
const USER_VISIBLE = [/^src\/app\//, /^src\/components\//, /^src\/lib\/manual\//, /^src\/lib\/i18n\//, /^worker\//];
const RELEASES = "src/lib/releases.ts";

// Paths in porcelain output, parsed by matching the status field rather than
// cutting at a fixed offset. `git()` trims the whole output, which eats the
// leading space of porcelain's ` M path` — but only on the *first* line, so a
// plan that was modified but not staged silently vanished while a second entry
// parsed fine, making it look intermittent. The failure was the worst available
// shape: it told someone who had filled in a plan that they had not, under
// instructions to copy the template over it.
const porcelainPaths = (out) =>
  out
    .split("\n")
    .map((l) => {
      const m = l.match(/^\s*\S{1,2}\s+(.*)$/);
      if (!m) return "";
      // A rename reads "old -> new"; the new path is the one on disk.
      const path = m[1].includes(" -> ") ? m[1].split(" -> ").pop() : m[1];
      return path.trim().replace(/^"|"$/g, "");
    })
    .filter(Boolean);

// A fenced block under a TICKED checklist line is the evidence that tick claims
// to have pasted. It is empty, or still holds the template's stand-in text, when
// nobody pasted anything: 411's plan shipped GATES_OUTPUT_PLACEHOLDER there and
// passed. Narrow on purpose: only fences owned by a ticked box are read (a fence
// under n/a:, pending: or an unticked line claims no evidence), only the stand-in
// words below count, and nothing else in a fence is judged, so a faithful paste
// that quotes this checker's own <name> messages still passes.
// Also the template's own shapes: any NAME_HERE stand-in (GATES_HERE got through on 0357's plan, #up3vf) and the
// gates line's own <N>, which a real run never prints.
const FENCE_PLACEHOLDER = /PLACEHOLDER|\bTODO\b|<paste|\b(?:xxx|XXX)\b|\b[A-Z][A-Z0-9]*_HERE\b|<N>/; // case-sensitive: pasted guard output says "placeholder" in prose
const fenceProblems = (lines) => {
  const out = [];
  let owner = null; // the box the next fence belongs to
  let open = null; // { start, owner, content }
  lines.forEach((l, i) => {
    if (/^\s*```/.test(l)) {
      if (open) {
        const o = open.owner;
        if (o?.ticked) {
          const text = open.content.join("\n");
          const label = `ticked line ${o.line} ("${o.body.slice(0, 50)}")`;
          if (!text.trim()) out.push([open.start, `empty fenced block under ${label} — paste the output the line asks for`]);
          else if (FENCE_PLACEHOLDER.test(text)) out.push([open.start, `fenced block under ${label} still holds placeholder text — paste the real output`]);
        }
        open = null;
      } else {
        open = { start: i + 1, owner, content: [] };
      }
      return;
    }
    if (open) {
      open.content.push(l);
      return;
    }
    const box = l.match(/^\s*-\s\[( |x|X)\]\s*(.*)$/);
    if (box) owner = { line: i + 1, ticked: box[1] !== " ", body: box[2] };
    else if (/^#{1,6}\s/.test(l)) owner = null;
  });
  return out;
};

if (args.includes("--fences-all")) {
  // Reads every plan in docs/test-plans/ for the fence rule alone, to show it
  // fires on nothing legitimate. Prints each finding and how many plans it read.
  const { readdirSync } = await import("node:fs");
  const files = readdirSync("docs/test-plans").filter((f) => f.endsWith(".md"));
  let hits = 0;
  for (const f of files) {
    for (const [line, msg] of fenceProblems(readFileSync("docs/test-plans/" + f, "utf8").split(/\r?\n/))) {
      console.log("docs/test-plans/" + f + ":" + line + " — " + msg);
      hits += 1;
    }
  }
  console.log("read " + files.length + " plans, " + hits + " fence problem(s)");
  process.exit(0);
}

let changed = [];
let touched = [];
let mergeBase = "";
try {
  mergeBase = git(["merge-base", base, "HEAD"]);
  // Committed on this branch...
  const committed = git(["diff", "--name-only", "--diff-filter=AM", `${base}...HEAD`])
    .split("\n")
    .filter(isPlan);
  // ...plus anything still in the working tree, so running this locally before
  // committing does not report a false failure. In CI the tree is clean, so this
  // adds nothing.
  const working = porcelainPaths(git(["status", "--porcelain"]));
  changed = [...new Set([...committed, ...working.filter(isPlan)])];
  // Every path the PR touches, deletions included, for the release-notes check.
  touched = [
    ...new Set([...git(["diff", "--name-only", `${base}...HEAD`]).split("\n").filter(Boolean), ...working]),
  ];
} catch {
  console.error(
    `check-test-plan: cannot diff against ${base}. Fetch it first ` +
      `(git fetch origin main) or pass --base <ref>.`,
  );
  process.exit(2);
}

// Say which mode this is. The base defaults to origin/main either way, so --base origin/main
// changes nothing about which lines are judged (#yiozr could not be reproduced on #1488). What
// differs between a local run and CI is the input: locally an UNCOMMITTED edit to a plan is read
// from disk, CI reads only what was committed, and a stale origin/main moves the diff.
{
  let dirty = [];
  try {
    dirty = porcelainPaths(git(["status", "--porcelain"])).filter(isPlan);
  } catch {
    // reported by the diff below
  }
  console.error(
    "check-test-plan: base " + base + (mergeBase ? " (merge-base " + mergeBase.slice(0, 8) + ")" : "") +
      "; judges plan text as it is on disk" +
      (dirty.length ? " — UNCOMMITTED plan edits included (CI will not see them): " + dirty.join(", ") : "") +
      ". Does not check: that origin/main is current (git fetch first), or anything in the PR but plan files and releases.ts.",
  );
}

if (changed.length === 0) {
  console.error(
    [
      "check-test-plan: no completed test plan in this PR.",
      "",
      "  cp docs/test-plan-template.md docs/test-plans/<feature>.md",
      "",
      "Fill it in, tick what you ran, and mark the rest `n/a: <reason>`.",
      "There is no exemption for small changes — a docs-only or schema-only",
      "change is mostly `n/a`, and writing those reasons is the check.",
    ].join("\n"),
  );
  process.exit(1);
}

const RESULTS = ["pass", "pass with accepted defects", "fail"];

// The lines in `unreleased`, read as text rather than imported, because the base
// side only exists as a blob. Strings are pulled out of the array literal; a
// file without the declaration (none at the base, or renamed) reads as empty.
// A tagged line is `{ text: "…", cards: ["record_weight"] }` (or the older
// `roles: ["doctor"]`): its tag is dropped first, so tagging a line doesn't
// read as adding lines called "record_weight".
const unreleasedLines = (src) => {
  const block = src.match(/export const unreleased\b[^=]*=\s*\[([\s\S]*?)\];/);
  if (!block) return [];
  return [...block[1].replace(/\b(?:roles|cards)\s*:\s*\[[^\]]*\]/g, "").matchAll(/"((?:[^"\\]|\\.)*)"|'((?:[^'\\]|\\.)*)'|`((?:[^`\\]|\\.)*)`/g)].map(
    (m) => m[1] ?? m[2] ?? m[3],
  );
};
let baseReleases = "";
try {
  baseReleases = git(["show", `${mergeBase}:${RELEASES}`]);
} catch {
  // Not on the base: nothing was unreleased there.
}
let headReleases = "";
try {
  headReleases = readFileSync(RELEASES, "utf8");
} catch {
  // Deleted on this branch; every line is gone, none added.
}
// Since 2027-01-02 a note is normally its own file in src/lib/release-notes/ (stream-flow); the old
// `unreleased` array still counts. Both are read, base and head, and a note in either is "added".
let headPending = [];
try {
  headPending = readPendingNotes().flatMap((f) => f.notes);
} catch (e) {
  console.error(`check-test-plan: ${e.message}`);
  process.exit(1);
}
const before = new Set([...unreleasedLines(baseReleases), ...pendingNotesAt(gitQuiet, mergeBase).flatMap((f) => f.notes.map(noteText))]);
const added = [...unreleasedLines(headReleases), ...headPending.map(noteText)].filter((l) => !before.has(l));
// Advisory only: a new note that names an admin-only place but carries no tag (`cards`, or the
// older `roles`) shows to every live role. A wrong tag hides a note from the people it is for,
// which is the worse error, so this warns and never fails
// (docs/decisions/2026-10-22-release-note-audience-question.md).
const unreleasedBlock =
  (headReleases.match(/export const unreleased\b[^=]*=\s*\[([\s\S]*?)\];/)?.[1] ?? "") + "\n" + notesAsTsBlock(headPending);
// An `admin: true` note is tagged too: Admin holds no card, so no card tag can say it
// (scripts/lib/release-note-tags.mjs).
const rolesTaggedTexts = roleTaggedNoteTexts(unreleasedBlock);
const newRoleTagged = added.filter((l) => rolesTaggedTexts.has(l));
const untagged = untaggedAdminNotes(added, unreleasedBlock);
const visible = touched.filter((f) => USER_VISIBLE.some((p) => p.test(f)));

// A sign-off PR records a check made after the feature merged — the deployed
// smoke test in §8 can only happen then — and touches nothing but the plan. Its
// own diff cannot gain an `unreleased` line, because the feature PR already
// added it, so a ticked release-notes line would fail against it and the only
// way out was to reword the feature's permanent record to suit the later PR
// (#80). For such a PR the tick is held to the diff of the merge that
// introduced the plan instead: the claim is still checked, just against the PR
// it was made about. The exemption needs *every* touched path to be a plan, so
// a PR that also changes code is judged on its own diff as before.
const signoffOnly = touched.length > 0 && touched.every(isPlan);
const shortRef = (sha) => git(["log", "-1", "--format=%h (%s)", sha]);
const releaseOrigin = (file) => {
  try {
    git(["cat-file", "-e", `${mergeBase}:${file}`]);
  } catch {
    return null; // New in this PR: it is the feature PR, judged on its own diff.
  }
  // CI checks out with fetch-depth: 0. Without the history the origin cannot be
  // found, and guessing either way would be a false red or a silent pass.
  if (git(["rev-parse", "--is-shallow-repository"]) === "true") {
    return { error: "history is shallow, so the PR that introduced this plan cannot be found — fetch it (`git fetch --unshallow`)" };
  }
  const adds = git(["log", "--diff-filter=A", "--format=%H", mergeBase, "--", file]).split("\n").filter(Boolean);
  if (!adds.length) return { error: "cannot find the commit that added this plan" };
  const added = adds[adds.length - 1];
  // The merge that brought it onto the base: the oldest first-parent commit
  // that has it as an ancestor. First-parent history is newest first, and the
  // commits containing it are a prefix of that list.
  const contains = new Set([added, ...git(["rev-list", "--ancestry-path", `${added}..${mergeBase}`]).split("\n")]);
  let merge = "";
  for (const c of git(["rev-list", "--first-parent", mergeBase]).split("\n")) {
    if (!contains.has(c)) break;
    merge = c;
  }
  if (!merge) return { error: "cannot find the merge that introduced this plan" };
  const at = (rev) => {
    const files = pendingNotesAt(gitQuiet, rev).flatMap((f) => f.notes.map(noteText));
    try {
      return [...unreleasedLines(git(["show", `${rev}:${RELEASES}`])), ...files];
    } catch {
      return files;
    }
  };
  const prior = new Set(at(`${merge}^1`));
  return { merge: shortRef(merge), gained: at(merge).filter((l) => !prior.has(l)) };
};
const releaseFrom = [];

// The §7 checklist line that answers "would a shelter user notice this?", found
// by its bold label so the rest of the wording can change freely. Matching on
// what it mentions instead (`unreleased` and releases.ts) caught any other line
// that talked about the register — the first plan written against this check
// failed on its own evidence notes.
const isReleaseLine = (body) => /^\*\*Release notes\.?\*\*/i.test(body.trim());
let releaseAnswered = false;
const releaseNa = [];

// A release smoke record is a different document doing a different job, and it
// belongs in docs/releases/. Filed under docs/test-plans/ it would satisfy a
// feature PR's gate with no feature verified — a green check certifying nothing.
// Rejecting it explicitly means nobody has to know the path matters.
const RELEASE_MARKERS = [/^#\s+Release smoke test/m, /^\|\s*Deployed SHA\s*\|/m, /^Result:\s*(<\s*)?pass\s*\|\s*rolled back/m];

// Advisory only (#tpcpy, 2026-12-02): a plan naming a migration file that is not in
// supabase/migrations/ was written for a file that was renumbered or never existed, which is
// what six copied plans in 0.52.1 all did. Warns, never fails; an unfinished plan is untouched.
const missingMigrations = [];

for (const file of changed) {
  const text = readFileSync(file, "utf8");
  const lines = text.split(/\r?\n/);
  // A name is exempt when its own line says the file is deliberately not in the repo (a fictional
  // fixture a test describes, or a harness whose output is pasted instead), so the warning can go
  // quiet once the plan is right (#tpsql; docs/decisions/2026-12-19-test-plan-finished-and-sql-names.md).
  const sqlNames = new Set();
  for (const l of lines) {
    if (/not committed|never committed|fictional|illustrative|made-up/i.test(l)) continue;
    for (const m of l.match(/\b\d{4}_[a-z0-9_]+\.sql\b/g) ?? []) sqlNames.add(m);
  }
  for (const m of sqlNames) {
    if (!existsSync("supabase/migrations/" + m) && !existsSync("supabase/harness/" + m)) missingMigrations.push(`${file} names ${m}, which is in neither supabase/migrations/ nor supabase/harness/`);
  }

  if (RELEASE_MARKERS.some((m) => m.test(text))) {
    note(
      file,
      0,
      "this looks like a release smoke record, not a feature test plan — move it to " +
        "`docs/releases/<yyyy-mm-dd>.md`. A release record here would satisfy a " +
        "feature PR's gate with no feature verified",
    );
    continue;
  }

  // Fenced code blocks hold pasted evidence (judged only by fenceProblems, above), and evidence routinely quotes this
  // checker's own messages — which mention `<name>` and `<yyyy-mm-dd>`. Scanning
  // inside them flags the template's placeholders in text that is a faithful
  // record of a run, so the rule requiring unedited evidence would fight the rule
  // requiring filled placeholders. Checkbox lines inside a fence are examples
  // too, and would be miscounted.
  const inFence = [];
  {
    let open = false;
    for (const l of lines) {
      if (/^\s*```/.test(l)) {
        inFence.push(true); // the fence marker itself is never content
        open = !open;
        continue;
      }
      inFence.push(open);
    }
  }

  for (const [line, msg] of fenceProblems(lines)) note(file, line, msg);

  // A plan already on the base is a merged plan, now being edited by a sign-off PR. Its header
  // must not still hold a blank where the tested commit belongs: for a plan mid-flight that is
  // "still being written" (2026-11-05), for a merged one nothing will ever fill it in. Only
  // plans this PR touches are judged, so an old merged plan nobody edits cannot turn main red,
  // and none is rewritten to satisfy this. Blind spot: a merged plan nobody edits is never read.
  let onBase = false;
  try {
    execFileSync("git", ["cat-file", "-e", `${mergeBase}:${file}`], { stdio: "pipe" });
    onBase = true;
  } catch {
    // New in this PR.
  }
  if (onBase) {
    lines.forEach((l, i) => {
      const m = l.match(/^\|\s*Tested at SHA\s*\|\s*(.*?)\s*\|\s*$/);
      if (!m || inFence[i]) return;
      if (m[1] === "" || isPlaceholder(m[1]) || /\b[A-Z][A-Z0-9]*_HERE\b/.test(m[1]))
        note(file, i + 1, "merged plan still has no real `Tested at SHA` in its header — write the commit, or `n/a: <reason>`");
    });
  }

  // Template placeholders must be replaced. The template's own guidance prose
  // names them too (`docs/test-plans/<feature>.md`), so that prose sits between
  // <!-- guidance:start --> and <!-- guidance:end --> and is not read as a field.
  // Only this scan skips it: every checkbox, signature and Result line is judged
  // exactly as before, so no unfilled FIELD is tolerated
  // (docs/decisions/2026-11-05-planner-tooling-follow-ups.md).
  let inGuidance = false;
  lines.forEach((l, i) => {
    if (/^\s*<!--\s*guidance:start\s*-->\s*$/.test(l)) inGuidance = true;
    else if (/^\s*<!--\s*guidance:end\s*-->\s*$/.test(l)) inGuidance = false;
    if (inFence[i] || inGuidance) return;
    const ph = l.match(/<(feature|name|yyyy-mm-dd|pass \| [^>]+)>/);
    if (ph)
      unwritten(
        file,
        i + 1,
        // Wording unchanged on purpose: scripts/test-plan-template.test.mjs
        // matches this message to prove placeholders are reported on fields and
        // never on the template's guidance prose. Only its severity moved.
        `unfilled template placeholder \`<${ph[1]}>\` — if this line is a field, fill it; if it is the template's own guidance prose (not a field), delete the line`,
      );
  });

  // Every checklist line is ticked, marked `n/a: <reason>`, or — in the
  // pre-production gate only — `deferred: <owner>`.
  //
  // The deploy gates cannot be true at PR time: there is no deployed build to
  // check, no production apply to have run. Writing them `n/a` is a lie in a box
  // labelled "did not apply", and once that habit forms people write `n/a` for
  // things they simply did not do. `deferred:` says the truthful thing — not yet,
  // and here is who picks it up — and it passes, because a PR cannot be held open
  // waiting for a deploy it precedes.
  //
  // It is confined to section 8 deliberately. Anywhere else it would be a
  // general-purpose escape hatch, which is the one thing this check exists to
  // prevent.
  let boxes = 0;
  let section = "";
  lines.forEach((l, i) => {
    if (inFence[i]) return;
    const heading = l.match(/^##\s+(.*)$/);
    if (heading) section = heading[1].trim();
    const box = l.match(/^\s*-\s\[( |x|X)\]\s*(.*)$/);
    if (!box) return;
    boxes += 1;
    const body = box[2];

    // Release notes: a tick claims `unreleased` gained a line, so it is held to
    // the diff. An `n/a` is the escape hatch for a change nobody would notice,
    // and its reason is echoed in the output so a reviewer reads it.
    if (isReleaseLine(body)) {
      releaseAnswered = true;
      const origin = box[1] !== " " && added.length === 0 && signoffOnly ? releaseOrigin(file) : null;
      if (origin?.error) {
        note(file, i + 1, `release-notes line is ticked in a sign-off PR, but ${origin.error}`);
        return;
      }
      if (origin && origin.gained.length === 0) {
        note(
          file,
          i + 1,
          `release-notes line is ticked, but neither this sign-off PR nor ${origin.merge}, which introduced ` +
            `this plan, added a line to \`unreleased\` in ${RELEASES} or a file in ${NOTES_DIR}/`,
        );
        return;
      }
      if (origin) {
        releaseFrom.push(`${file}:${i + 1} — ${origin.merge}`);
      } else if (box[1] !== " " && added.length === 0) {
        note(
          file,
          i + 1,
          `release-notes line is ticked, but \`unreleased\` in ${RELEASES} or a file in ${NOTES_DIR}/ gained no line in this PR — ` +
            "add one written for a shelter user, or untick it and say `n/a: <why nobody would notice>`",
        );
        return;
      }
      const na = box[1] === " " && body.match(/n\/a\s*[:\-—]\s*(.+)$/i);
      if (na && na[1].trim().length >= 3) releaseNa.push(`${file}:${i + 1} — ${na[1].trim()}`);
    }

    if (box[1] !== " ") return;

    const na = body.match(/n\/a\s*[:\-—]\s*(.+)$/i);
    if (na) {
      if (na[1].trim().length < 3) note(file, i + 1, "`n/a` with no reason given");
      return;
    }

    // Match on the word, not on a well-formed `deferred: <owner>`, so a bare
    // `deferred:` reports its missing owner rather than falling through and
    // complaining that it is not an `n/a`.
    if (/\bdeferred\b/i.test(body)) {
      const def = body.match(/deferred\s*[:\-—]\s*(.+)$/i);
      if (!/pre-production/i.test(section)) {
        note(
          file,
          i + 1,
          `\`deferred:\` is only for the pre-production gate, not "${section}" — ` +
            "everywhere else a check is run, `n/a: <reason>`, or not done",
        );
      } else if (!def || def[1].trim().length < 3) {
        note(file, i + 1, "`deferred` with no owner — say who picks it up");
      } else {
        deferred.push(`${file}:${i + 1} — ${def[1].trim()}`);
      }
      return;
    }

    // `pending: <what is outstanding>` on a checklist line, exactly as the two
    // signature lines below have always accepted it. The check cannot be ticked
    // and is not `n/a` — it genuinely waits on somebody, usually Lutan or a
    // deploy. Before this, the honest word went red while writing `n/a:` for the
    // same thing went green, so the check punished the truthful plan and taught
    // streams to mislabel a real wait as "did not apply".
    //
    // Matched on the word rather than on a well-formed `pending: <reason>`, as
    // `deferred` is, so a bare `pending:` reports its missing detail instead of
    // falling through to the catch-all below.
    if (/\bpending\b/i.test(body)) {
      const p = body.match(/pending\s*[:\-—]\s*(.+)$/i);
      if (!p || p[1].trim().length < 3) {
        note(file, i + 1, "`pending` with no detail — say what is outstanding and who it waits on");
      } else {
        awaits(file, `${section || "checklist"}, line ${i + 1}: ${p[1].trim()}`);
      }
      return;
    }

    note(file, i + 1, `unticked and not marked \`n/a: <reason>\`: "${body.slice(0, 60)}"`);
  });
  if (boxes === 0) note(file, 0, "no checklist items found — is this a copy of the template?");

  // Sign-off.
  const result = text.match(/^Result:\s*(.+?)\s*$/m);
  if (!result) {
    unwritten(file, 0, "no `Result:` line yet");
  } else if (isPlaceholder(result[1])) {
    unwritten(file, 0, "`Result:` still holds the template's placeholder");
  } else {
    const value = result[1].replace(/\*\*/g, "").trim().toLowerCase();
    if (!RESULTS.includes(value)) {
      note(file, 0, `Result must be one of ${RESULTS.map((r) => `"${r}"`).join(", ")} — got "${result[1]}"`);
    } else if (value === "fail") {
      note(file, 0, "Result is `fail` — a failing test plan does not merge");
    }
  }

  // Two signatures, certifying different things. The automated line may be
  // signed by whoever ran the scripts; the manual line is signed by the person
  // who actually looked, or marked `n/a: <reason>` when there was nothing to
  // look at. Neither is allowed to stand in for the other, because a signature
  // that does not correspond to someone having looked turns an unknown into a
  // false assurance.
  //
  // A signed line is anchored on `Date:`, so an empty name cannot be satisfied by
  // the date text that follows it. But `n/a:` and `pending:` carry no date, and
  // requiring a meaningless `Date: —` after them made the error message point at
  // the missing `Date:` rather than at anything real. So: try the dated form
  // first, and fall back to a bare line only when the value is an `n/a` or a
  // `pending` — a bare *name* still has to carry its date.
  for (const label of ["Automated checks by", "Manual verification by"]) {
    const dated = text.match(new RegExp(`^${label}:[ \\t]*(.*?)[ \\t]{2,}Date:[ \\t]*(.*)$`, "m"));
    const bare = text.match(new RegExp(`^${label}:[ \\t]*(.+)$`, "m"));
    const undatedOk = !dated && bare && /^(n\/a|pending)\b/i.test(bare[1].trim());
    const signoff = dated ?? (undatedOk ? [bare[0], bare[1], ""] : null);
    if (!signoff) {
      note(file, 0, `no \`${label}: <name>  Date: <yyyy-mm-dd>\` line`);
      continue;
    }
    const who = signoff[1].trim();
    const when = signoff[2].trim();

    // Anything starting `n/a` is an n/a signature and is judged as one, so a
    // bare `n/a:` reports the missing reason rather than falling through to the
    // date check and complaining about the wrong thing.
    if (/^n\/a\b/i.test(who)) {
      const na = who.match(/^n\/a\s*[:\-—]\s*(.+)$/i);
      if (!na || na[1].trim().length < 3) {
        note(file, 0, `\`${label}:\` marked n/a with no reason — say why there was nothing to check`);
      }
      continue; // An n/a signature carries no date.
    }

    // `pending: <what is outstanding>` is a real state, distinct from a badly
    // filled-in plan: the work is done and something genuinely needs a person.
    // It still fails — nobody has looked yet — but it says so in those words, so
    // a red check stays legible instead of looking like sloppiness. An illegible
    // red is one people learn to ignore.
    if (/^pending\b/i.test(who)) {
      const p = who.match(/^pending\s*[:\-—]\s*(.+)$/i);
      if (!p || p[1].trim().length < 3) {
        note(file, 0, `\`${label}:\` is pending with no detail — say what is outstanding`);
      } else {
        awaits(file, `${label.toLowerCase()}: ${p[1].trim()}`);
      }
      continue; // Pending carries no date.
    }

    // A placeholder still in the signature means nobody has reached the sign-off
    // yet, which is where every plan sits until its last commit. It is reported
    // as unwritten rather than wrong, so the only red left on a signature is a
    // real one: an empty name, or a date that is not a date.
    if (isPlaceholder(who) || isPlaceholder(when)) {
      unwritten(file, 0, `\`${label}\` not signed off yet`);
      continue;
    }

    if (who.length < 2 || /^_+$/.test(who)) {
      note(file, 0, `\`${label}:\` is empty — say who did this, \`n/a: <reason>\`, or \`pending: <what is outstanding>\``);
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(when)) {
      note(file, 0, `\`${label}\` date must be yyyy-mm-dd — got "${when}"`);
    }
  }
}

// The combination that emptied the register before 0.1.0: pages changed, no
// `unreleased` line, and nobody asked. A plan copied from a template older than
// the release-notes line has nowhere to answer, so it is asked here instead.
const shown = visible.slice(0, 3).join(", ") + (visible.length > 3 ? `, +${visible.length - 3} more` : "");
if (visible.length && added.length === 0 && !releaseAnswered) {
  note(
    null,
    0,
    `this PR touches ${shown} and adds nothing to \`unreleased\` in ${RELEASES} or a file in ${NOTES_DIR}/, and no test plan ` +
      "has the §7 release-notes line — copy it from docs/test-plan-template.md and tick it with a " +
      "line added, or say `n/a: <why nobody would notice>`",
  );
}
const releaseNote =
  visible.length && added.length === 0 && releaseNa.length
    ? `\nNo release note, on the plan's word (touches ${shown}). Did you ask whether an Admin or product administrator would notice ` +
      "something appear, move or disappear, not only a shelter user? If so, add `{ text, admin: true }` " +
      "(docs/decisions/2026-11-03-release-note-admin-flag.md). A prompt, not a failure:\n" +
      releaseNa.map((r) => `  ${r}`).join("\n")
    : "";
const clip = (t) => `  "${t.length > 90 ? t.slice(0, 90) + "…" : t}"`;
const audienceNote =
  (missingMigrations.length
    ? "\nWarning (not a failure): a plan names a migration file that does not exist. If it was renumbered, correct the name; " +
      "if the plan was copied from another PR, write this change's own (docs/decisions/2026-12-02-test-plan-copied-between-prs.md):\n" +
      missingMigrations.map((r) => `  ${r}`).join("\n")
    : "") +
  (untagged.length
    ? "\nWarning (not a failure): a new `unreleased` note names an admin-only place but has no tag, so every role will see it. " +
      "If only some readers can open that page, tag it `{ text, cards: [...] }` with the card that opens it:\n" +
      untagged.map(clip).join("\n")
    : "") +
  (newRoleTagged.length
    ? "\nWarning (not a failure): a new `unreleased` note is tagged by `roles`. That tag is closed to new notes, because a shelter may rename its roles; " +
      "use `{ text, cards: [...] }` (docs/decisions/2026-10-26-release-notes-by-card.md):\n" +
      newRoleTagged.map(clip).join("\n")
    : "");
const releaseFromNote = releaseFrom.length
  ? "\nSign-off PR: release-notes tick checked against the merge that introduced the plan:\n" +
    releaseFrom.map((r) => `  ${r}`).join("\n")
  : "";

// Say plainly which of the two reds this is. A correct plan is red for most of
// its life — it cannot be signed until a person has looked — so "red" on its own
// carries no information. The headline says whether anyone needs to fix
// something or merely to look.
const deferredNote = deferred.length
  ? `\n${deferred.length} pre-production gate(s) deferred to release:\n` +
    deferred.map((d) => `  ${d}`).join("\n")
  : "";

const unfinishedNote = unfinished.length
  ? "\nStill being written (not a defect — the plan is filled in as the work proceeds):\n" +
    unfinished.map((u) => `  ${u}`).join("\n")
  : "";

// --finished (#tpres, 2026-12-19) is asked at RELEASE time of plans that must be done, not in flight.
// CI never passes it, so a plan still being written keeps passing. A plan still holding the
// template's placeholder or an unsigned line is reported as stopped and exits 1. `--except <file>`
// (repeatable) skips the cut's own plan, which is legitimately unfinished until the cut merges.
if (args.includes("--finished")) {
  const skip = args.flatMap((x, i) => (x === "--except" ? [args[i + 1]] : []));
  const stopped = unfinished.filter((u) => !skip.some((f) => u.startsWith(f)));
  if (stopped.length) {
    console.error(`check-test-plan --finished: ${stopped.length} line(s) in plans that were never completed:`);
    for (const u of stopped) console.error(`  ${u}`);
    console.error("Finish the plan, or write a line saying why it never was (docs/decisions/2026-12-19-test-plan-finished-and-sql-names.md).");
    process.exit(1);
  }
}

if (problems.length) {
  console.error(
    `check-test-plan: ${problems.length} problem(s)` +
      (awaiting.length ? `, and ${awaiting.length} item(s) awaiting a person` : "") +
      (unfinished.length ? `, and ${unfinished.length} line(s) not written yet` : "") +
      "\n",
  );
  for (const p of problems) console.error(`  ${p}`);
  if (awaiting.length) {
    console.error("\nAwaiting a person (not a defect — nobody has looked yet):");
    for (const a of awaiting) console.error(`  ${a}`);
  }
  if (unfinished.length) console.error(unfinishedNote);
  console.error(deferredNote + releaseNote + releaseFromNote + audienceNote);
  console.error(
    "\nEvery line is ticked, `n/a: <reason>`, `pending: <what is outstanding>` when it genuinely waits on " +
      "somebody, or — in the pre-production gate — `deferred: <owner>`.",
  );
  process.exit(1);
}

// A plan that is complete and correct but unsigned is the normal state for most
// of a PR's life, so it does NOT fail: red was permanent, and a permanent red is
// one people filter rather than act on (the reason ci.yml carried
// `continue-on-error: true` until 2026-09-24). The waiting is still printed, and
// still has to be resolved before the release manager deploys — it is just not
// the CI job's job to shout about it. Red now means a plan that is missing,
// incomplete or self-contradictory, which is always someone's mistake to fix.
if (awaiting.length || unfinished.length) {
  const headline = unfinished.length
    ? `check-test-plan: nothing is wrong — the plan is still being written (${unfinished.length} line(s))` +
      (awaiting.length ? ` and ${awaiting.length} item(s) await a person` : "")
    : `check-test-plan: the plan is complete and correct, and ${awaiting.length} item(s) await a person`;
  console.log(headline + ":\n");
  for (const a of awaiting) console.log(`  ${a}`);
  console.log(unfinishedNote + deferredNote + releaseNote + releaseFromNote + audienceNote);
  console.log(
    "\nNothing to fix. The plan still has to be finished, and a person still has to look and sign, before this ships.",
  );
  process.exit(0);
}

console.log(`check-test-plan: ok — ${changed.join(", ")}${deferredNote}${releaseNote}${releaseFromNote}${audienceNote}`);
