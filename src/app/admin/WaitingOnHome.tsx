import { formatCount } from "@/lib/format-count";
import Link from "@/components/Link";
import { createClient } from "@/lib/supabase/server";
import { getT } from "@/lib/i18n/get-t";
import { can, type Permissions } from "@/lib/permissions/can";
import { REVIEW_TILES, partsFrom } from "@/lib/review/queues";

/**
 * What is waiting, on Admin's home: one card with the grand total, opening /review (Lutan, 2026-12-29). The total adds up the same
 * parts the page lists. Drawn only when the login holds hub.waiting, as /review asks. A count that failed is said, never shown as less.
 */
export async function WaitingOnHome({ perms }: { perms: Permissions }) {
  if (!can(perms, "hub.waiting")) return null;
  const { t } = await getT();
  const r = t.review;
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("waiting_counts");
  const counts = partsFrom(data as { queue: string; waiting: number | null }[] | null, error);
  const parts = REVIEW_TILES.flatMap((tile) => tile.parts).map((p) => counts[p.key]);
  const failed = parts.some((c) => "failed" in c);
  const total = parts.reduce((sum, c) => sum + ("n" in c ? c.n : 0), 0);
  return (
    <Link href="/review" className="flex min-h-11 max-w-2xl items-center justify-between gap-3 rounded-lg border border-border bg-surface p-3 hover:border-primary">
      <span className="min-w-0 font-semibold text-foreground">{r.title}</span>
      {failed ? (
        <span className="text-sm text-danger">{r.couldNotCount}</span>
      ) : total === 0 ? (
        <span className="text-sm text-muted">{r.zero}</span>
      ) : (
        <span className="shrink-0 text-sm text-foreground"><span className="text-2xl font-semibold">{formatCount(total)}</span> {r.waiting}</span>
      )}
    </Link>
  );
}
