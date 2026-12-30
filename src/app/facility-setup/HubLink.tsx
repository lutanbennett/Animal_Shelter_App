import { Warehouse } from "lucide-react";
import { ActionLink } from "@/components/ActionLink";
import type { Dictionary } from "@/lib/i18n/dictionaries/en";
import { canOpen, routeFor } from "@/lib/permissions/routes";
import type { Permissions } from "@/lib/permissions/can";

/** The way to the facility set-up hub from the pages it gathers, drawn for whoever opens the hub. */
export function FacilitySetupLink({ perms, t }: { perms: Permissions; t: Dictionary }) {
  const route = routeFor("/facility-setup");
  if (!route || !canOpen(perms, route)) return null;
  return <ActionLink href={route.path} label={t.facilitySetup.title} icon={Warehouse} iconOnlyOnMobile={false} />;
}
