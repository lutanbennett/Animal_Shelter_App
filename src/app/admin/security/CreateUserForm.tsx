"use client";

import { useWriteForm } from "@/lib/use-write-form";
import { ACTION_ICONS } from "@/components/hub-icons";
import { ActionButton } from "@/components/ActionButton";
import { useI18n } from "@/lib/i18n/I18nProvider";
import { createUser } from "./actions";
import { MAX_NAME_LENGTH } from "@/lib/auth/user-name";
import { TemporaryPasswordNotice } from "@/components/TemporaryPasswordNotice";
import { roleOptionLabel, type RoleOption } from "./role-options";

/** `roles`: the live roles a login may be given, read from `roles` by the page (role-options.ts). */
export function CreateUserForm({ roles }: { roles: RoleOption[] }) {
  const [state, onSubmit, pending] = useWriteForm(createUser, undefined);
  const { t, locale } = useI18n();

  return (
    <form
      onSubmit={onSubmit}
      className="flex flex-wrap items-end gap-3 rounded border border-border bg-surface p-4"
    >
      <div className="flex flex-col gap-1">
        <label htmlFor="email" className="text-sm font-medium text-muted">
          {t.admin.security.createForm.email}
        </label>
        <input
          id="email"
          name="email"
          type="email"
          required
          autoComplete="off"
          className="w-64 rounded border border-border bg-background px-3 py-2 text-sm text-foreground outline-none focus:border-primary focus:ring-2 focus:ring-primary/40"
        />
      </div>
      <div className="flex flex-col gap-1">
        <label htmlFor="name" className="text-sm font-medium text-muted">
          {t.admin.security.createForm.name}
        </label>
        <input
          id="name"
          name="name"
          type="text"
          maxLength={MAX_NAME_LENGTH}
          autoComplete="off"
          placeholder={t.admin.security.createForm.namePlaceholder}
          className="w-48 rounded border border-border bg-background px-3 py-2 text-sm text-foreground outline-none focus:border-primary focus:ring-2 focus:ring-primary/40"
        />
      </div>
      <div className="flex flex-col gap-1">
        <label htmlFor="role" className="text-sm font-medium text-muted">
          {t.admin.security.createForm.role}
        </label>
        <select
          id="role"
          name="role"
          required
          defaultValue=""
          className="w-48 rounded border border-border bg-background px-3 py-2 text-sm text-foreground outline-none focus:border-primary focus:ring-2 focus:ring-primary/40"
        >
          <option value="" disabled>
            {t.admin.security.createForm.chooseRole}
          </option>
          {roles.map((r) => (
            <option key={r.key} value={r.key}>
              {roleOptionLabel(t, locale, r)}
            </option>
          ))}
        </select>
      </div>
      <ActionButton type="submit" variant="primary" icon={ACTION_ICONS.add} disabled={pending}>
        {pending ? t.common.creating : t.admin.security.createForm.createButton}
      </ActionButton>
      {state && !state.ok && (
        <p className="w-full text-sm text-danger">{state.error}</p>
      )}
      <p className="w-full text-xs text-muted">{t.admin.security.createForm.tempPasswordNote}</p>
      {state?.ok && (
        <>
          <p className="w-full text-sm text-success">{state.success}</p>
          {/* null when the address already had a login (#acreq t3): no password was made. */}
          {state.temporaryPassword && <TemporaryPasswordNotice email={state.email} password={state.temporaryPassword} />}
        </>
      )}
    </form>
  );
}
