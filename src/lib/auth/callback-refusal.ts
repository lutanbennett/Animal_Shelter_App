/**
 * Why a sign-in came back to /auth/callback without a session (#nwsgn). Before this, a refusal by Google, a refusal
 * by Supabase and a sign-in that simply did not finish all read "didn't complete", and the reason was thrown away.
 * Only the refusals we can name get their own message; anything else stays "did not finish". Not a permission.
 */
export type Refusal = "signup_closed" | "refused";

/** `params` is the callback's query. `error` / `error_code` are Supabase's; text anyone can type, so only known values map. */
export function callbackRefusal(params: URLSearchParams): Refusal | null {
  const code = params.get("error_code");
  if (code === "signup_disabled") return "signup_closed";
  // access_denied with no code is the provider itself saying no (or the person pressing Cancel). With a code it is
  // something else wearing the same word, e.g. a spent reset link (otp_expired), which the browser reads (#rcgle).
  if (code === "user_banned" || (params.get("error") === "access_denied" && !code)) return "refused";
  return null;
}

/** The `/login?error=` code for a refusal. `failed` is failedSignInCode()'s answer, which names the method. */
export function refusalCode(refusal: Refusal | null, failed: string): string {
  if (refusal === "signup_closed") return "signup_closed";
  if (refusal !== "refused") return failed;
  return failed === "google" ? "google_refused" : failed === "microsoft" ? "microsoft_refused" : failed;
}

/** Free text made safe to log: one line, short, with no address or anything long enough to be a code or token. */
export function safeForLog(value: unknown): string {
  if (typeof value !== "string" || !value) return "-";
  return value
    .replace(/[\u0000-\u001f\u007f]+/g, " ")
    .replace(/[^\s@]+@[^\s@]+/g, "[address]")
    .replace(/[A-Za-z0-9_\-.=+/]{24,}/g, "[long]")
    .slice(0, 160);
}

/** One line for the server log. Never pass it the `code`, a token or a whole URL. */
export function signInFailureLog(route: string, stage: string, detail: Record<string, unknown>): string {
  const rest = Object.entries(detail).map(([k, v]) => `${k}=${JSON.stringify(safeForLog(v))}`);
  return [`sign-in failed: route=${route} stage=${stage}`, ...rest].join(" ");
}
