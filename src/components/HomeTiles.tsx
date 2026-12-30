import Link from "@/components/Link";
import { LinkPending } from "@/components/LinkPending";
import type { HomeTile } from "@/lib/home/tiles";

/**
 * A home screen: one big target per job, an icon and a word (§8). Two across at 375 px, three
 * from `sm`. The word may be long in Thai and has no spaces to break at, so it wraps anywhere
 * rather than pushing the tile wider than its column.
 */
export function HomeTiles({ tiles }: { tiles: HomeTile[] }) {
  return (
    <ul className="grid auto-rows-fr grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
      {tiles.map(({ href, label, icon: Icon, badge }, i) => (
        <li key={`${href}-${i}`} className="min-w-0">
          <Link
            href={href}
            className="relative flex h-full min-h-28 flex-col items-center justify-center gap-2 rounded-xl border border-border bg-surface p-3 text-center transition hover:bg-surface-hover"
          >
            <Icon aria-hidden="true" className="h-9 w-9 shrink-0 text-primary" />
            <span className="min-w-0 text-base font-medium leading-tight text-foreground [overflow-wrap:anywhere]">
              {label}
            </span>
            {badge ? (
              <span className="rounded-full bg-primary px-2 py-0.5 text-sm font-medium text-white">{badge}</span>
            ) : null}
            <span className="absolute right-2 top-2">
              <LinkPending />
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
