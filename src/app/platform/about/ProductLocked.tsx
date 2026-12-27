import Link from "@/components/Link";
import { LogIn } from "lucide-react";
import { getCurrentUser } from "@/lib/auth/current-user";
import { getT } from "@/lib/i18n/get-t";
import { PuppyConstruction } from "@/components/PuppyConstruction";

/**
 * What cooperjaidee.org shows everyone but a product administrator while the product site is locked (#cjlck): whose site
 * it is, that it is not open yet, and the way in. The twin of a shelter's LockedLanding. Static words only: it reads no
 * product content, so a stranger learns nothing about the product from it. Someone signed in who is not on the list is
 * not offered Sign in again; the shell above carries their own way on.
 */
export async function ProductLocked() {
  const { t } = await getT();
  const user = await getCurrentUser();
  const p = t.admin.productAdmin;
  return (
    <main data-public-site data-product-site className="flex flex-1 items-center justify-center bg-background px-4 py-12">
      <div className="flex w-full max-w-sm flex-col items-center gap-6 text-center">
        <PuppyConstruction className="w-64 max-w-full" />
        <div className="flex flex-col gap-2">
          <h1 className="text-2xl font-semibold text-foreground">{p.platformName}</h1>
          <p className="text-sm font-semibold uppercase tracking-wide text-primary">{p.siteLocked.title}</p>
        </div>
        <p className="text-base text-muted">{p.siteLocked.body}</p>
        {!user && (
          <Link
            href="/login"
            className="flex w-full items-center justify-center gap-2 rounded bg-primary px-5 py-3 text-sm font-semibold text-primary-foreground hover:bg-primary-hover"
          >
            <LogIn className="h-4 w-4" aria-hidden="true" />
            {t.login.signIn}
          </Link>
        )}
        <Link href="/privacy" className="text-xs text-muted underline hover:text-foreground">
          {t.privacy.nav}
        </Link>
      </div>
    </main>
  );
}
