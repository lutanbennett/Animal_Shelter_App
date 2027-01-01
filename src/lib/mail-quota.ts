import { createAdminClient } from "@/lib/supabase/admin";

/**
 * How many emails have gone out today (#omail t2). Resend says, on each send's answer, how many the whole account has used
 * today; the latest figure is kept as one row of scheduled_writer_runs (job "mail-quota", which the Scheduled jobs tile
 * does not watch), so no table was needed. It is therefore as fresh as this database's last send: another site can have
 * sent since. Neither function throws; a count is never worth failing a mail over.
 */
const JOB = "mail-quota";

export async function recordMailQuota(used: number | undefined): Promise<void> {
  if (used === undefined) return;
  try {
    await createAdminClient().rpc("record_scheduled_writer_run", { p_job: JOB, p_outcome: "ok", p_detail: String(used) });
  } catch (err) {
    console.error(`mail-quota: not recorded, ${(err as Error)?.message ?? err}`);
  }
}

/** Today's last known count (the day is UTC, as Resend's is), or null when this site has not sent today. */
export async function readMailQuota(now = new Date()): Promise<{ used: number; at: string } | null> {
  try {
    const { data } = await createAdminClient().from("scheduled_writer_runs").select("last_detail,last_ran_at").eq("job", JOB).maybeSingle();
    const used = Number.parseInt((data?.last_detail as string | null) ?? "", 10);
    const at = data?.last_ran_at as string | undefined;
    if (!Number.isFinite(used) || !at || at.slice(0, 10) !== now.toISOString().slice(0, 10)) return null;
    return { used, at };
  } catch {
    return null;
  }
}
