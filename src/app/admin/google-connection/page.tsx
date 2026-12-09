import { Suspense } from "react";
import { requireAdminUser } from "@/lib/auth/require-admin";
import { loadPermissions } from "@/lib/permissions/load";
import { getT } from "@/lib/i18n/get-t";
import { DriveStatus } from "../DriveStatus";
import { CalendarStatus } from "../CalendarStatus";
import { GoogleConnect } from "../GoogleConnect";

/**
 * Settings → Google connection (#gconn). The two connect controls used to sit on the Settings front page, where every new Admin met
 * them. They live here, behind a tile, so a person comes on purpose. This changes where the control lives, never who may press it:
 * the page, the controls and /admin/google/start all ask Admin (perms.isAdmin), exactly as before.
 */
export default async function GoogleConnectionPage({ searchParams }: { searchParams: Promise<{ google?: string }> }) {
  const { google } = await searchParams;
  await requireAdminUser();
  const perms = await loadPermissions();
  const { t } = await getT();
  return (
    <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-4 p-6">
      <h1 className="text-2xl font-semibold text-foreground">{t.nav.googleConnection}</h1>
      <Suspense fallback={<p className="text-sm text-muted">{t.admin.landing.drive.checking}</p>}>
        <DriveStatus />
      </Suspense>
      <Suspense fallback={null}>
        <CalendarStatus />
      </Suspense>
      <Suspense fallback={null}>
        <GoogleConnect canConnect={perms?.isAdmin === true} result={google} />
      </Suspense>
    </main>
  );
}
