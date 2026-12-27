import Link from "@/components/Link";
import { ConnectionSince } from "./ConnectionSince";
import { checkDriveConnection } from "@/lib/google/drive";
import { getShelterDriveStatus } from "@/lib/google/shelter-drive-status";
import { getHeldSummary } from "@/lib/holding/summary";
import { getT } from "@/lib/i18n/get-t";

/**
 * One line on Settings saying whether the app can reach the shelter's
 * Drive. On 2026-09-25 the refresh token expired and the first anyone knew
 * was a manager's logo upload failing on UAT; this puts the same check
 * where an admin looks, before a user hits it. A shelter that never
 * connected is told so in the reader's own language; for any other fault the
 * technical text (Google's, in English) is kept under a heading saying who it
 * is for (#drvwd).
 *
 * `connectHref` draws the link to where it is fixed. Only a caller whose
 * reader may press the control there passes it (Admin); the page that holds
 * the control passes nothing.
 *
 * Rendered inside <Suspense> so the tiles don't wait on Google.
 */
export async function DriveStatus({ connectHref, onlyWhenBroken }: { connectHref?: string; onlyWhenBroken?: boolean } = {}) {
  const { t } = await getT();
  const d = t.admin.landing.drive;
  const [result, own, held] = await Promise.all([checkDriveConnection(), getShelterDriveStatus(), getHeldSummary().catch(() => null)]);

  const account = own?.driveAccountEmail ? <span className="text-muted"> ({own.driveAccountEmail})</span> : null;
  if (result.ok) {
    if (onlyWhenBroken) return null;
    return (
      <div className="flex flex-col gap-1">
        <p className="text-sm text-success">
          {d.ok}
          {account}
        </p>
        {own ? <ConnectionSince kind="drive" /> : null}
      </div>
    );
  }
  return (
    <div className="flex flex-col gap-1 rounded border border-danger/40 bg-danger/5 px-3 py-2">
      <p className="text-sm font-medium text-danger">
        {result.neverConnected ? d.notConnected : result.notConnected ? d.stopped : d.failed}
        {account}
      </p>
      {result.notConnected ? <p className="text-sm text-foreground">{result.neverConnected ? d.notConnectedBody : d.stoppedBody}</p> : null}
      {connectHref && result.notConnected ? (
        <Link href={connectHref} className="self-start rounded border border-danger/40 px-3 py-1 text-sm font-medium text-danger hover:bg-danger/10">
          {result.neverConnected ? d.connectLink : d.reconnectLink}
        </Link>
      ) : null}
      {own ? <ConnectionSince kind="drive" /> : null}
      {held && (held.waiting > 0 || held.full) ? (
        <p className="text-sm font-medium text-foreground">
          {held.expired ? d.heldClosed : held.full ? d.heldFull : held.daysLeft !== null ? d.heldWaiting(held.waiting, held.daysLeft) : null}
        </p>
      ) : null}
      {result.neverConnected ? null : (
        <p className="break-words text-xs text-muted">
          {d.technical} <span lang="en">{result.detail}</span>
        </p>
      )}
    </div>
  );
}
