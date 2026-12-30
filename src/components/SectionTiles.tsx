import Link from "@/components/Link";
import { LinkPending } from "@/components/LinkPending";
import { PhoneAccordion } from "@/components/PhoneAccordion";
import { ChevronRight, type LucideIcon } from "lucide-react";

export type SectionTile = {
  href: string;
  /** Reuses the nav label, so the tile and the menu entry always read alike. */
  label: string;
  /** One sentence on what the page is for — the tiles teach as well as navigate. */
  description: string;
  icon: LucideIcon;
  /**
   * A pill after the label on phones only, for a page that shows a
   * LargerScreenNotice there — so the tile warns before the tap does.
   */
  phoneNote?: string;
  /**
   * Heading the tile sits under. Layout only: it never decides whether a tile
   * shows, so filter the list first and a group with no tiles has no heading.
   */
  group?: string;
  /** Marked new (#nvsix t8); the hub page passes the mark and its dismiss control as `newMark`. */
  isNew?: boolean;
};

/**
 * The card grid behind the Management and Admin landing pages: one big
 * target per destination the matching nav group lists, in the same order.
 * One column on a phone, two from `sm` and three from `lg`.
 *
 * ONE SIZE from `md` up (Lutan, 2026-12-30): `min-h-35` holds a name on two
 * lines with a three-line sentence, the tallest there is, so tiles match across rows,
 * headings and pages. `auto-rows-fr` keeps a page even if one ever needs more.
 *
 * Tiles that name a `group` are drawn under its heading, groups in the order
 * they first appear. With no groups it is one grid.
 */
export type NewMark = { label: string; dismissLabel: string; dismiss: (formData: FormData) => Promise<void> };

/** `compactOnPhone` (Settings, Lutan 2026-12-29): on a phone the headings fold shut and the tile sentences are hidden. */
export function SectionTiles({ tiles, newMark, compactOnPhone = false }: { tiles: SectionTile[]; newMark?: NewMark; compactOnPhone?: boolean }) {
  const groups = new Map<string | undefined, SectionTile[]>();
  for (const tile of tiles) {
    groups.set(tile.group, [...(groups.get(tile.group) ?? []), tile]);
  }
  return [...groups].map(([group, members]) =>
    group === undefined ? (
      <TileGrid key="" tiles={members} newMark={newMark} compactOnPhone={compactOnPhone} />
    ) : compactOnPhone ? (
      <PhoneAccordion key={group} title={group}>
        <TileGrid tiles={members} newMark={newMark} compactOnPhone />
      </PhoneAccordion>
    ) : (
      <section key={group} className="flex flex-col gap-3">
        <h2 className="text-lg font-semibold text-foreground">{group}</h2>
        <TileGrid tiles={members} newMark={newMark} compactOnPhone={false} />
      </section>
    ),
  );
}

function TileGrid({ tiles, newMark, compactOnPhone }: { tiles: SectionTile[]; newMark?: NewMark; compactOnPhone: boolean }) {
  return (
    <div className="grid gap-3 sm:auto-rows-fr sm:grid-cols-2 lg:grid-cols-3">
      {tiles.map(({ href, label, description, icon: Icon, phoneNote, isNew }) => (
        <div key={href} className="relative">
        <Link
          href={href}
          className="group flex h-full flex-col gap-2 rounded-lg border border-border bg-surface p-4 transition hover:bg-surface-hover md:min-h-35"
        >
          <span className={`flex items-center gap-2${isNew && newMark ? " pr-20" : ""}`}>
            <Icon
              aria-hidden="true"
              className="h-6 w-6 shrink-0 text-primary"
            />
            <span className="min-w-0 flex-1 font-medium text-foreground">
              {label}
              {phoneNote && (
                <span className="ml-2 inline-block whitespace-nowrap rounded-full border border-border px-1.5 py-px align-middle text-[10px] font-semibold uppercase tracking-wide text-muted md:hidden">
                  {phoneNote}
                </span>
              )}
            </span>
            {!(isNew && newMark) && (
              <ChevronRight
                aria-hidden="true"
                className="h-4 w-4 shrink-0 text-muted transition-transform group-hover:translate-x-0.5"
              />
            )}
            <LinkPending />
          </span>
          {description && <p className={`text-xs text-muted${compactOnPhone ? " hidden md:block" : ""}`}>{description}</p>}
        </Link>
        {isNew && newMark && (
          <div className="absolute right-1 top-1 flex items-center">
            <span className="rounded-full bg-primary px-1.5 py-px text-[10px] font-semibold uppercase tracking-wide text-white">{newMark.label}</span>
            <form action={newMark.dismiss}>
              <input type="hidden" name="route" value={href} />
              <button type="submit" data-action className="flex h-11 w-11 items-center justify-center rounded text-base text-muted hover:text-foreground md:h-7 md:w-7" aria-label={newMark.dismissLabel} title={newMark.dismissLabel}>×</button>
            </form>
          </div>
        )}
        </div>
      ))}
    </div>
  );
}
