import Link from "@/components/Link";
import { createClient } from "@/lib/supabase/server";
import { getT } from "@/lib/i18n/get-t";
import { can, type Permissions } from "@/lib/permissions/can";
import { REVIEW_TILES, partOpens, partsFrom } from "@/lib/review/queues";
import { ReviewTile } from "../review/ReviewTile";

/**
 * What is waiting, on the home (#ainav t8), beside pins and recents. The same read and the same padlock rule as /review
 * (docs/decisions/2026-12-20-review-hub-shape.md, section 5): the number only, a link only where the login's cards open the queue.
 * Drawn only when the login holds hub.waiting, as /review asks. Tiles with nothing waiting are left out; /review has the full list.
 */
export async function WaitingOnHome({ perms }: { perms: Permissions }) {
  if (!can(perms, "hub.waiting")) return null;
  const { t } = await getT();
  const r = t.review;
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("waiting_counts");
  const counts = partsFrom(data as { queue: string; waiting: number | null }[] | null, error);
  const anyFailed = Object.values(counts).some((c) => "failed" in c);
  const tiles = REVIEW_TILES.filter((tile) => tile.parts.some((p) => { const c = counts[p.key]; return "failed" in c || c.n > 0; }));
  return (
    <section className="flex flex-col gap-3" aria-label={r.title}>
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="text-lg font-semibold text-foreground">{r.title}</h2>
        <Link href="/review" className="text-sm text-primary underline">{t.admin.landing.pins.seeAllWaiting}</Link>
      </div>
      {anyFailed && <p className="text-sm text-danger">{r.couldNotCount}</p>}
      {tiles.length === 0 && !anyFailed ? <p className="text-sm text-muted">{r.zero}</p> : null}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {tiles.map((tile) => (
          <ReviewTile
            key={tile.id}
            name={r.tiles[tile.id as keyof typeof r.tiles]}
            r={r}
            parts={tile.parts.map((p) => ({ key: p.key, count: counts[p.key], open: partOpens(perms, p), href: p.href }))}
          />
        ))}
      </div>
    </section>
  );
}
