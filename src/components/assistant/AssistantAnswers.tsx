"use client";

import Link from "@/components/Link";
import { useI18n } from "@/lib/i18n/I18nProvider";
import { formatDate, formatDateTime } from "@/lib/format";
import { driveImageUrl } from "@/lib/google/drive-client";
import { placeName } from "@/lib/enclosures/names";
import { statusLabel } from "@/lib/i18n/enum-labels";
import { localLabel } from "@/lib/translations/labels";
import type { AssistantResident } from "@/lib/assistant/data";
import type {
  DueAnswer,
  CostAnswer,
  FindEnclosureAnswer,
  LookupAnswer,
  SummaryAnswer,
  WhereAnswer,
  WhoAnswer,
} from "@/app/assistant/lookups";
import { ReplyBubble } from "./AssistantMessages";
import { ResidentCandidates } from "./ResidentCandidates";

/**
 * The answers to the three questions that write nothing. No card, no
 * Confirm — a question gets an answer and a way to open what it is about.
 */

function Thumbnail({
  photoFileId,
  name,
}: {
  photoFileId: string | null;
  name: string;
}) {
  const { t } = useI18n();
  if (!photoFileId) {
    return (
      <div className="flex aspect-square w-full items-center justify-center rounded-md bg-surface-hover text-center text-xs text-muted">
        {t.enclosures.hub.noPhoto}
      </div>
    );
  }
  return (
    <img
      src={driveImageUrl(photoFileId, 400)}
      alt={name}
      className="aspect-square w-full rounded-md object-cover"
    />
  );
}

function ResidentTile({
  id,
  name,
  code,
  photoFileId,
}: {
  id: string;
  name: string;
  code: string;
  photoFileId: string | null;
}) {
  return (
    <Link
      href={`/residents/${id}`}
      className="flex w-32 flex-col gap-2 rounded-lg border border-border bg-background p-2 transition hover:bg-surface-hover"
    >
      <Thumbnail photoFileId={photoFileId} name={name} />
      <span className="truncate text-sm font-medium text-foreground">{name}</span>
      <span className="text-xs text-muted">{code}</span>
    </Link>
  );
}

function WhereBody({ answer }: { answer: WhereAnswer }) {
  const { t, locale } = useI18n();
  const a = t.assistant.lookups;
  const r = answer.resident;
  const displayName = r.thaiName ? `${r.name} (${r.thaiName})` : r.name;
  const where = placeName(locale, answer.enclosureName, answer.enclosureNameTh);
  const zone = placeName(locale, answer.zoneName, answer.zoneNameTh);

  return (
    <div className="flex flex-col gap-2">
      <p>
        {answer.fosterCarer
          ? answer.fosterCarer.name
            ? a.whereFostered(displayName, answer.fosterCarer.name)
            : a.whereFosteredNoCarer(displayName)
          : where
            ? a.whereAnswer(displayName, zone ? `${where} (${zone})` : where)
            : a.whereNowhere(displayName)}
      </p>
      {answer.status && !answer.fosterCarer && (
        <p className="text-muted">{a.whereStatus(statusLabel(t, answer.status))}</p>
      )}
      <div className="flex flex-wrap gap-2">
        <ResidentTile id={r.id} name={displayName} code={r.code} photoFileId={r.photoFileId} />
      </div>
      {answer.enclosureId && !answer.fosterCarer && (
        <Link
          href={`/enclosures/${answer.enclosureId}`}
          className="text-primary hover:underline"
        >
          {a.openEnclosure}
        </Link>
      )}
    </div>
  );
}

function WhoBody({ answer }: { answer: WhoAnswer }) {
  const { t, locale } = useI18n();
  const a = t.assistant.lookups;
  const where = placeName(locale, answer.enclosure.name, answer.enclosure.nameTh);

  return (
    <div className="flex flex-col gap-2">
      <p>
        {answer.residents.length === 0
          ? a.whoEmpty(where)
          : a.whoAnswer(where, answer.residents.length)}
      </p>
      {answer.residents.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {answer.residents.map((r) => (
            <ResidentTile
              key={r.id}
              id={r.id}
              name={r.thaiName ? `${r.name} (${r.thaiName})` : r.name}
              code={r.code}
              photoFileId={r.photoFileId}
            />
          ))}
        </div>
      )}
      <Link
        href={`/enclosures/${answer.enclosure.id}`}
        className="text-primary hover:underline"
      >
        {a.openEnclosure}
      </Link>
    </div>
  );
}

function DueBody({
  answer,
  residents,
}: {
  answer: DueAnswer;
  /** The rows the page loaded; the visits carry only a resident id. */
  residents: AssistantResident[];
}) {
  const { t, locale } = useI18n();
  const a = t.assistant.lookups;
  const nameOf = (id: string) => {
    const r = residents.find((x) => x.id === id);
    return r ? `${r.name} (${r.code})` : t.common.dash;
  };

  const nothing =
    answer.overdueVisits.length === 0 &&
    answer.visits.length === 0 &&
    answer.jobs.length === 0;

  return (
    <div className="flex flex-col gap-3">
      <p className="font-medium">{a.dueTitle(answer.days)}</p>
      {nothing && <p className="text-muted">{a.dueNothing}</p>}

      {answer.overdueVisits.length > 0 && (
        <div className="flex flex-col gap-1">
          <p className="text-xs font-medium uppercase tracking-wide text-warning">
            {a.dueOverdue}
          </p>
          <ul className="flex flex-col gap-1">
            {answer.overdueVisits.map((v) => (
              <li key={v.id}>
                <Link
                  href={`/residents/${v.residentId}`}
                  className="text-primary hover:underline"
                >
                  {nameOf(v.residentId)}
                </Link>{" "}
                — {formatDateTime(v.when, locale)}
                {v.clinicName ? ` · ${v.clinicName}` : ""}
                {v.reason ? ` · ${v.reason}` : ""}
              </li>
            ))}
          </ul>
        </div>
      )}

      {answer.visits.length > 0 && (
        <div className="flex flex-col gap-1">
          <p className="text-xs font-medium uppercase tracking-wide text-muted">
            {a.dueVisits}
          </p>
          <ul className="flex flex-col gap-1">
            {answer.visits.map((v) => (
              <li key={v.id}>
                <Link
                  href={`/residents/${v.residentId}`}
                  className="text-primary hover:underline"
                >
                  {nameOf(v.residentId)}
                </Link>{" "}
                — {formatDateTime(v.when, locale)}
                {v.clinicName ? ` · ${v.clinicName}` : ""}
                {v.reason ? ` · ${v.reason}` : ""}
              </li>
            ))}
          </ul>
        </div>
      )}

      {answer.jobs.length > 0 && (
        <div className="flex flex-col gap-1">
          <p className="text-xs font-medium uppercase tracking-wide text-muted">
            {a.dueJobs}
          </p>
          <ul className="flex flex-col gap-1">
            {answer.jobs.map((job) => {
              const where = placeName(locale, job.placeName, job.placeNameTh);
              return (
                <li key={job.id}>
                  <Link
                    href={`/maintenance/${job.id}`}
                    className="text-primary hover:underline"
                  >
                    {job.jobCode} · {job.title}
                  </Link>{" "}
                  — {formatDate(job.dueDate, locale)}
                  {where ? ` · ${where}` : ""}
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </div>
  );
}

/** "What does a pack cost on average?" — the sums are the server's; this only words them. */
function CostBody({ answer }: { answer: CostAnswer }) {
  const { t } = useI18n();
  const a = t.assistant.lookups;
  const s = answer.summary;
  if (s.purchases === 0) return <p className="font-medium">{a.costNone(answer.item, answer.months)}</p>;
  const kilos = (size: number) => (answer.unitsPerKilo ? size / answer.unitsPerKilo : null);
  return (
    <div className="flex flex-col gap-2">
      <p className="font-medium">{a.costTitle(answer.item)}</p>
      <ul className="flex flex-col gap-1">
        {s.packs.map((g) => {
          const kg = kilos(g.size);
          return (
            <li key={g.size}>{a.costPerPack(kg === null ? `${g.size} ${answer.unit}` : `${kg} kg`, g.average, g.purchases)}</li>
          );
        })}
        {answer.perKilo !== null && <li>{a.costPerKilo(answer.perKilo)}</li>}
      </ul>
      {answer.packKg !== null && s.packs.length === 0 && <p className="text-muted">{a.costNoSuchSize(answer.packKg)}</p>}
      <p className="text-muted">{a.costBasedOn(s.purchases, s.from ?? "", s.to ?? "")}</p>
      {s.leftOutOfPacks > 0 && <p className="text-muted">{a.costLeftOut(s.leftOutOfPacks)}</p>}
    </div>
  );
}

/** "Where is there room?" — the enclosures with places free, roomiest first. */
function FindEnclosureBody({ answer, canList }: { answer: FindEnclosureAnswer; canList: boolean }) {
  const { t, locale } = useI18n();
  const a = t.assistant.lookups;
  const zone = placeName(locale, answer.zoneName, answer.zoneNameTh);

  return (
    <div className="flex flex-col gap-2">
      <p className="font-medium">
        {answer.total === 0
          ? zone
            ? a.freeNoneInZone(zone, answer.places)
            : a.freeNone(answer.places)
          : zone
            ? a.freeTitleInZone(zone, answer.total)
            : a.freeTitle(answer.total)}
      </p>
      {answer.enclosures.length > 0 && (
        <ul className="flex flex-col gap-1">
          {answer.enclosures.map((e) => (
            <li key={e.id}>
              <Link href={`/enclosures/${e.id}`} className="text-primary hover:underline">
                {placeName(locale, e.name, e.nameTh)}
              </Link>{" "}
              — {a.freeSpaces(e.spacesFree, e.residentCount, e.capacity)}
              {!zone && e.zoneName ? ` · ${placeName(locale, e.zoneName, e.zoneNameTh)}` : ""}
            </li>
          ))}
        </ul>
      )}
      {answer.total > answer.enclosures.length && (
        <p className="text-muted">
          {a.freeMore(answer.total - answer.enclosures.length)}{" "}
          {canList && (
            <Link href="/enclosures" className="inline-flex min-h-11 items-center text-primary underline">{a.freeAll}</Link>
          )}
        </p>
      )}
      {answer.unknownCapacity > 0 && (
        <p className="text-muted">{a.freeUnknownCapacity(answer.unknownCapacity)}</p>
      )}
    </div>
  );
}

/**
 * "How is Panda doing?" — where they are, then each medical part this login
 * may read. A part it may not read is not drawn and not mentioned: the
 * server did not fetch it (lookups.ts), so there is nothing here to hide.
 */
function SummaryBody({ answer }: { answer: SummaryAnswer }) {
  const { t, locale } = useI18n();
  const a = t.assistant.lookups;
  const s = answer.sections;
  const rx = answer.prescriptions;
  const imm = answer.immunizations;

  return (
    <div className="flex flex-col gap-3">
      <WhereBody answer={answer.where} />

      {s.weight && (
        <p>
          {answer.weight
            ? a.summaryWeight(answer.weight.weightKg, formatDate(answer.weight.date, locale))
            : a.summaryNoWeight}
        </p>
      )}

      {s.prescriptions && (
        <div className="flex flex-col gap-1">
          <p className="text-xs font-medium uppercase tracking-wide text-muted">{a.summaryMedicines}</p>
          {rx.length === 0 ? (
            <p className="text-muted">{a.summaryNoMedicines}</p>
          ) : (
            <ul className="flex flex-col gap-1">
              {rx.map((r) => (
                <li key={r.id}>
                  {localLabel(locale, r.name, r.nameTh) || t.common.dash} —{" "}
                  {r.endDate
                    ? a.summaryCourse(formatDate(r.startDate, locale), formatDate(r.endDate, locale))
                    : a.summaryCourseOpen(formatDate(r.startDate, locale))}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      {s.visits && (
        <div className="flex flex-col gap-1">
          <p className="text-xs font-medium uppercase tracking-wide text-muted">{a.summaryVisits}</p>
          {!answer.nextVisit && !answer.lastVisit ? (
            <p className="text-muted">{a.summaryNoVisits}</p>
          ) : (
            <ul className="flex flex-col gap-1">
              {answer.nextVisit && (
                <li>
                  {a.summaryNextVisit(formatDateTime(answer.nextVisit.when, locale))}
                  {answer.nextVisit.clinicName ? ` · ${answer.nextVisit.clinicName}` : ""}
                  {answer.nextVisit.reason ? ` · ${answer.nextVisit.reason}` : ""}
                </li>
              )}
              {answer.lastVisit && (
                <li className="text-muted">
                  {a.summaryLastVisit(formatDateTime(answer.lastVisit.when, locale))}
                  {answer.lastVisit.clinicName ? ` · ${answer.lastVisit.clinicName}` : ""}
                </li>
              )}
            </ul>
          )}
        </div>
      )}

      {s.immunizations && (
        <div className="flex flex-col gap-1">
          <p className="text-xs font-medium uppercase tracking-wide text-muted">{a.summaryVaccines}</p>
          {imm.length === 0 ? (
            <p className="text-muted">{a.summaryNoVaccines}</p>
          ) : (
            <ul className="flex flex-col gap-1">
              {imm.map((r) => (
                <li key={r.id}>
                  {localLabel(locale, r.name ?? "", r.nameTh) || t.common.dash} — {formatDate(r.date, locale)}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}

export function AssistantAnswer({
  answer,
  residents,
  candidates = [],
  onPick,
  canListEnclosures = false,
}: {
  canListEnclosures?: boolean;
  /** Null while a name is still ambiguous: the picker is drawn in its place. */
  answer: LookupAnswer | null;
  residents: AssistantResident[];
  candidates?: string[];
  onPick?: (id: string) => void;
}) {
  if (!answer) {
    const several = candidates
      .map((id) => residents.find((r) => r.id === id))
      .filter((r): r is AssistantResident => !!r);
    return (
      <ReplyBubble>
        <ResidentCandidates candidates={several} onPick={onPick ?? (() => {})} />
      </ReplyBubble>
    );
  }
  return (
    <ReplyBubble>
      {answer.kind === "where" ? (
        <WhereBody answer={answer} />
      ) : answer.kind === "who" ? (
        <WhoBody answer={answer} />
      ) : answer.kind === "find-enclosure" ? (
        <FindEnclosureBody answer={answer} canList={canListEnclosures} />
      ) : answer.kind === "cost" ? (
        <CostBody answer={answer} />
      ) : answer.kind === "summary" ? (
        <SummaryBody answer={answer} />
      ) : (
        <DueBody answer={answer} residents={residents} />
      )}
    </ReplyBubble>
  );
}
