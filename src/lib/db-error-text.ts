import { dbRefusal, REFUSAL_KEY } from "@/lib/db-refusal";
import type { Dictionary } from "@/lib/i18n/dictionaries/en";
import { isDatabaseSentence } from "@/lib/db-error-rule";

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
  const t = await dictionary();
  // supabase-js errors are plain objects, so anything an Error carries (network, storage) lands in the generic branch.
  if (!e.code) console.error(`[${where}]`, error);
  return dbRefusal(where, e, t).error;
}

const PLAIN = {
  common: {
    alreadyExists: "That already exists.",
    notAllowed: "You don't have permission to do that.",
    notAccepted: "The database didn't accept those values. Check the form and try again.",
    somethingWentWrong: (ref: string) => `Something went wrong (reference ${ref}).`,
  },
  refusals: {},
} as unknown as Dictionary;

/**
 * The reader's words. Loaded on use: get-t is server-only and needs a request. Where there is neither (a unit test under
 * plain Node, a job with no request) English is used, so a failure is still reported in words.
 */
async function dictionary(): Promise<Dictionary> {
  try {
    const { getT } = await import("@/lib/i18n/get-t");
    return (await getT()).t;
  } catch {
    // Not the dictionary: a test forbids importing a language's words outright (they stay out of the program).
    return PLAIN;
  }
}

/** dbErrorText() for a chain of possible failures: `dbErrorTextOrNull(where, a.error ?? b.error)`. */
export async function dbErrorTextOrNull(where: string, error: unknown): Promise<string | null> {
  return error ? dbErrorText(where, error) : null;
}
