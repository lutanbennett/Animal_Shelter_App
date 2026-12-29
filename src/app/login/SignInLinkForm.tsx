"use client";

import { useActionState } from "react";
import { useI18n } from "@/lib/i18n/I18nProvider";
import { requestSignInLink } from "./actions";

/**
 * "Email me a sign-in link" (#39ov2). Drawn only where offeredSignInProviders().email is true: the shelter ticked it and the
 * environment has email sign-in on. The reply is the same for every address (requestSignInLink), so this shows no difference.
 * How a person signs in is not a permission (src/lib/auth/sign-in-providers.ts).
 */
export function SignInLinkForm({ next }: { next?: string | null }) {
  const { t } = useI18n();
  const s = t.login.signInLink;
  const [state, action, pending] = useActionState(requestSignInLink, undefined);
  return (
    <form action={action} id="signin-link" className="flex flex-col gap-2 rounded border border-border p-3">
      <p className="text-sm font-medium text-foreground">{s.heading}</p>
      <p className="text-xs text-muted">{s.intro}</p>
      {next && <input type="hidden" name="next" value={next} />}
      <label htmlFor="signin-link-email" className="sr-only">
        {t.login.email}
      </label>
      <input
        id="signin-link-email"
        name="email"
        type="email"
        required
        autoComplete="email"
        placeholder={t.login.email}
        className="rounded border border-border bg-surface px-3 py-2 text-sm text-foreground outline-none focus:border-primary focus:ring-2 focus:ring-primary/40 pointer-coarse:min-h-11"
      />
      <button
        type="submit"
        disabled={pending}
        className="min-h-11 rounded border border-border bg-surface px-4 py-2 text-sm font-medium text-foreground hover:bg-background disabled:opacity-50"
      >
        {pending ? s.sending : s.submit}
      </button>
      {state && "sent" in state && (
        <p role="status" className="text-sm text-foreground">
          {s.sent}
        </p>
      )}
      {state && "error" in state && (
        <p role="alert" className="text-sm text-danger">
          {state.error}
        </p>
      )}
    </form>
  );
}
