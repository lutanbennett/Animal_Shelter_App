import { createAdminClient } from "@/lib/supabase/admin";
import { runDriveLinkCheck, type DriveLinkRun } from "@/lib/drive-links/run";
import { connectedShelters, countShelter, type StorageRecount } from "./recount";
import { MONTHLY_JOB, monthlySummary } from "../../../worker/monthly-check.mjs";

/**
 * The monthly full check (#stkjb t7): every shelter's storage counted, then every stored Drive id asked about again.
 * Runs on the Pi only, where nothing meters subrequests (src/lib/subrequest-budget.ts: subrequestsLeft() is Infinity),
 * so neither job is cut short. The Worker's nightly tick starts it with one request (worker/monthly-check.mjs) until a
 * run this month has finished; its outcome is recorded as the writer run `monthly-full-check`, whose last_ok_at is what
 * the Worker reads. docs/decisions/2027-01-02-monthly-full-check-on-the-pi.md
 */

/** More calls than any shelter could need (a call asks up to 1,000 ids); only a fault would reach it. */
const MAX_LINK_CALLS = 5000;

let running = false;

/** Claims the one run this process may have; false when one is already under way (the route answers 409). */
export function claimMonthlyRun(): boolean {
  if (running) return false;
  running = true;
  return true;
}

/** Every connected shelter, counted now whether due or not. One shelter's failure is its own line and stops no other. */
async function recountEveryShelter(): Promise<{ shelter: string; result?: StorageRecount; error?: string }[]> {
  const out: { shelter: string; result?: StorageRecount; error?: string }[] = [];
  for (const shelter of await connectedShelters()) {
    try {
      out.push({ shelter: shelter.id, result: await countShelter(shelter) });
    } catch (err) {
      out.push({ shelter: shelter.id, error: (err as Error)?.message ?? String(err) });
    }
  }
  return out;
}

export async function runMonthlyFullCheck(): Promise<ReturnType<typeof monthlySummary>> {
  running = true;
  try {
    const recounts = await recountEveryShelter();

    // Ask about every id again: the link check runs its full pass for a shelter whose baseline is not done (t6).
    // An empty token is a refused account; it stays as it is and is asked again once a day as before.
    const admin = createAdminClient();
    const { data: reset, error: resetError } = await admin
      .from("drive_change_tokens")
      .update({ baseline_done: false })
      .neq("page_token", "")
      .eq("baseline_done", true)
      .select("shelter_id");
    const wasDone = new Set((reset ?? []).map((r: { shelter_id: string }) => r.shelter_id));
    const refusedOnce = new Set<string>();
    const links: DriveLinkRun[] = [];
    let linkError: string | null = resetError ? `cannot ask for a full link check: ${resetError.message}` : null;
    if (!linkError) {
      try {
        for (let i = 0; i < MAX_LINK_CALLS; i++) {
          const r = await runDriveLinkCheck();
          links.push(r);
          if ("refused" in r) {
            // A refused account keeps its token with the pass not done, so it would be picked again at once and hold up
            // every shelter behind it. Set it aside for this run by marking its pass done; put back afterwards what it was.
            if (refusedOnce.has(r.refused)) throw new Error(`${r.refused} was picked again after it was set aside`);
            refusedOnce.add(r.refused);
            const { error: asideError } = await admin.from("drive_change_tokens").update({ baseline_done: true }).eq("shelter_id", r.refused);
            if (asideError) throw new Error(`cannot set ${r.refused} aside: ${asideError.message}`);
          }
          // Full passes come first (run.ts dueShelter), so a change-list read or nothing due means every pass is done.
          if (!("partial" in r || ("checked" in r && r.checked) || "refused" in r || "restarted" in r)) break;
        }
      } catch (err) {
        linkError = (err as Error)?.message ?? String(err);
      }
      // Set-aside shelters whose pass was not done before this run go back to waiting for it, as the nightly check left them.
      const back = [...refusedOnce].filter((id) => !wasDone.has(id));
      if (back.length) {
        const { error: backError } = await admin.from("drive_change_tokens").update({ baseline_done: false }).in("shelter_id", back);
        if (backError) linkError = `${linkError ? `${linkError}; ` : ""}cannot put back ${back.join(", ")}: ${backError.message}`;
      }
    }
    const summary = monthlySummary(recounts, links, linkError, MAX_LINK_CALLS);
    const { error: recordError } = await admin.rpc("record_scheduled_writer_run", { p_job: MONTHLY_JOB, p_outcome: summary.outcome, p_detail: summary.note });
    if (recordError) console.error(`monthly-full-check: not recorded, ${recordError.message}`);
    (summary.outcome === "ok" ? console.log : console.error)(`monthly-full-check: ${summary.outcome}, ${summary.note}`);
    return summary;
  } finally {
    running = false;
  }
}
