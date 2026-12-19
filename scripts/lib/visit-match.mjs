// ONE RULE for "is there already a visit for this event?" (#obvst.t2). Used by the bills loader (a bill about to make or find a visit) and by
// the blood work loader (a report about to use or ask about one). Neither document is the senior one. Pure; no database.
// docs/decisions/2026-12-19-one-visit-either-order.md has the table.
//
//   visits   [{ id?, clinic_id, day }]  the resident's live visits, day = Bangkok YYYY-MM-DD
//   day      the document's day (bill date, or blood draw date)
//   clinicId the document's clinic, or null when it names none (a lab report)
//   daysBack how many days BEFORE `day` still count (blood work 1, bills 0)
// Returns { status: "one", visit } | { status: "none" } | { status: "ask", visits, why }.
//   A visit at ANOTHER clinic is a different real event, never merged: it is skipped, so it neither matches nor blocks.
//   Several that fit: ask. Nothing fits but one sits 1..7 days outside the window: ask (never attach on a guess); beyond: none.
export const NEAR_DAYS = 7;
const dayNum = (iso) => Math.round(Date.parse(iso + "T00:00:00Z") / 86400e3);

export function matchVisit({ visits, day, clinicId = null, daysBack = 0 }) {
  const usable = visits.filter((v) => !(clinicId && v.clinic_id && v.clinic_id !== clinicId));
  const d = dayNum(day);
  const inWindow = usable.filter((v) => dayNum(v.day) <= d && dayNum(v.day) >= d - daysBack);
  if (inWindow.length === 1) return { status: "one", visit: inWindow[0] };
  if (inWindow.length > 1) return { status: "ask", visits: inWindow, why: "several visits fit" };
  const near = usable.filter((v) => Math.abs(dayNum(v.day) - d) <= NEAR_DAYS);
  if (near.length) return { status: "ask", visits: near, why: `a visit sits within ${NEAR_DAYS} days but outside the window` };
  return { status: "none" };
}

/**
 * Blood tests that name no visit, to link to a visit a bill just made or found on `visitDay`. Window = the draw day or the day before
 * (the blood work loader's own). tests: [{ resident_id, date, clinic_visit_id }]. Returns { link: n, near: n } - `near` = no-visit tests
 * 2..7 days off, counted and left alone for a person.
 */
export function orphanTestsFor({ tests, residentId, visitDay }) {
  const d = dayNum(visitDay);
  const mine = tests.filter((t) => t.resident_id === residentId && !t.clinic_visit_id);
  let link = 0, near = 0;
  for (const t of mine) {
    const off = d - dayNum(t.date);
    if (off === 0 || off === 1) link++;
    else if (Math.abs(off) <= NEAR_DAYS) near++;
  }
  return { link, near };
}
