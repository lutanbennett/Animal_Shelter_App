import type { ReactNode } from "react";
import Link from "@/components/Link";
import { formatDateTime } from "@/lib/format";
import type { getT } from "@/lib/i18n/get-t";
import type { Permissions } from "@/lib/permissions/can";
import { canOpen, routeFor } from "@/lib/permissions/routes";
import { getHealthReport } from "@/lib/status/health";
import type { CheckResult, CheckState } from "@/lib/status/run";
import { ASSISTANT_DAYS, assistantMissesCheck, calendarCheck, deadLinksCheck, heldFilesCheck } from "./checks";
import { Tile } from "./health-tiles";

type T = Awaited<ReturnType<typeof getT>>["t"];
type Locale = Awaited<ReturnType<typeof getT>>["locale"];

const RANK: Record<CheckState, number> = { off: 0, ok: 1, warn: 2, fail: 3 };

/** The worse of two states, so one card can speak for Drive and the calendar together. */
function worst(a: CheckResult<unknown>, b: CheckResult<unknown>): CheckResult<unknown> {
  return { ...(RANK[a.state] >= RANK[b.state] ? a : b), error: undefined };
}

/**
 * One card per area that has its own page (#mrhub t7): its live figure, then the link. A card is drawn by its own
 * page's rule (canOpen), the same one the page checks, and these are the only links to those pages from here (#onelk).
 */
export async function Areas({ t, locale, perms }: { t: T; locale: Locale; perms: Permissions | null }) {
  const x = t.admin.status.areas;
  const tiles = t.admin.status.tiles;
  const open = (path: string) => {
    const route = routeFor(path);
    return route && canOpen(perms, route) ? route : null;
  };
  const google = open("/admin/google-connection");
  const [dead, held, misses, health, calendar] = await Promise.all([
    open("/management/drive-links") ? deadLinksCheck() : null,
    open("/admin/held-files") ? heldFilesCheck() : null,
    open("/admin/assistant") ? assistantMissesCheck() : null,
    google ? getHealthReport() : null,
    google ? calendarCheck() : null,
  ]);

  const card = (path: string, id: string, result: CheckResult<unknown>, body: ReactNode, href: string = path) => {
    const route = open(path)!;
    return (
      <div id={id} className="flex scroll-mt-4 flex-col">
        <Tile title={route.label(t)} result={result} t={t} locale={locale}>
          {body}
          <Link href={href} className="inline-flex min-h-11 items-center gap-2 font-medium text-primary hover:underline md:min-h-0">
            <route.icon aria-hidden="true" className="h-4 w-4 shrink-0" />
            {x.open({ name: route.label(t) })}
          </Link>
        </Tile>
      </div>
    );
  };

  return (
    <div data-status-areas className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
      {dead &&
        card(
          "/management/drive-links",
          "area-drive-links",
          dead,
          <p>
            {!dead.facts
              ? tiles.driveSpace.deadUnread
              : dead.facts.checkedAt
                ? tiles.driveSpace.dead({ count: dead.facts.count, date: formatDateTime(dead.facts.checkedAt, locale) })
                : tiles.driveSpace.deadNotChecked}
          </p>,
        )}
      {held && card("/admin/held-files", "area-held-files", held, <p>{held.facts ? x.held({ count: held.facts.count }) : x.heldUnread}</p>)}
      {health &&
        calendar &&
        card(
          "/admin/google-connection",
          "area-google",
          worst(health.drive, calendar),
          <>
            <p>{health.drive.state === "ok" ? tiles.drive.ok : health.drive.facts?.notConnected ? tiles.drive.notConnected : tiles.drive.failed}</p>
            <p>{x.calendar[calendar.state]}</p>
          </>,
        )}
      {misses &&
        card(
          "/admin/assistant",
          "area-assistant",
          misses,
          <p>{misses.facts ? x.assistant({ count: misses.facts.count, days: ASSISTANT_DAYS }) : x.assistantUnread}</p>,
          misses.facts ? `/admin/assistant?from=${misses.facts.from}` : "/admin/assistant",
        )}
    </div>
  );
}
