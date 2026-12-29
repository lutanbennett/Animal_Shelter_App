import Link from "@/components/Link";
import { LinkPending } from "@/components/LinkPending";
import { createClient } from "@/lib/supabase/server";
import { getT } from "@/lib/i18n/get-t";
import { cardTile, OUTSIDE_REGISTRY } from "@/lib/home/tiles";
import { CARDS, CARD_KEYS, isCardKey } from "@/lib/permissions/cards";
import { canOpen, routeFor } from "@/lib/permissions/routes";
import type { Permissions } from "@/lib/permissions/can";
import { PinToggle } from "./PinToggle";

const RECENT_SHOWN = 5;

/**
 * Admin's own section at the top of Settings (#ainav t2, t3; Lutan, 2026-12-11: Admin's home page only). Drawn only for Admin,
 * by the caller. Pinned cards are re-checked at render through cardTile(): a stored key is never a door, and one that no longer
 * resolves says so, with a way to remove it. Recent pages are the last five distinct registry pages, each asked canOpen() again.
 */
export async function PinnedAndRecent({ perms }: { perms: Permissions }) {
  const { t } = await getT();
  const p = t.admin.landing.pins;
  const supabase = await createClient();
  const [pinsRes, recentRes] = await Promise.all([
    supabase.from("login_pins").select("card_key").order("created_at", { ascending: true }),
    supabase.from("login_recent_visits").select("route").order("visited_at", { ascending: false }).limit(20),
  ]);
  const pinKeys = (pinsRes.data ?? []).map((r) => r.card_key as string);
  const pinnedSet = new Set(pinKeys);

  const pinned = pinKeys.map((key) => {
    const tile = isCardKey(key) ? cardTile(key, perms, t) : null;
    return { key, tile, name: isCardKey(key) ? CARDS[key].label(t) : key };
  });

  const recent = [...new Set((recentRes.data ?? []).map((r) => r.route as string))]
    .flatMap((path) => {
      const route = routeFor(path);
      return route && !OUTSIDE_REGISTRY[path] && canOpen(perms, route) ? [{ path, label: route.label(t), Icon: route.icon }] : [];
    })
    .slice(0, RECENT_SHOWN);

  // Two columns on a laptop (Lutan, 2026-12-29). With nothing recent, Pinned keeps the full width and its three across.
  const two = recent.length > 0;
  const cols = two ? "lg:grid-cols-1 xl:grid-cols-2" : "lg:grid-cols-3";

  return (
    <div className={two ? "grid gap-6 lg:grid-cols-2 lg:items-start" : "flex flex-col gap-6"}>
      <section className="flex min-w-0 flex-col gap-3" aria-label={p.pinnedTitle}>
        <h2 className="text-lg font-semibold text-foreground">{p.pinnedTitle}</h2>
        {pinned.length === 0 ? <p className="text-sm text-muted">{p.none}</p> : null}
        <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:flex lg:flex-col lg:gap-0">
          {pinned.map(({ key, tile, name }) => (
            <li key={key} className="flex min-w-0 items-center justify-between gap-2 rounded-xl border border-border bg-surface p-3 lg:min-h-11 lg:justify-start lg:gap-1 lg:border-0 lg:bg-transparent lg:p-0 xl:min-h-8">
              {tile ? (
                <Link href={tile.href} className="flex min-w-0 items-center gap-2 text-foreground lg:hover:underline">
                  <tile.icon aria-hidden="true" className="h-6 w-6 shrink-0 text-primary lg:h-4 lg:w-4" />
                  <span className="min-w-0 font-medium [overflow-wrap:anywhere]">{tile.label}</span>
                  <LinkPending />
                </Link>
              ) : (
                <span className="min-w-0 text-sm text-danger [overflow-wrap:anywhere]">{p.gone(name)}</span>
              )}
              <PinToggle cardKey={key} pinned label={name} variant={tile ? undefined : "remove"} compact />
            </li>
          ))}
        </ul>
        <details className="text-sm">
          <summary className="cursor-pointer text-primary">{p.pickTitle}</summary>
          <p className="mt-2 text-muted">{p.pickHint}</p>
          <ul className={`mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2 ${cols}`}>
            {CARD_KEYS.map((key) => (
              <li key={key} className="flex items-center justify-between gap-2 rounded border border-border p-2">
                <span className="min-w-0 [overflow-wrap:anywhere]">{CARDS[key].label(t)}</span>
                <PinToggle cardKey={key} pinned={pinnedSet.has(key)} label={CARDS[key].label(t)} />
              </li>
            ))}
          </ul>
        </details>
      </section>
      {recent.length > 0 ? (
        <section className="flex min-w-0 flex-col gap-3" aria-label={p.recentTitle}>
          <h2 className="text-lg font-semibold text-foreground">{p.recentTitle}</h2>
          <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:flex lg:flex-col lg:gap-0">
            {recent.map(({ path, label, Icon }) => (
              <li key={path}>
                <Link href={path} className="flex items-center gap-2 rounded-xl border border-border bg-surface p-3 font-medium text-foreground hover:bg-surface-hover lg:min-h-11 lg:border-0 lg:bg-transparent lg:p-0 lg:hover:underline xl:min-h-8">
                  <Icon aria-hidden="true" className="h-6 w-6 shrink-0 text-primary lg:h-4 lg:w-4" />
                  <span className="min-w-0 [overflow-wrap:anywhere]">{label}</span>
                  <LinkPending />
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}
