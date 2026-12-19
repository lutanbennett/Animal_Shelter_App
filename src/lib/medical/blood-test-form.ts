/** The judgement a blood-test save makes, as a pure function (#wrtst t2). Returns an error key into t.bloodTests.errors. */
import { isFutureDate, isIsoDate } from "@/lib/placements/dates";

export type BloodTestErrorKey = "missingResident" | "selectType" | "enterDate" | "invalidDate" | "dateInFuture";

export function checkBloodTest(
  i: { residentId: unknown; bloodTestTypeId: unknown; date: unknown },
  now: Date,
): { ok: true; residentId: string; bloodTestTypeId: string; date: string } | { ok: false; key: BloodTestErrorKey } {
  if (typeof i.residentId !== "string" || !i.residentId) return { ok: false, key: "missingResident" };
  if (typeof i.bloodTestTypeId !== "string" || !i.bloodTestTypeId) return { ok: false, key: "selectType" };
  if (typeof i.date !== "string" || !i.date) return { ok: false, key: "enterDate" };
  if (!isIsoDate(i.date) || Number.isNaN(new Date(i.date).getTime())) return { ok: false, key: "invalidDate" };
  if (isFutureDate(i.date, now)) return { ok: false, key: "dateInFuture" };
  return { ok: true, residentId: i.residentId, bloodTestTypeId: i.bloodTestTypeId, date: i.date };
}
