import { formatDateTime } from "@/lib/format";
import type { getT } from "@/lib/i18n/get-t";
import { type Audience, checkAlerts } from "@/lib/status/alerts";
import { runCheck } from "@/lib/status/run";
import { CHECK_SCOPE, parseShelterRowKey } from "@/lib/status/scope";
import type { HealthCheckKey } from "@/lib/status/health";
import { renderedBy } from "@/lib/status/runtime";
import { AlertActions } from "./AlertActions";
import { alertsCheck } from "./checks";
import { Tile } from "./health-tiles";

type T = Awaited<ReturnType<typeof getT>>["t"];
type Locale = Awaited<ReturnType<typeof getT>>["locale"];

/**
 * Whether the alerts themselves are working: the schedule is running and the last mail reached its people
 * (src/lib/status/alerts.ts). Read fresh, not from the minute's cache, so a button press shows at once.
 *
 * Drawn for an AUDIENCE (#sccs7), the same shape as <Health>: a shelter's System status names only the open alerts
 * and the mail that were about that shelter; /platform names every open alert and reads every run whole. Which rows a
 * viewer sees is scope.ts's (openRowsFor), not this file's. The two buttons are a shelter's: the test mails that
 * shelter's admins, so /platform draws the tile without them.
 */
export async function Alerts({ t, locale, audience }: { t: T; locale: Locale; audience: Audience }) {
  // The shelter's read is shared with the summary line at the top of its System status (#mrhub t7).
  const r = audience.kind === "shelter" ? await alertsCheck(audience.shelterId, audience.shelterKey) : await runCheck(() => checkAlerts(audience), 5_000);
  const a = t.admin.status.alerts;
  const f = r.facts;
  const titles = t.admin.status.tiles;
  const platform = audience.kind === "platform";
  // A row no check declares (retired, or newer than this code) is named by its key rather than dropped or crashing.
  const name = (rowKey: string) => {
    const p = parseShelterRowKey(rowKey);
    if (p) return `${titles.mirrorShelter.title} (${p.shelterKey})`;
    return rowKey in CHECK_SCOPE ? titles[rowKey as HealthCheckKey].title : rowKey;
  };

  return (
    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
      <Tile title={a.title} result={r} t={t} locale={locale}>
        {!f ? (
          <p>{a.fail}</p>
        ) : (
          <>
            <p>
              {f.lastCronAt
                ? a.lastRun({ time: formatDateTime(f.lastCronAt, locale) })
                : f.scheduledHere
                  ? a.neverRun
                  : a.offHere}
            </p>
            {f.open.length > 0 && <p className="text-danger">{a.open({ names: f.open.map(name).join(", ") })}</p>}
            {f.lastMail && (
              <p className="text-muted">
                {a.lastMail({
                  time: formatDateTime(f.lastMail.at, locale),
                  kind: f.lastMail.trigger === "test" ? a.kindTest : a.kindAlert,
                  sent: f.lastMail.sent,
                  skipped: f.lastMail.skipped.length,
                })}
              </p>
            )}
            {f.pendingTest && (
              <p className="font-medium text-foreground">
                {a.testWaiting({ time: formatDateTime(f.pendingTest.at, locale), name: f.pendingTest.by ?? "" })}
              </p>
            )}
            {!platform && f.lastMail && f.lastMail.sent === 0 && (
              <p className="font-medium text-foreground">{renderedBy() === "pi" ? a.fixOnPi : a.fixHere}</p>
            )}
            <p className="text-xs text-muted">{platform ? a.howPlatform : a.how}</p>
          </>
        )}
        {!platform && <AlertActions onPi={renderedBy() === "pi"} />}
      </Tile>
    </div>
  );
}
