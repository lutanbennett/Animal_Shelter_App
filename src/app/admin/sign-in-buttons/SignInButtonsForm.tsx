"use client";

import { useWriteForm } from "@/lib/use-write-form";
import { useI18n } from "@/lib/i18n/I18nProvider";
import { saveSignInButtons } from "./actions";

/**
 * The Save control. `canSave` defaults to false so a caller that forgets it offers nothing; the page passes
 * can(perms, "shelter.sign_in_providers"), the activity saveSignInButtons() asks.
 */
export function SignInButtonsForm({
  google,
  azure,
  azureAvailable,
  email = false,
  emailAvailable = false,
  canSave = false,
}: {
  google: boolean;
  azure: boolean;
  azureAvailable: boolean;
  /** The emailed sign-in link (#39ov2): opt-in, never the only way in. */
  email?: boolean;
  emailAvailable?: boolean;
  canSave?: boolean;
}) {
  const [state, onSubmit, pending] = useWriteForm(saveSignInButtons, undefined);
  const { t } = useI18n();
  const s = t.admin.signInButtons;
  if (!canSave) return null;

  const box = "h-5 w-5 accent-primary";
  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-4">
      <fieldset className="flex flex-col gap-3">
        <legend className="mb-2 text-sm font-medium text-foreground">{s.legend}</legend>
        <label className="flex min-h-11 items-center gap-3 text-sm text-foreground">
          <input type="checkbox" name="provider" value="google" defaultChecked={google} className={box} />
          {s.google}
        </label>
        {/* Microsoft is offered only where the provider exists (#othsg: dismissed 2026-12-03, because the only route to an
            Entra tenant converts to a paid subscription). Where it does not, the shelter's stored choice is carried
            unchanged in a hidden field, so pressing Save cannot quietly turn null ("every button") into an explicit
            Google-only list and lose a provider added later. */}
        {azureAvailable ? (
          <label className="flex min-h-11 items-center gap-3 text-sm text-foreground">
            <input type="checkbox" name="provider" value="azure" defaultChecked={azure} className={box} />
            {s.microsoft}
          </label>
        ) : (
          azure && <input type="hidden" name="provider" value="azure" />
        )}
        <label className="flex min-h-11 items-center gap-3 text-sm text-foreground">
          <input type="checkbox" name="provider" value="email" defaultChecked={email} className={box} />
          {s.email}
        </label>
        <p className="text-xs text-muted">{emailAvailable ? s.emailHint : s.emailOff}</p>
      </fieldset>
      <button
        type="submit"
        disabled={pending}
        className="min-h-11 self-start rounded bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary-hover disabled:opacity-50"
      >
        {s.save}
      </button>
      {state && !state.ok && (
        <p role="alert" className="text-sm text-red-700 dark:text-red-400">
          {state.error}
        </p>
      )}
      {state?.ok && (
        <p role="status" className="text-sm text-foreground">
          {state.success}
        </p>
      )}
    </form>
  );
}
