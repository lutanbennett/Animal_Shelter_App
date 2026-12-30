import { Boxes } from "lucide-react";
import { ActionLink } from "@/components/ActionLink";
import type { Dictionary } from "@/lib/i18n/dictionaries/en";
import { canOpen, routeFor } from "@/lib/permissions/routes";
import type { Permissions } from "@/lib/permissions/can";

/** The way to the stock-and-buying hub from the pages it gathers, drawn for whoever opens the hub. */
export function StockBuyingLink({ perms, t }: { perms: Permissions | null; t: Dictionary }) {
  const route = routeFor("/stock-buying");
  if (!route || !canOpen(perms, route)) return null;
  return <ActionLink href={route.path} label={t.stockBuying.title} icon={Boxes} iconOnlyOnMobile={false} />;
}
