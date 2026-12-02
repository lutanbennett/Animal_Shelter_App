import type { Metadata } from "next";
import { SignOutButton } from "@/app/login/SignOutButton";
import { getCurrentUser } from "@/lib/auth/current-user";
import { ProductHomeLink } from "./ProductHomeLink";
import { ProductLanguageLinks } from "./ProductLanguageLinks";
import { getT } from "@/lib/i18n/get-t";
import { frontDoorLanding } from "@/lib/auth/front-door";
import { CHOOSER_PATH } from "@/lib/auth/chooser-path";
import { createClient } from "@/lib/supabase/server";

/**
 * The platform's own small shell (#pltfd): the console on the platform front door, which maps to no
 * shelter. It carries the PRODUCT's own brand (the lockup) and no shelter's name, branding, menu or
 * tasks: those read shelter tables and would come up empty here, and a shelter's own public site must
 * keep carrying that shelter's name and logo rather than this one. The app chrome is hidden for this path by PublicPathGate.
 *
 * COLOURS. The five signed-out marketing pages — about, cooper, enquire, faq, features/[slug] —
 * carry `data-public-site` on their own `<main>`, which the scope rule in `globals.css` reads to
 * swap the app's generic tokens for the website's cream palette and serif headings. The shop window
 * then looks like the shelter sites it is selling, instead of showing a visitor the app's DARK
 * default theme, which nobody signed out has ever chosen: `DEFAULT_THEME` is `"dark"` and a
 * signed-out visitor has no `data-theme` at all, so before this they met near-black
 * (Lutan, 2026-12-02: *"It's still a dark theme I was expecting something a bit lighter"*;
 * `docs/decisions/2026-12-02-product-pages-wear-the-website-palette.md`).
 *
 * The SIGNED-IN screens under this same shell are deliberately NOT marked and keep the app's look:
 * the console (`/platform`), `/platform/shelters` and `/platform/content` are working screens, not
 * the shop window. Adding a page under here means deciding which of the two it is.
 */
export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getT();
  return { title: t.admin.productAdmin.platformName, robots: { index: false, follow: false } };
}

export default async function PlatformLayout({ children }: { children: React.ReactNode }) {
  const { t } = await getT();
  const user = await getCurrentUser();
  // #cjhom: the way back. Signed in on the front door, the header asks the SAME question sign-in asks
  // (frontDoorLanding), so the two cannot disagree: the console for a product administrator, the chooser
  // for someone holding a role at a shelter, nothing for anyone else (the link would lead nowhere).
  // A link, not an action: /platform and the chooser re-ask the database on arrival, so no card is asked.
  const landing = user ? await frontDoorLanding(await createClient(), null) : null;
  const a = t.admin.productAdmin.about;
  const landingLabel = landing === CHOOSER_PATH ? a.signInChooser : a.openConsole;
  return (
    <div className="flex min-w-0 flex-1 flex-col">
      <header className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-surface px-6 py-3">
        <ProductHomeLink name={t.admin.productAdmin.platformName} homeLabel={t.admin.productAdmin.platformHomeLink} />
        <span className="flex flex-wrap items-center gap-4">
        <ProductLanguageLinks />
        {user ? (
          <span className="flex flex-wrap items-center gap-3 text-sm text-muted">
            {landing && (
              <a href={landing} className="whitespace-nowrap rounded py-1 text-sm font-medium text-foreground hover:text-primary">{landingLabel}</a>
            )}
            <span className="break-all">{user.email}</span>
            <SignOutButton className="whitespace-nowrap rounded py-1 text-sm font-medium text-foreground hover:text-primary" />
          </span>
        ) : (
          <nav aria-label={t.admin.productAdmin.about.signInTitle} className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm">
            <a href="/login" className="font-medium text-foreground hover:text-primary">{t.admin.productAdmin.about.signInShelter}</a>
            <a href="/login?next=%2Fplatform%2Fshelters" className="font-medium text-foreground hover:text-primary">{t.admin.productAdmin.about.signInChooser}</a>
            <a href="/login?next=%2Fplatform" className="font-medium text-foreground hover:text-primary">{t.admin.productAdmin.about.signInAdmin}</a>
          </nav>
        )}
        </span>
      </header>
      {children}
    </div>
  );
}
