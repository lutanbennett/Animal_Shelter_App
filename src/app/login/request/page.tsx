import { headers } from "next/headers";
import Image from "next/image";
import { loginLogo } from "@/lib/login-identity";
import Link from "@/components/Link";
import { ArrowLeft } from "lucide-react";
import { isInAppBrowser } from "@/lib/auth/in-app-browser";
import { offeredSignInProviders } from "@/lib/auth/offered-providers";
import { getT } from "@/lib/i18n/get-t";
import { loadSiteContent } from "@/lib/site/content";
import { createClient } from "@/lib/supabase/server";
import { LanguageSwitcher } from "../../LanguageSwitcher";
import { OAuthButtons } from "../LoginForm";

/**
 * "Request access" (#pgchk, Lutan 2026-12-29): a new person presses Google, lands on /access-requested, which logs the
 * request for an administrator to approve or deny. Needs new sign-ups allowed on the Supabase project.
 */
export default async function RequestAccessPage() {
  const { t } = await getT();
  const logo = await loginLogo();
  const r = t.login.request;
  const inAppBrowser = isInAppBrowser((await headers()).get("user-agent"));
  const offered = await offeredSignInProviders();
  const site = await loadSiteContent(await createClient());
  const email = site?.contact_email?.trim();

  return (
    <div className="flex flex-1 items-center justify-center bg-background px-4">
      <div className="flex w-full max-w-sm flex-col gap-6">
        <div className="flex justify-center">
          <LanguageSwitcher />
        </div>
        <div className="flex flex-col items-center gap-3">
          <span className="flex h-20 w-20 items-center justify-center overflow-hidden rounded-full bg-white p-2">
            <Image src={logo.src} alt={t.login.heading} width={72} height={72} className="object-contain" priority unoptimized={logo.unoptimized} />
          </span>
          <h1 className="text-xl font-semibold text-foreground">{r.title}</h1>
          <p className="text-center text-sm text-muted">{r.intro}</p>
        </div>
        <OAuthButtons inAppBrowser={inAppBrowser} inAppBody={r.inAppBody} google={offered.google} microsoft={offered.azure} />
        {email && (
          <div className="flex flex-col items-center text-center text-sm">
            <p className="text-muted">{r.contactEmail}</p>
            <a href={`mailto:${email}`} className="flex min-h-11 items-center break-all font-medium text-primary hover:underline">
              {email}
            </a>
          </div>
        )}
        <Link
          href="/login"
          className="flex min-h-11 items-center justify-center gap-1.5 text-sm font-medium text-muted hover:text-foreground"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          {r.backToLogin}
        </Link>
      </div>
    </div>
  );
}
