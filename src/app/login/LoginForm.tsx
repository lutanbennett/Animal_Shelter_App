"use client";

import Link from "@/components/Link";
import { useEffect, useSyncExternalStore, type ReactNode } from "react";
import { linkErrorFromHash, type LinkErrorKind } from "@/lib/auth/link-error";
import { useKeptForm } from "@/lib/use-kept-form";
import { useFormStatus } from "react-dom";
import { useI18n } from "@/lib/i18n/I18nProvider";
import { login, signInWithProvider } from "./actions";
import { SignInLinkForm } from "./SignInLinkForm";

/** The fragment as the page first loaded, read once: clearing the address must not clear the message. */
let firstLinkError: LinkErrorKind | null | undefined;
function initialLinkError(): LinkErrorKind | null {
  if (firstLinkError === undefined) firstLinkError = linkErrorFromHash(window.location.hash);
  return firstLinkError;
}
const noSubscribe = () => () => {};

const inputClass =
  "rounded border border-border bg-surface px-3 py-2 text-sm text-foreground outline-none focus:border-primary focus:ring-2 focus:ring-primary/40";

/**
 * `next` is where to go after signing in (src/lib/auth/next-path.ts);
 * both forms carry it as a hidden field so either route back there.
 */
export function LoginForm({
  error,
  next,
  inAppBrowser = false,
  google = true,
  microsoft = false,
  emailLink = false,
  emailLinkFailed = false,
  refused = false,
}: {
  error?: string;
  next?: string | null;
  /** Google refuses sign-in in an embedded browser; see src/lib/auth/in-app-browser.ts. */
  inAppBrowser?: boolean;
  /** Whether this environment's Supabase has the Azure provider on (src/lib/auth/offered-providers.ts). */
  google?: boolean;
  microsoft?: boolean;
  /** Draw "Email me a sign-in link" (#39ov2): the shelter switched it on and the environment offers it. */
  emailLink?: boolean;
  /** The page's error is a failed emailed sign-in link, so a link error in the fragment is that, not a password-reset link. */
  emailLinkFailed?: boolean;
  /** The server named the refusal (#nwsgn). Supabase repeats it in the fragment, which must not be read as a spent reset link. */
  refused?: boolean;
}) {
  const [state, onSubmit, pending] = useKeptForm(login, undefined);
  const { t } = useI18n();
  // A refused email link reports itself in the URL fragment, which the server never sees, so the page's
  // ?error=google would blame Google. Read it in the browser (server snapshot: none), then clear the
  // address so a reload does not show it again (docs/decisions/2026-11-27-reset-link-error-read-in-the-browser.md).
  const linkError = useSyncExternalStore(noSubscribe, initialLinkError, () => null);
  useEffect(() => {
    if (!linkError) return;
    const url = new URL(window.location.href);
    url.hash = "";
    url.searchParams.delete("error");
    window.history.replaceState(window.history.state, "", url.pathname + url.search);
  }, [linkError]);

  return (
    <div className="flex w-full max-w-sm flex-col gap-4">
      <form onSubmit={onSubmit} className="flex flex-col gap-4">
        {next && <input type="hidden" name="next" value={next} />}
        <div className="flex flex-col gap-1">
          <label htmlFor="email" className="text-sm font-medium text-muted">
            {t.login.email}
          </label>
          <input
            id="email"
            name="email"
            type="email"
            required
            autoComplete="email"
            defaultValue={state?.email}
            className={inputClass}
          />
        </div>
        <div className="flex flex-col gap-1">
          <label htmlFor="password" className="text-sm font-medium text-muted">
            {t.login.password}
          </label>
          <input
            id="password"
            name="password"
            type="password"
            required
            autoComplete="current-password"
            className={inputClass}
          />
        </div>
        {state?.error ? (
          <p className="text-sm text-danger">{state.error}</p>
        ) : linkError && !emailLinkFailed && !refused ? (
          <div className="flex flex-col gap-2">
            <p className="text-sm text-danger">
              {linkError === "used" ? t.login.errors.emailLinkUsed : t.login.errors.emailLinkFailed}
            </p>
            <Link
              href="/login/forgot"
              className="flex min-h-11 items-center justify-center rounded border border-border px-4 py-2 text-sm font-medium text-foreground hover:bg-surface"
            >
              {t.login.errors.requestNewLink}
            </Link>
          </div>
        ) : (
          error && <p className="text-sm text-danger">{error}</p>
        )}
        <button
          type="submit"
          disabled={pending}
          className="min-h-11 rounded bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary-hover disabled:opacity-50"
        >
          {pending ? t.login.signingIn : t.login.signIn}
        </button>
        <Link href="/login/forgot" className="flex min-h-11 items-center justify-center text-sm text-muted hover:text-foreground">
          {t.login.forgotPassword}
        </Link>
      </form>

      <div className="flex items-center gap-3 text-xs uppercase tracking-wide text-muted">
        <span className="h-px flex-1 bg-border" />
        {t.login.or}
        <span className="h-px flex-1 bg-border" />
      </div>

      {/* Separate forms: the OAuth action needs no fields but the provider, and forms can't nest. */}
      <OAuthButtons next={next} inAppBrowser={inAppBrowser} inAppBody={t.login.inApp.body} google={google} microsoft={microsoft} />
      {emailLink && <SignInLinkForm next={next} />}
      <Link href="/login/request" className="flex min-h-11 items-center justify-center text-sm font-medium text-primary hover:underline">
        {t.login.requestAccess}
      </Link>
    </div>
  );
}

/**
 * Google first, exactly where it always was, then Microsoft (#othsg). Which one a person
 * uses is not a permission: it only chooses the OAuth flow (src/lib/auth/sign-in-providers.ts).
 * In an app's built-in browser Google is replaced by the notice, as before; Microsoft stays,
 * since only Google is known to refuse those browsers by policy. Microsoft is drawn only where
 * the environment has the provider switched on (`microsoft`, default false), so no button ends
 * on Supabase's "provider is not enabled" page.
 */
export function OAuthButtons({
  next,
  inAppBrowser,
  inAppBody,
  google = true,
  microsoft = false,
}: {
  next?: string | null;
  inAppBrowser: boolean;
  inAppBody: string;
  google?: boolean;
  microsoft?: boolean;
}) {
  const { t } = useI18n();
  return (
    <>
      {inAppBrowser ? (
        <InAppBrowserNotice body={inAppBody} />
      ) : (
        <form action={signInWithProvider}>
          <input type="hidden" name="provider" value="google" />
          {next && <input type="hidden" name="next" value={next} />}
          <GoogleButton label={t.login.continueWithGoogle} />
        </form>
      )}
      {microsoft && (
        <form action={signInWithProvider} className="flex flex-col gap-1">
          <input type="hidden" name="provider" value="azure" />
          {next && <input type="hidden" name="next" value={next} />}
          <ProviderButton label={t.login.continueWithMicrosoft} logo={<MicrosoftLogo />} />
          <p className="text-center text-xs text-muted">{t.login.microsoftAccounts}</p>
        </form>
      )}
    </>
  );
}

export function InAppBrowserNotice({ body }: { body: string }) {
  const { t } = useI18n();
  return (
    <div role="note" className="rounded border border-border bg-surface px-3 py-3 text-sm text-foreground">
      <p className="font-medium">{t.login.inApp.title}</p>
      <p className="mt-1 text-muted">{body}</p>
    </div>
  );
}

export function GoogleButton({ label }: { label: string }) {
  return <ProviderButton label={label} logo={<GoogleLogo />} />;
}

function ProviderButton({ label, logo }: { label: string; logo: ReactNode }) {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={pending}
      className="flex min-h-11 w-full items-center justify-center gap-3 rounded border border-border bg-surface px-4 py-2 text-sm font-medium text-foreground hover:bg-background disabled:opacity-50"
    >
      {logo}
      {label}
    </button>
  );
}

/** Microsoft's four-square mark, per Microsoft's sign-in branding guidelines. */
function MicrosoftLogo() {
  return (
    <svg aria-hidden="true" width="18" height="18" viewBox="0 0 21 21">
      <rect x="1" y="1" width="9" height="9" fill="#F25022" />
      <rect x="11" y="1" width="9" height="9" fill="#7FBA00" />
      <rect x="1" y="11" width="9" height="9" fill="#00A4EF" />
      <rect x="11" y="11" width="9" height="9" fill="#FFB900" />
    </svg>
  );
}

/** Google "G" mark, per Google's sign-in branding guidelines. */
function GoogleLogo() {
  return (
    <svg aria-hidden="true" width="18" height="18" viewBox="0 0 48 48">
      <path
        fill="#EA4335"
        d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
      />
      <path
        fill="#4285F4"
        d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
      />
      <path
        fill="#FBBC05"
        d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
      />
      <path
        fill="#34A853"
        d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
      />
    </svg>
  );
}
