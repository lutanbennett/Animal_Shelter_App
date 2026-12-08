import { formatDate, todayIso } from "@/lib/format";
import { getConnectedAt } from "@/lib/google/shelter-connection-dates";
import type { ConnectKind } from "@/lib/google/shelter-google-connect-decide";
import { getT } from "@/lib/i18n/get-t";

/** Under a status line: when this connection was made, and that it replaced any other. Draw only when the status RPC gave a row. */
export async function ConnectionSince({ kind }: { kind: ConnectKind }) {
  const [{ t, locale }, at] = await Promise.all([getT(), getConnectedAt(kind)]);
  const c = t.admin.landing.connectionSince;
  return (
    <p className="text-xs text-muted">
      {at ? c.on.replace("{date}", formatDate(todayIso(new Date(at)), locale)) : c.unknown} {c.replaced}
    </p>
  );
}
