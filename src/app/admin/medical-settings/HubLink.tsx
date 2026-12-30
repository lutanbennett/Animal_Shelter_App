import { Stethoscope } from "lucide-react";
import { ActionLink } from "@/components/ActionLink";
import type { Dictionary } from "@/lib/i18n/dictionaries/en";

/** The way to Medical settings from the three pages it gathers. They ask the same activity, so whoever is on them opens it. */
export function MedicalSettingsLink({ t }: { t: Dictionary }) {
  return <ActionLink href="/admin/medical-settings" label={t.medicalSettings.open} icon={Stethoscope} iconOnlyOnMobile={false} />;
}
