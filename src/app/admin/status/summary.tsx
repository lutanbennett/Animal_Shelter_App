import type { getT } from "@/lib/i18n/get-t";
import { getWaitingAccessRequests } from "@/lib/status/access-requests";
import { getHealthReport, type HealthCheckKey } from "@/lib/status/health";
import type { CheckState } from "@/lib/status/run";
import { CHECK_SCOPE } from "@/lib/status/scope";
import { alertsCheck, calendarCheck, deadLinksCheck, heldFilesCheck, storageCheck, unassignedPhotosCheck } from "./checks";

type T = Awaited<ReturnType<typeof getT>>["t"];

type Item = { label: string; href: string; state: CheckState };

/**
 * The one line at the top of System status (#mrhub t7): does anything need attention, and where. It reads the same
 * cached results the tiles below draw, so the two cannot disagree. Amber and red count; grey (not in use) does not.
 * A check that could not be read is red, so this never says all is well about something it did not see.
 * Usage figures and the assistant's misses are not faults and are left out.
 */
export async function Summary({ t, shelterId, shelterKey }: { t: T; shelterId: string | null; shelterKey: string | null }) {
  const s = t.admin.status;
  const [health, calendar, storage, access, photos, alerts, dead, held] = await Promise.all([
    getHealthReport(),
    calendarCheck(),
    storageCheck(t),
    getWaitingAccessRequests(),
    unassignedPhotosCheck(),
    alertsCheck(shelterId, shelterKey),
    deadLinksCheck(),
    heldFilesCheck(),
  ]);
  const items: Item[] = [
    ...(Object.keys(CHECK_SCOPE) as HealthCheckKey[])
      .filter((k) => CHECK_SCOPE[k].scope === "shelter")
      .map((k) => ({ label: s.tiles[k].title, href: "#health", state: health[k].state })),
    { label: s.tiles.mirrorShelter.title, href: "#health", state: (shelterKey && health.driveMirror.facts?.shelters?.[shelterKey]?.state) || "off" },
    { label: s.tiles.calendar.title, href: "#health", state: calendar.state },
    { label: s.tiles.driveSpace.title, href: "#health", state: storage.result.state },
    { label: t.appHome.cards.driveLinks, href: "#area-drive-links", state: dead.state },
    { label: t.nav.heldFiles, href: "#area-held-files", state: held.state },
    { label: s.accessRequests.heading, href: "#access-requests", state: access.state },
    { label: s.unassignedPhotos.heading, href: "#unassigned-photos", state: photos.state },
    { label: s.alerts.heading, href: "#alerts", state: alerts.state },
  ];
  const bad = items.filter((i) => i.state === "warn" || i.state === "fail");
  if (bad.length === 0) {
    return (
      <p data-status-summary className="rounded border border-success/40 bg-surface p-4 font-medium text-foreground">
        {s.summary.clear}
      </p>
    );
  }
  const failing = bad.some((i) => i.state === "fail");
  return (
    <div data-status-summary className={`flex flex-wrap items-center gap-x-4 gap-y-1 rounded border p-4 ${failing ? "border-danger/50 bg-danger/5" : "border-warning/60 bg-warning/5"}`}>
      <p className="font-medium text-foreground">{s.summary.attention({ count: bad.length })}</p>
      <ul className="flex flex-wrap gap-x-4 gap-y-1">
        {bad.map((i) => (
          <li key={i.label}>
            {/* A plain anchor: it only scrolls down this page. */}
            <a href={i.href} className="inline-flex min-h-11 items-center gap-1.5 font-medium text-primary hover:underline md:min-h-0">
              <span aria-hidden className={`h-2.5 w-2.5 rounded-full ${i.state === "fail" ? "bg-danger" : "bg-warning"}`} />
              {i.label}
              <span className="sr-only">: {s.states[i.state]}</span>
            </a>
          </li>
        ))}
      </ul>
    </div>
  );
}
