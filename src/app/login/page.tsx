import { headers } from "next/headers";
import Image from "next/image";
import { loginLogo } from "@/lib/login-identity";
import Link from "@/components/Link";
import { ArrowLeft } from "lucide-react";
import { safeNextPath } from "@/lib/auth/next-path";
import { isInAppBrowser } from "@/lib/auth/in-app-browser";
import { offeredSignInProviders } from "@/lib/auth/offered-providers";
import { getT } from "@/lib/i18n/get-t";
import { loadSiteContent } from "@/lib/site/content";
import { createClient } from "@/lib/supabase/server";
import { isShelterClosed } from "@/lib/public-site-request";
import { LoginForm } from "./LoginForm";
import { LanguageSwitcher } from "../LanguageSwitcher";

/** ?error= codes set by src/app/auth/callback/route.ts and signInWithProvider(), and by the request proxy for an expired session. */
const ERROR_CODES = ["no_role", "no_site", "no_platform", "google", "microsoft", "email_link", "signin", "expired", "handoff", "signup_closed", "google_refused", "microsoft_refused"] as const;
type ErrorCode = (typeof ERROR_CODES)[number];

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; next?: string }>;
}) {
  const { t } = await getT();
  const logo = await loginLogo();
  const { error, next } = await searchParams;
  const closed = await isShelterClosed();
  const inAppBrowser = isInAppBrowser((await headers()).get("user-agent"));
  const offered = await offeredSignInProviders();
  // Only the no-role message names someone to contact, so only it pays for the read.
  const contactEmail =
    error === "no_role" ? (await loadSiteContent(await createClient()))?.contact_email?.trim() : undefined;
  const errorMessage =
    error && ERROR_CODES.includes(error as ErrorCode)
      ? error === "no_role"
        ? t.login.errors.noRole(contactEmail)
        : error === "no_site"
          ? t.login.errors.siteNotSetUp
          : error === "no_platform"
          ? t.login.errors.nothingOnPlatform
          : error === "expired"
          ? t.login.errors.expired
          : error === "handoff"
          ? t.login.errors.handoff
          : error === "microsoft"
          ? t.login.errors.microsoft
          : error === "email_link"
          ? t.login.errors.emailSignInLink
          : error === "signup_closed"
          ? t.login.errors.signUpClosed
          : error === "google_refused"
          ? t.login.errors.googleRefused
          : error === "microsoft_refused"
          ? t.login.errors.microsoftRefused
          : error === "signin"
          ? t.login.errors.signInFailedGeneric
          : t.login.errors.google
      : undefined;

  return (
    <div className="flex flex-1 items-center justify-center bg-background px-4">
      <div className="flex w-full max-w-sm flex-col gap-6">
        <div className="flex justify-center">
          <LanguageSwitcher />
        </div>
        <div className="flex flex-col items-center gap-3">
          <span className="flex h-20 w-20 items-center justify-center overflow-hidden rounded-full bg-white p-2">
            <Image
              src={logo.src}
              alt={t.login.heading}
              width={72}
              height={72}
              className="object-contain"
              priority unoptimized={logo.unoptimized}
            />
          </span>
          <h1 className="text-xl font-semibold text-foreground">
            {t.login.heading}
          </h1>
        </div>
        {closed && (
          <div role="status" className="rounded-lg border border-border bg-surface p-3 text-sm text-foreground">
            <p className="font-semibold">{t.login.closed.title}</p>
            <p className="text-muted">{t.login.closed.body}</p>
          </div>
        )}
        <LoginForm error={errorMessage} next={safeNextPath(next)} inAppBrowser={inAppBrowser} google={offered.google} microsoft={offered.azure} emailLink={offered.email} emailLinkFailed={error === "email_link"} refused={error === "signup_closed" || error === "google_refused" || error === "microsoft_refused"} />
        <Link
          href="/"
          className="flex min-h-11 items-center justify-center gap-1.5 text-sm font-medium text-muted hover:text-foreground"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          {t.login.backToHome}
        </Link>
      </div>
    </div>
  );
}
