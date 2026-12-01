import { getT } from "@/lib/i18n/get-t";
import { can } from "@/lib/permissions/can";
import { requirePermission } from "@/lib/permissions/require";
import { environmentProviders } from "@/lib/auth/offered-providers";
import { shelterSignInChoice } from "@/lib/auth/shelter-sign-in-providers";
import { SignInButtonsForm } from "./SignInButtonsForm";

/**
 * Settings → Sign-in buttons (#prvpk). Which buttons this shelter's own login page draws. The page, the Save control and
 * the save itself all ask shelter.sign_in_providers (card sign_in_settings, 0456). It changes what is SHOWN, never what is
 * refused. docs/decisions/2026-11-30-shelter-picks-its-sign-in-buttons.md
 */
export default async function SignInButtonsPage() {
  const { perms } = await requirePermission("shelter.sign_in_providers");
  const { t } = await getT();
  const s = t.admin.signInButtons;
  const [environment, choice] = await Promise.all([environmentProviders(), shelterSignInChoice()]);
  const shows = (p: "google" | "azure") => choice === null || choice.includes(p);
  // The emailed link is opt-in: null ("every button") leaves it off (#39ov2).
  const emailLink = choice !== null && choice.includes("email");

  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-6 px-4 py-6">
      <div className="flex flex-col gap-2">
        <h1 className="text-xl font-semibold text-foreground">{s.title}</h1>
        <p className="text-sm text-muted">{s.subtitle}</p>
      </div>
      <div role="note" className="rounded border border-border bg-surface p-3 text-sm text-foreground">
        <p className="font-medium">{s.shownNotBlockedTitle}</p>
        <p className="text-muted">{s.shownNotBlockedBody}</p>
      </div>
      <SignInButtonsForm
        google={shows("google")}
        azure={shows("azure")}
        azureAvailable={environment.azure}
        email={emailLink}
        emailAvailable={environment.email}
        canSave={can(perms, "shelter.sign_in_providers")}
      />
      <p className="text-xs text-muted">{s.ownProviderNote}</p>
    </div>
  );
}
