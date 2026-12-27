import Link from "@/components/Link";
import { requirePermission } from "@/lib/permissions/require";
import { getT } from "@/lib/i18n/get-t";
import { REVIEW_TILES, partOpens, partsFrom } from "@/lib/review/queues";
import { ReviewTile } from "./ReviewTile";
import { WaitingTrendTile } from "./WaitingTrendTile";

export const dynamic = "force-dynamic";

/**
 * /review: What is waiting (#rvhub, docs/decisions/2026-12-20-review-hub-shape.md). Opened by the hub card (hub.waiting) and nothing else.
 * The ONE place a count is shown past the card that governs acting on a queue, and only the number: public.waiting_counts() returns a key and
 * a whole number. waiting_counts is called here and from no other page (review-hub.test.mjs asserts it). A padlock is courtesy; the queue's own
 * address still refuses a login its cards do not open.
 */
export default async function ReviewPage() {
  const { supabase, perms } = await requirePermission("hub.waiting");
  const { t, locale } = await getT();
  const r = t.review;

  const { data, error } = await supabase.rpc("waiting_counts");
  const counts = partsFrom(data as { queue: string; waiting: number | null }[] | null, error);
  const anyFailed = Object.values(counts).some((c) => "failed" in c);

  return (
    <main className="mx-auto flex w-full min-w-0 max-w-5xl flex-col gap-4 p-4 sm:p-6">
      <div>
        <h1 className="text-2xl font-semibold text-foreground">{r.title}</h1>
        <p className="text-sm text-muted">{r.intro}</p>
      </div>
      {anyFailed && (
        <p className="text-sm text-danger">
          {r.couldNotCount}{" "}
          <Link href="/review" className="underline">{r.retry}</Link>
        </p>
      )}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {REVIEW_TILES.map((tile) => (
          <ReviewTile
            key={tile.id}
            name={r.tiles[tile.id as keyof typeof r.tiles]}
            r={r}
            parts={tile.parts.map((p) => ({ key: p.key, count: counts[p.key], open: partOpens(perms, p), href: p.href }))}
          />
        ))}
      </div>
      <WaitingTrendTile t={t} locale={locale} />
    </main>
  );
}
