"use client";

import Link from "@/components/Link";
import { CopyTagLink } from "@/components/CopyTagLink";
import { ActionLink } from "@/components/ActionLink";
import { ACTION_ICONS, ENCLOSURE_ICONS } from "@/components/hub-icons";
import { driveImageUrl } from "@/lib/google/drive-client";
import { useI18n } from "@/lib/i18n/I18nProvider";
import { placeName } from "@/lib/enclosures/names";
import { formatDate } from "@/lib/format";
import type { MaintenanceJob } from "@/lib/maintenance/queries";
import {
  DUE_TONE,
  STATUS_TONE,
  dueState,
  maintenanceStatusLabel,
} from "@/lib/maintenance/status";
import { enclosureTagPath } from "@/lib/tags/links";
import { OccupancyIndicator } from "../OccupancyIndicator";
import { ZoneName } from "@/components/ZoneName";
import { labelIn, type Labels } from "@/lib/i18n/labels";

export type Enclosure = {
  id: string;
  name: string;
  labels: Labels;
  short_code: string;
  capacity: number | null;
  notes: string | null;
  zone_id: string;
  zone_name: string;
  zone_labels: Labels;
  zone_internal: boolean;
  zone_colour: string | null;
  isSystem: boolean;
};

export type EnclosureResident = {
  id: string;
  name: string;
  thai_name: string | null;
  resident_code: string;
  profile_photo_drive_file_id: string | null;
  /** Their current non-standard diets, by name; empty when on the standard (0087). */
  special_diets: string[];
  /** On a current prescription (the facility map's pill); false for a role that cannot read prescriptions. */
  on_medication: boolean;
  /** Whether this login may open the resident: a read of the whole record. Photo and name show either way. */
  openable: boolean;
};

function ResidentThumbnail({ resident }: { resident: EnclosureResident }) {
  const { t } = useI18n();
  const displayName = resident.thai_name
    ? `${resident.name} (${resident.thai_name})`
    : resident.name;

  const card = "flex flex-col gap-2 rounded-lg border border-border bg-surface p-2";
  const wrap = (children: React.ReactNode) =>
    resident.openable ? (
      <Link href={`/residents/${resident.id}`} className={`${card} transition hover:bg-surface-hover`}>
        {children}
      </Link>
    ) : (
      <div className={card}>{children}</div>
    );

  return wrap(
    <>
      {resident.profile_photo_drive_file_id ? (
        <img
          src={driveImageUrl(resident.profile_photo_drive_file_id, 400)}
          alt={displayName}
          className="aspect-square w-full rounded-md object-cover"
        />
      ) : (
        <div className="flex aspect-square w-full items-center justify-center rounded-md bg-surface-hover text-center text-xs text-muted">
          {t.enclosures.hub.noPhoto}
        </div>
      )}
      <div className="flex min-w-0 flex-col">
        <span className="truncate text-sm font-medium text-foreground">
          {displayName}
        </span>
        <span className="text-xs text-muted">{resident.resident_code}</span>
        {resident.special_diets.length > 0 && (
          <span
            title={t.enclosures.specialDietLabel}
            className="flex items-start gap-1 text-xs font-medium text-foreground"
          >
            <ENCLOSURE_ICONS.specialDiet aria-hidden="true" className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            <span>
              <span className="sr-only">{t.enclosures.specialDietLabel}: </span>
              {resident.special_diets.join(", ")}
            </span>
          </span>
        )}
        {resident.on_medication && (
          <span className="flex items-center gap-1 text-xs font-medium text-foreground">
            <ENCLOSURE_ICONS.medication aria-hidden="true" className="h-3.5 w-3.5 shrink-0" />
            {t.enclosures.map.medicationLabel}
          </span>
        )}
      </div>
    </>,
  );
}

/**
 * The pieces below are the enclosure page's own, exported so the facility map's details panel
 * (map/EnclosurePanel.tsx) shows an enclosure with them rather than a second layout of its own.
 */

/** Who is in the enclosure: photo, name, code, diets and medication, each opening the resident. */
export function EnclosureResidents({
  residents,
  compact = false,
}: {
  residents: EnclosureResident[];
  /** The map panel's narrower grid, and a smaller heading. */
  compact?: boolean;
}) {
  const { t } = useI18n();
  return (
    <section className="flex flex-col gap-4">
      <div className="flex items-center gap-2">
        <ENCLOSURE_ICONS.residents
          aria-hidden="true"
          className="h-5 w-5 text-muted"
        />
        {compact ? (
          <h4 className="text-base font-semibold text-foreground">
            {t.enclosures.hub.residentsHeading}
          </h4>
        ) : (
          <h2 className="text-lg font-semibold text-foreground">
            {t.enclosures.hub.residentsHeading}
          </h2>
        )}
        <span className="text-sm text-muted">({residents.length})</span>
      </div>
      {residents.length > 0 ? (
        <div className={`grid grid-cols-2 gap-3 sm:grid-cols-3 ${compact ? "lg:grid-cols-5" : "lg:grid-cols-4"}`}>
          {residents.map((resident) => (
            <ResidentThumbnail key={resident.id} resident={resident} />
          ))}
        </div>
      ) : (
        <p className="rounded border border-border px-4 py-6 text-center text-sm text-muted">
          {t.enclosures.hub.noResidents}
        </p>
      )}
    </section>
  );
}

export function EnclosureNotes({ notes }: { notes: string | null }) {
  const { t } = useI18n();
  return (
    <div className="rounded-lg border border-border bg-surface p-4">
      <h3 className="mb-2 text-sm font-medium text-muted">
        {t.enclosures.hub.notes}
      </h3>
      {notes ? (
        <p className="whitespace-pre-line text-sm text-foreground">
          {notes}
        </p>
      ) : (
        <p className="text-sm text-muted">{t.enclosures.hub.noNotes}</p>
      )}
    </div>
  );
}

/**
 * Maintenance: the open jobs for this enclosure, newest due first
 * (loadMaintenanceJobs orders by due date), with the rest on the
 * board filtered to this enclosure.
 */
export function EnclosureMaintenance({
  enclosureId,
  jobs,
  canWriteMaintenance,
  canOpenMaintenance = false,
}: {
  enclosureId: string;
  jobs: MaintenanceJob[];
  canWriteMaintenance: boolean;
  /** maintenance.jobs read: the job links (/maintenance asks it). Defaults to false. */
  canOpenMaintenance?: boolean;
}) {
  const { t, locale } = useI18n();
  const openJobs = jobs.filter((job) => job.status !== "Completed");
  return (
    <div className="flex flex-col gap-3 rounded-lg border border-border bg-surface p-4">
      <div className="flex items-center justify-between gap-2">
        <span className="flex items-center gap-2 text-sm font-medium text-foreground">
          <ENCLOSURE_ICONS.maintenance
            aria-hidden="true"
            className="h-5 w-5 shrink-0 text-muted md:h-4 md:w-4"
          />
          {t.enclosures.hub.maintenance}
        </span>
        <span
          className={`shrink-0 whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-medium ${
            openJobs.length > 0
              ? "bg-primary/15 text-primary"
              : "bg-surface-hover text-muted"
          }`}
        >
          {openJobs.length > 0
            ? t.enclosures.hub.maintenanceOpen(openJobs.length)
            : t.enclosures.hub.maintenanceNone}
        </span>
      </div>

      {openJobs.length > 0 ? (
        <ul className="flex flex-col gap-1.5">
          {openJobs.slice(0, 4).map((job) => {
            const due = dueState(job.due_date, job.status);
            return (
              <li key={job.id}>
                {canOpenMaintenance ? (
                  <Link
                    href={`/maintenance/${job.id}`}
                    className={`flex flex-col gap-0.5 rounded border border-l-4 border-border px-2 py-1.5 text-sm hover:bg-surface-hover ${DUE_TONE[due].card}`}
                  >
                    <span className="truncate font-medium text-foreground">{job.title}</span>
                    <span className="flex flex-wrap items-center gap-x-2 text-xs text-muted">
                      <span className={`flex items-center gap-1 ${STATUS_TONE[job.status].text}`}>
                        <span className={`h-2 w-2 rounded-full ${STATUS_TONE[job.status].dot}`} />
                        {maintenanceStatusLabel(t, job.status)}
                      </span>
                      {job.due_date && (
                        <span className={due !== "none" ? `rounded px-1 font-medium ${DUE_TONE[due].badge}` : ""}>
                          {formatDate(job.due_date, locale)}
                        </span>
                      )}
                    </span>
                  </Link>
                ) : (
                  <div className={`flex flex-col gap-0.5 rounded border border-l-4 border-border px-2 py-1.5 text-sm hover:bg-surface-hover ${DUE_TONE[due].card}`}>
                    <span className="truncate font-medium text-foreground">{job.title}</span>
                    <span className="flex flex-wrap items-center gap-x-2 text-xs text-muted">
                      <span className={`flex items-center gap-1 ${STATUS_TONE[job.status].text}`}>
                        <span className={`h-2 w-2 rounded-full ${STATUS_TONE[job.status].dot}`} />
                        {maintenanceStatusLabel(t, job.status)}
                      </span>
                      {job.due_date && (
                        <span className={due !== "none" ? `rounded px-1 font-medium ${DUE_TONE[due].badge}` : ""}>
                          {formatDate(job.due_date, locale)}
                        </span>
                      )}
                    </span>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      ) : canWriteMaintenance ? (
        // The sentence invites logging work, so only a login that is offered the Log button sees it.
        <span className="text-xs text-muted">
          {t.enclosures.hub.maintenanceDetail}
        </span>
      ) : null}

      <div className="flex flex-wrap items-center gap-3 text-xs font-medium">
        {canWriteMaintenance && (
          <ActionLink
            href={`/maintenance/new?enclosureId=${enclosureId}`}
            label={t.enclosures.hub.maintenanceLog}
            icon={ACTION_ICONS.add}
            variant="primary"
            iconOnlyOnMobile={false}
          />
        )}
        {canOpenMaintenance && (
          <Link
            href={`/maintenance?enclosure=${enclosureId}`}
            className="text-primary hover:underline"
          >
            {t.enclosures.hub.maintenanceViewAll}
            {jobs.length > 0 && ` (${jobs.length})`}
          </Link>
        )}
      </div>
    </div>
  );
}

export function EnclosureHub({
  enclosure,
  residents,
  canSeeResidents,
  canEditEnclosures,
  canWriteMaintenance,
  canOpenMaintenance = false,
  maintenanceJobs,
  tagOrigin,
  shareOrigin,
}: {
  enclosure: Enclosure;
  residents: EnclosureResident[];
  /** Whether this login reads any resident; when not, the occupancy and the resident list are left out rather than shown as nobody. */
  canSeeResidents: boolean;
  /** facility.enclosures at Edit: offers the Settings link to manage this enclosure. */
  canEditEnclosures: boolean;
  /** Staff/admin may log jobs; volunteers only see them. */
  canWriteMaintenance: boolean;
  /** maintenance.jobs read: the job links (/maintenance asks it). Defaults to false. */
  canOpenMaintenance?: boolean;
  maintenanceJobs: MaintenanceJob[];
  /** Origin for the QR-code link (src/lib/tags/origin.ts). */
  tagOrigin: string | null;
  shareOrigin: string | null;
}) {
  const { t, locale } = useI18n();

  return (
    <main className="flex flex-1 flex-col gap-6 p-6">
      <Link
        href={`/enclosures?zone=${enclosure.zone_id}`}
        className="inline-flex min-h-11 items-center text-sm text-muted hover:text-foreground md:min-h-0"
      >
        {t.enclosures.hub.backToEnclosures}
      </Link>

      <div className="flex flex-col gap-4 rounded-lg border border-border bg-surface p-5 md:flex-row md:items-start md:justify-between">
        <div className="flex min-w-0 flex-col gap-1">
          <div className="flex flex-wrap items-center gap-2">
            <ENCLOSURE_ICONS.enclosure
              aria-hidden="true"
              className="h-6 w-6 shrink-0 text-muted"
            />
            <h1 className="text-2xl font-semibold text-foreground">
              {placeName(locale, enclosure.name, labelIn(enclosure.labels, "name", locale))}
            </h1>
            {enclosure.isSystem && (
              <span className="rounded-full bg-surface-hover px-2 py-0.5 text-xs font-medium text-muted">
                {t.common.system}
              </span>
            )}
          </div>
          <p className="flex items-center gap-1 text-sm text-muted">
            <ENCLOSURE_ICONS.zone aria-hidden="true" className="h-4 w-4" />
            <ZoneName
              name={placeName(locale, enclosure.zone_name, labelIn(enclosure.zone_labels, "name", locale))}
              colour={enclosure.zone_colour}
            />
            {" · "}
            {enclosure.isSystem
              ? t.enclosures.hub.system
              : enclosure.zone_internal
                ? t.enclosures.hub.internal
                : t.enclosures.hub.external}
          </p>
          {canEditEnclosures && !enclosure.isSystem && (
            <ActionLink href="/admin/enclosures" label={t.enclosures.hub.manageInAdmin} icon={ACTION_ICONS.manage} iconOnlyOnMobile={false} />
          )}
          {/* The address for the QR code on the kennel door; status
              buckets have no door. */}
          {!enclosure.isSystem && (
            <div className="mt-2 w-full md:w-96">
              <CopyTagLink
                field
                path={enclosureTagPath(enclosure.short_code)}
                origin={tagOrigin}
                name={placeName(locale, enclosure.name, labelIn(enclosure.labels, "name", locale))}
                label={t.tagLinks.enclosureLabel}
              />
              {shareOrigin !== tagOrigin && (
                <div className="mt-2">
                  <CopyTagLink
                    field
                    path={enclosureTagPath(enclosure.short_code)}
                    origin={shareOrigin}
                    name={placeName(locale, enclosure.name, labelIn(enclosure.labels, "name", locale))}
                    label={t.tagLinks.shareLabel}
                  />
                </div>
              )}
            </div>
          )}
        </div>
        {canSeeResidents && (
          <div className="w-full md:w-64">
            <OccupancyIndicator
              count={residents.length}
              capacity={enclosure.capacity}
              size="lg"
            />
          </div>
        )}
      </div>

      <div className={`grid gap-6 ${canSeeResidents ? "md:grid-cols-[2fr_1fr]" : ""}`}>
        {canSeeResidents && <EnclosureResidents residents={residents} />}

        <aside className="flex flex-col gap-4">
          <EnclosureNotes notes={enclosure.notes} />

          {/* Lifecycle pseudo-enclosures (Hospital, Fostered, …) aren't
              physical, so they get no maintenance card. */}
          {!enclosure.isSystem && (
            <EnclosureMaintenance
              enclosureId={enclosure.id}
              jobs={maintenanceJobs}
              canWriteMaintenance={canWriteMaintenance}
              canOpenMaintenance={canOpenMaintenance}
            />
          )}
        </aside>
      </div>
    </main>
  );
}
