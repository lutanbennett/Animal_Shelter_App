import { redactSecrets } from "@/lib/status/run";

/**
 * Why a scheduled job's route answered 500, in words (#stkjb): the Worker records it against the job, where it used to say
 * only "answered 500" and leave the reason in a log nobody reads. Only callers holding the service key get this answer.
 */
export function jobFailureReason(err: unknown): string {
  return redactSecrets(err instanceof Error ? err.message : String(err)).slice(0, 300) || "Run failed.";
}
