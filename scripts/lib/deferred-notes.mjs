// Finds the release notes a release range may owe. A PR that cannot honestly tick the test plan's
// "Release notes" line writes `n/a: <why>` (docs/decisions/2026-10-11-release-note-truth-rule.md),
// and when the why is "a step is still open" the note is owed to the PR that closes the step.
// Nothing remembers that, so three notes went missing in a row (0275, 0276, 0279).
// docs/decisions/2026-10-28-release-note-guard.md. Pure functions; git lives in the callers.

// The template's own sentence also contains "`n/a: <why ...>`"; a ticked line carries it verbatim.
const TEMPLATE_ECHO = /If not, `?n\/a: <why[^>]*>`?/gi;
const LABEL = /^\s*[-*]\s*\[[ xX]\]\s*\*\*Release notes\.?\*\*/i;
const TICKED = /^\s*[-*]\s*\[[xX]\]/;
// An answer is "n/a:" followed by words, not by a `<placeholder>`. The template's own prose says
// "every `n/a` was right…" (no colon) and "`n/a: <why…>`" (a placeholder); neither is an answer.
// The FIRST such match wins: an author who replaces the placeholder in place writes it there.
const ANSWER = /n\/a\b:\s*(?![`\s]*<)(.*)$/i;

// Wording of a reason that points at something still to happen. Deliberately generous: a false
// candidate costs a reader one line, a missed one is the fault this exists to stop.
const DEFERRAL =
  /\b(not yet|until|once|outstanding|still (open|needs|to)|manual step|hand[- ]?edit|deploy(ed|ment)?|production|carried|carries|next release|cut pr|the cut|withheld|truth rule|closes?|closing|pending|after the|migration|apply|applied|\d{4}\b)/i;

/** @returns {{ reason: string, deferred: boolean } | null}  null when the plan is ticked or has no such line */
export function releaseNoteAnswer(planText) {
  for (const raw of planText.split(/\r?\n/)) {
    if (!LABEL.test(raw)) continue;
    // Ticked means the note is in `unreleased`; check-test-plan.mjs holds that to the diff.
    if (TICKED.test(raw)) return null;
    const body = raw.replace(LABEL, "").replace(TEMPLATE_ECHO, "");
    const m = ANSWER.exec(body);
    if (!m) return null;
    const reason = m[1].replace(/^[`\s—-]+|[`\s]+$/g, "").trim();
    if (reason.length < 3) return null;
    return { reason, deferred: DEFERRAL.test(reason) };
  }
  return null;
}

/** plans: [{ file, text }] -> { candidates, others } each [{ file, reason }] */
export function scanPlans(plans) {
  const candidates = [];
  const others = [];
  for (const { file, text } of plans) {
    // A cut's and a release record's own plans are always `n/a` (release-procedure.md).
    if (/cut-release-|\/record-\d+-\d+-\d+\.md$/.test(file)) continue;
    const a = releaseNoteAnswer(text);
    if (!a) continue;
    (a.deferred ? candidates : others).push({ file, reason: a.reason });
  }
  return { candidates, others };
}

/**
 * Candidates from BEFORE this release's range (#dfnrg): a step that closes later would otherwise never be looked
 * at again. They stay until the plan's line is ticked or the ledger answers them.
 * ledger: { settled: { <plan>: why }, waiting: { <plan>: on what } }. Settled is gone; waiting is shown apart,
 * so a step known to be open is never presented as a note that may be owed.
 */
export function splitCarried(candidates, ledger) {
  const carried = [];
  const waiting = [];
  for (const c of candidates) {
    if (Object.hasOwn(ledger.settled ?? {}, c.file)) continue;
    const on = ledger.waiting?.[c.file];
    if (on) waiting.push({ ...c, on });
    else carried.push(c);
  }
  return { carried, waiting };
}

export const short = (s, n = 220) => (s.length > n ? s.slice(0, n - 1) + "…" : s);
