"use client";

import { useMoveAfterSave } from "@/components/MoveAfterSave";
import { useRouter } from "next/navigation";
import { LogOut } from "lucide-react";
import { DEMO_GUEST_EMAIL } from "@/lib/auth/demo-guest-email";
import { useI18n } from "@/lib/i18n/I18nProvider";

export function SignOutButton({
  className,
  iconOnPhone = false,
}: {
  className?: string;
  /** App header: an icon below sm, the words from sm up. In Thai the words
   *  ("ออกจากระบบ") ran 10px past the edge at 375px on every page (F-07);
   *  the Assistant button beside it does the same. */
  iconOnPhone?: boolean;
}) {
  const router = useRouter();
  const move = useMoveAfterSave();
  const { t } = useI18n();

  // whitespace-nowrap: the header gained the assistant button, and at
  // phone width "Sign out" was the thing that broke onto a second line.
  return (
    <button
      type="button"
      onClick={async () => {
        // Loaded on the press, not with the page: the Supabase browser client is
        // ~260 KB of script this button only needs when someone signs out.
        const { createClient } = await import("@/lib/supabase/client");
        const supabase = createClient();
        // The demo guest is one login shared by every visitor (#trial): leaving must end only this browser's visit.
        const { data } = await supabase.auth.getSession();
        await supabase.auth.signOut(data.session?.user.email === DEMO_GUEST_EMAIL ? { scope: "local" } : undefined);
        move.push("/login");
        router.refresh();
      }}
      title={iconOnPhone ? t.header.signOut : undefined}
      aria-label={iconOnPhone ? t.header.signOut : undefined}
      {...(iconOnPhone ? { "data-action": "HeaderButton" } : {})}
      className={
        className ??
        (iconOnPhone
          ? "order-2 flex min-h-11 min-w-11 shrink-0 items-center justify-center whitespace-nowrap rounded px-2 text-sm font-medium text-muted hover:bg-surface-hover hover:text-foreground sm:order-4 md:min-h-9"
          : "whitespace-nowrap text-sm font-medium text-muted hover:text-foreground")
      }
    >
      {iconOnPhone ? (
        <>
          <LogOut aria-hidden="true" className="h-5 w-5 sm:hidden" />
          <span className="hidden sm:inline">{t.header.signOut}</span>
        </>
      ) : (
        t.header.signOut
      )}
    </button>
  );
}
