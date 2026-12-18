import { getT } from "@/lib/i18n/get-t";
import { getHeldSummary } from "@/lib/holding/summary";

/**
 * Shown on every signed-in page while the shelter's Google Drive is disconnected and the holding area is open (#emhld t9, t10).
 * No close button on purpose: it is meant to be seen until Drive is reconnected. An Admin also sees the count and days left, from
 * held_files_summary(); anyone else sees the plain message, because that function answers only an Admin.
 */
export async function HoldingBanner() {
  const { t } = await getT();
  const facts = await getHeldSummary().catch(() => null);
  const text = facts && facts.waiting > 0 && facts.daysLeft !== null ? t.common.holdingBannerCount(facts.waiting, facts.daysLeft) : t.common.holdingBanner;
  return (
    <p role="status" className="border-b border-danger/40 bg-danger/10 px-4 py-2 text-sm font-medium text-danger">
      {text}
    </p>
  );
}
