import { dbRefusal, REFUSAL_KEY } from "@/lib/db-refusal";
import { isDatabaseSentence } from "@/lib/db-error-rule";
import { getT } from "@/lib/i18n/get-t";

/**
 * The words a person gets for a failed database call (#crshd t6, CR-07).
 *
 * A sentence one of our own functions raised is kept (see isDatabaseSentence);
 * everything else goes through dbRefusal(): a refusal key, a sentence for a
 * duplicate / rejected value / missing permission, or "something went wrong,
 * reference …" with the raw error in the server log under that reference.
 *
 * `where` names the call site in the log. For a failed read, a mapped load or
 * an action alike. eslint-rules/no-raw-error-message.mjs refuses the raw form.
 */
export async function dbErrorText(where: string, error: unknown): Promise<string> {
  // Already words for a person (a loader that passes on an earlier result).
  if (typeof error === "string") return error;
  const e = (error ?? {}) as { code?: string; message?: string; details?: string | null };
  if (isDatabaseSentence(e) && !REFUSAL_KEY.test(e.message!)) return e.message!;
  const { t } = await getT();
  // supabase-js errors are plain objects, so anything an Error carries (network, storage) lands in the generic branch.
  if (!e.code) console.error(`[${where}]`, error);
  return dbRefusal(where, e, t).error;
}

/** dbErrorText() for a chain of possible failures: `dbErrorTextOrNull(where, a.error ?? b.error)`. */
export async function dbErrorTextOrNull(where: string, error: unknown): Promise<string | null> {
  return error ? dbErrorText(where, error) : null;
}
