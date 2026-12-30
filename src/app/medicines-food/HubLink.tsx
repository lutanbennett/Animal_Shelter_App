import { Pill } from "lucide-react";
import { ActionLink } from "@/components/ActionLink";
import type { Dictionary } from "@/lib/i18n/dictionaries/en";
import { canOpen, routeFor } from "@/lib/permissions/routes";
import type { Permissions } from "@/lib/permissions/can";

/** The way to the medicines-and-food hub from the pages it gathers, drawn for whoever opens the hub. */
export function MedicinesFoodLink({ perms, t }: { perms: Permissions; t: Dictionary }) {
  const route = routeFor("/medicines-food");
  if (!route || !canOpen(perms, route)) return null;
  return <ActionLink href={route.path} label={t.medicinesFood.open} icon={Pill} iconOnlyOnMobile={false} />;
}
