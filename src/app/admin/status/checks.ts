import { cache } from "react";
import { checkCalendar, type PendingVisit } from "@/lib/clinics/calendar-sync";
import { isSweepQuiet } from "@/lib/clinics/calendar-quiet";
import { COULD_NOT_HELP_STATUSES } from "@/lib/assistant/could-not-help";
import { shelterDayOf, shelterMidnight } from "@/lib/format";
import { getDriveClient } from "@/lib/google/drive";
import type { getT } from "@/lib/i18n/get-t";
import { countStalePending } from "@/lib/photos/pending";
import { checkAlerts } from "@/lib/status/alerts";
import { runCheck } from "@/lib/status/run";
import { actingShelterId } from "@/lib/supabase/acting-shelter";
import { createClient } from "@/lib/supabase/server";

/**
 * The states System status works out itself, outside the health report (#mrhub t7). Each is React-cached, so the
 * summary line at the top and the tile further down ask once per request and cannot disagree.
 */
type T = Awaited<ReturnType<typeof getT>>["t"];

export const calendarCheck = cache(async () =>
  runCheck(async () => {
    const c = await checkCalendar(await actingShelterId());
    const none = { visits: [] as PendingVisit[], lastSweepAt: null as string | null, quiet: false };
    if (c.state === "off") return { state: "off" as const, facts: none };
    // No sweep for a while means nothing is being retried, whatever the visits say.
    const quiet = isSweepQuiet(c.lastSweepAt);
    if (c.state === "fail") return { state: "fail" as const, error: c.error, facts: { visits: c.visits, lastSweepAt: c.lastSweepAt, quiet } };
    // A visit carrying an error is failing, not waiting: say so, and show the error under it.
    const failing = c.visits.filter((v) => v.error).length;
    return {
      state: failing > 0 || quiet ? ("fail" as const) : c.visits.length > 0 ? ("warn" as const) : ("ok" as const),
      facts: { visits: c.visits, lastSweepAt: c.lastSweepAt, quiet },
    };
  }),
);

export type StorageUsage = { on_platform: boolean; allocation_bytes: number; used_bytes: number; added_30d_bytes: number; counted_at: string | null };

/** The shelter's storage: against its own allocation when it is on the platform's (#shqta), else its Drive's quota. */
export const storageCheck = cache(async (t: T) => {
  const x = t.admin.status.tiles.driveSpace;
  const { data: rows } = await (await createClient()).rpc("storage_usage");
  const own = (rows as StorageUsage[] | null)?.[0];
  if (own?.on_platform) {
    const result = await runCheck(async () => {
      const percent = Math.round((own.used_bytes / own.allocation_bytes) * 100);
      return {
        state: percent >= 95 ? ("fail" as const) : percent >= 80 ? ("warn" as const) : ("ok" as const),
        error: percent >= 100 ? x.overAllocation : percent >= 80 ? x.nearAllocation : undefined,
        facts: { usage: own.used_bytes, limit: own.allocation_bytes, percent },
      };
    });
    return { allocation: own, result };
  }
  const result = await runCheck(async () => {
    // The query failing must not fall through to the whole account's figures.
    if (!own) throw new Error(x.unknownStorage);
    const { usage, limit } = await getDriveClient().getStorageQuota();
    const percent = limit ? Math.round((usage / limit) * 100) : 0;
    return {
      state: percent >= 95 ? ("fail" as const) : percent >= 80 ? ("warn" as const) : ("ok" as const),
      error: percent >= 80 ? x.nearlyFull : undefined,
      facts: { usage, limit, percent },
    };
  });
  return { allocation: null, result };
});

export const alertsCheck = cache(async (shelterId: string | null, shelterKey: string | null) =>
  runCheck(() => checkAlerts({ kind: "shelter", shelterId, shelterKey }), 5_000),
);

export const unassignedPhotosCheck = cache(async () =>
  runCheck(async () => {
    const stale = await countStalePending(await createClient());
    if (stale.error) return { state: "fail" as const, error: stale.error };
    return { state: stale.count > 0 ? ("warn" as const) : ("ok" as const), facts: stale };
  }, 5_000),
);

/** Files Drive no longer has, from the last nightly check: a head count, never the list (/management/drive-links). */
export const deadLinksCheck = cache(async () =>
  runCheck(async () => {
    const supabase = await createClient();
    const [check, dead] = await Promise.all([
      supabase.from("drive_link_checks").select("checked_at").maybeSingle(),
      supabase.from("drive_dead_links").select("id", { count: "exact", head: true }),
    ]);
    const error = check.error ?? dead.error;
    if (error) return { state: "fail" as const, error: error.message };
    const facts = { count: dead.count ?? 0, checkedAt: (check.data?.checked_at as string | undefined) ?? null };
    return { state: !facts.checkedAt ? ("off" as const) : facts.count > 0 ? ("warn" as const) : ("ok" as const), facts };
  }, 5_000),
);

/** How many files wait for Google Drive: a head count of the function /admin/held-files lists. */
export const heldFilesCheck = cache(async () =>
  runCheck(async () => {
    const { count, error } = await (await createClient()).rpc("held_files_list", undefined, { count: "exact", head: true });
    if (error) return { state: "fail" as const, error: error.message };
    return { state: (count ?? 0) > 0 ? ("warn" as const) : ("ok" as const), facts: { count: count ?? 0 } };
  }, 5_000),
);

export const ASSISTANT_DAYS = 30;

/** Sentences the assistant could not help with, counted from the same day the linked log is filtered from. Not a fault. */
export const assistantMissesCheck = cache(async () =>
  runCheck(async () => {
    const from = shelterDayOf(new Date(Date.now() - (ASSISTANT_DAYS - 1) * 86_400_000).toISOString());
    const { count, error } = await (await createClient())
      .from("assistant_actions")
      .select("id", { count: "exact", head: true })
      .in("status", [...COULD_NOT_HELP_STATUSES])
      .gte("created_at", shelterMidnight(from).toISOString());
    if (error) return { state: "fail" as const, error: error.message };
    return { state: "ok" as const, facts: { count: count ?? 0, from } };
  }, 5_000),
);
