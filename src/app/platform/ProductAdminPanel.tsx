"use client";

import { shelterDayOf } from "@/lib/format";
import Link from "@/components/Link";
import { useEffect, useState, useTransition } from "react";
import { DateInput } from "@/components/DateInput";
import { isoToDmy } from "@/lib/date-input";
import { ActionButton } from "@/components/ActionButton";
import { lineLink } from "@/lib/site/content";
import { TemporaryPasswordNotice } from "@/components/TemporaryPasswordNotice";
import { ACTION_ICONS } from "@/components/hub-icons";
import { StoragePie } from "./StoragePie";
import { ShelterAccess } from "./ShelterAccess";
import { LanguagesForm, type LanguagesRow } from "./LanguagesForm";
import { RegionForm, type RegionRow, type CountryRow } from "./RegionForm";
import { useI18n } from "@/lib/i18n/I18nProvider";
import { useWriteCall } from "@/lib/use-write-form";
import {
  addProductAdmin,
  createShelter,
  createShelterFromEnquiry,
  setEnquiryStatus,
  createShelterAdminRole,
  linkShelterAdmin,
  createShelterAdminLogin,
  loginExists,
  mapShelterHost,
  setShelterSite,
  clearShelterGoogle,
  showAllSignInButtons,
  checkShelterHost,
  checkShelterHosts,
  type HostAnswer,
  removeProductAdmin,
  seedShelterDefaults,
  setShelterAccountHolder,
  setShelterArchived,
  setShelterTrial,
  setShelterPaidUntil,
  retireTrialShelter,
  countTrialSampleWipe,
  wipeTrialSample,
  countShelterRemoval,
  removeShelter,
  requestShelterExport,
  listShelterExportRequests,
  type ExportRequestRow,
  makeShelterExportLink,
  makeTrialShelter,
  convertTrialShelter,
  setShelterKey as renameShelterKey,
  setShelterNames,
  setShelterPrimaryHost,
  setShelterReceipts,
  setShelterPlatformStorage,
  setShelterStorageAllocation,
  unmapShelterHost,
  setShelterHostAttach,
} from "./actions";

type Status = "not_started" | "incomplete" | "connected" | "dead";
/**
 * The account holder's LINE, Messenger and WhatsApp as links, built here from the raw ids stored on the shelter (0464). A blank id draws
 * nothing. LINE reuses lineLink(); Messenger is m.me/<id>; WhatsApp is wa.me/<digits>, which needs the country code.
 */
function HolderMessagingLinks({ row }: { row: Pick<ShelterRow, "account_holder_line" | "account_holder_messenger" | "account_holder_whatsapp"> }) {
  const line = lineLink(row.account_holder_line);
  const messenger = row.account_holder_messenger?.trim().replace(/^https?:\/\/(www\.)?m\.me\//i, "").replace(/^@/, "");
  const wa = row.account_holder_whatsapp?.replace(/\D/g, "");
  const items: { key: string; label: string; href: string }[] = [];
  if (line) items.push({ key: "line", label: `LINE: ${line.label}`, href: line.href });
  if (messenger) items.push({ key: "messenger", label: `Messenger: ${messenger}`, href: `https://m.me/${encodeURIComponent(messenger)}` });
  if (wa) items.push({ key: "whatsapp", label: `WhatsApp: ${row.account_holder_whatsapp?.trim()}`, href: `https://wa.me/${wa}` });
  if (items.length === 0) return null;
  return (
    <ul className="flex flex-wrap gap-x-4 gap-y-1 text-sm">
      {items.map((i) => (
        <li key={i.key}>
          <a href={i.href} target="_blank" rel="noopener noreferrer" className="text-link underline">
            {i.label}
          </a>
        </li>
      ))}
    </ul>
  );
}

export type ShelterRow = {
  id: string;
  key: string;
  name: string;
  created_at: string;
  hosts: string[] | null;
  has_host: boolean;
  has_admin_role: boolean;
  has_admin_login: boolean;
  has_receipts: boolean;
  has_defaults: boolean;
  has_site_content: boolean;
  drive_status: Status;
  calendar_status: Status;
  display_name: string | null;
  short_name: string | null;
  primary_host: string | null;
  account_holder_name: string | null;
  account_holder_email: string | null;
  account_holder_phone: string | null;
  account_holder_location: string | null;
  account_holder_line?: string | null;
  account_holder_messenger?: string | null;
  account_holder_whatsapp?: string | null;
  enquiry_id: string | null;
  archived_at: string | null;
  public_site: string | null;
  // 0449: the addresses whose attach_to_worker flag is set (marked for the next deploy). Absent on a database before 0449.
  attached_hosts?: string[] | null;
  // 0451 (#sndpt): a trial sandpit and its soft end date. Marks only; decides nothing about access. Absent before 0451.
  is_trial?: boolean | null;
  trial_started_at?: string | null;
  trial_ends_at?: string | null;
  // 0641 (#pdunt): read beside the shelters by product_admin_shelter_paid_until() and merged in the page. Blank is null. Decides nothing.
  paid_until?: string | null;
  // 0460 (#rcptn): the stored receipt series and what is printed on receipts, so the receipts form can be
  // prefilled and send the series back unchanged. Absent on a database before 0460.
  receipt_series?: string | null;
  receipt_issuers?: Partial<Record<"TH" | "US", ReceiptIssuer>> | null;
  // 0462 (#rcpsx): true while a series is set and nothing has been issued under it, so the letters may still be
  // corrected. The database decides; absent (a database before 0462) reads as not correctable.
  receipt_series_correctable?: boolean | null;
};
/** 0496/0497 (#shqta): product_admin_storage(). on_platform is the console's own tickbox; the allocation applies only when it is ticked. */
export type StorageRow = { shelter_id: string; on_platform: boolean; allocation_bytes: number; used_bytes: number; added_30d_bytes: number; counted_at: string | null };
type ReceiptIssuer = { name?: string; addressLines?: string[]; registrationLines?: string[]; statementLines?: string[] };
// What the receipts form starts from: the stored values (setShelterReceipts writes the same block under TH and US).
function storedReceipts(s: ShelterRow) {
  const b = s.receipt_issuers?.TH ?? s.receipt_issuers?.US;
  return { series: s.receipt_series ?? "", name: b?.name ?? "", address: (b?.addressLines ?? []).join("\n") };
}
export type EnquiryRow = {
  id: string;
  created_at: string;
  shelter_name: string;
  contact_name: string;
  email: string;
  phone: string | null;
  location: string | null;
  message: string | null;
  status: "new" | "contacted" | "created" | "declined";
  status_note: string | null;
  status_at: string | null;
  wants_trial?: boolean | null;
};
export type PersonRow = { kind: string; shelterId: string | null; userId: string; email: string | null };
/** The database check's state, shared by every shelter (null when it was not run). */
export type SystemState = "ok" | "warn" | "fail" | "off" | null;

type StepKey = "host" | "role" | "login" | "receipts" | "defaults" | "trial";
type CardState = "closed" | "broken" | "setup" | "unchecked" | "ready";
/** What the console knows about a shelter's website: it answered, it did not, the check is running, or no check has finished. */
type SiteAnswer = "yes" | "no" | "checking" | "unknown";
type TabKey = "summary" | "setup" | "connections" | "website" | "contact" | "receipts" | "access" | "close";
/** red = not done, amber = waiting on someone else, green = done, grey = recorded but not measured (Lutan, 2026-11-23). */
type TabTone = "red" | "amber" | "green" | "grey" | "none";

/**
 * Whether the website step is really done (#hsttk): an address is recorded AND it answered when the console probed it. A row alone proves
 * nothing (the address is written the moment it is typed), and an address not yet probed counts as not done, never as done.
 */
export function websiteLive(s: ShelterRow, site: SiteAnswer): boolean {
  return s.has_host && site === "yes";
}

/** An address is recorded but no check has an answer for it: nothing the shelter is missing, only something the console does not know. */
function websiteUnchecked(s: ShelterRow, site: SiteAnswer): boolean {
  return s.has_host && (site === "checking" || site === "unknown");
}

/** Every required step except the website's answer. */
const otherStepsDone = (s: ShelterRow) => s.has_admin_role && s.has_admin_login && s.has_receipts && s.has_defaults;

/**
 * What each settings tab shows beside its name. Measured from what is read, never assumed: the Website tab is green only when the address
 * answered the probe (#hsttk); an address that is recorded but silent or not yet probed is grey. Always a shape as well as a colour.
 */
export function tabTone(s: ShelterRow, key: TabKey, site: SiteAnswer = "unknown"): TabTone {
  switch (key) {
    case "setup":
      if (!otherStepsDone(s)) return "red";
      return websiteLive(s, site) ? "green" : websiteUnchecked(s, site) ? "grey" : "red";
    case "connections":
      if (s.drive_status === "dead" || s.calendar_status === "dead") return "red";
      return s.drive_status === "connected" && s.calendar_status === "connected" ? "green" : "amber";
    case "website":
      return !s.has_host ? "red" : websiteLive(s, site) ? "green" : "grey";
    case "receipts":
      return s.has_receipts ? "green" : "red";
    case "contact":
      return s.account_holder_name && s.display_name && s.short_name ? "green" : "red";
    default:
      return "none";
  }
}

/**
 * The card states, first match wins (docs/decisions/2026-11-20-shelter-state-schema.md). Derived from what is already read: no column.
 * A website that does not answer keeps the shelter in "setup", never "broken": a shelter mid-setup is not broken (#hsttk).
 * A website nobody has checked is "unchecked", never "setup": otherwise a finished shelter reads as unfinished whenever the check cannot run.
 */
export function cardState(s: ShelterRow, site: SiteAnswer = "unknown"): CardState {
  if (s.archived_at) return "closed";
  if (s.drive_status === "dead" || s.calendar_status === "dead") return "broken";
  if (!otherStepsDone(s)) return "setup";
  return websiteLive(s, site) ? "ready" : websiteUnchecked(s, site) ? "unchecked" : "setup";
}

/** The website: the primary address, else the first address (offered as "make this the website"), else none. */
function websiteOf(s: ShelterRow): { host: string | null; isPrimary: boolean } {
  if (s.primary_host) return { host: s.primary_host, isPrimary: true };
  return { host: s.hosts?.[0] ?? null, isPrimary: false };
}

const siteRank = { open: 0, locked: 1, off: 2 } as const;
const input = "min-h-11 rounded border border-border bg-background px-3 md:min-h-9";

/**
 * The shelters and the product administrators (#shmgt, #padui, #pacon), on the platform front door (#pltfd).
 * The landing is one card per shelter: its name, its website, its account holder and its state. Everything else is behind the card.
 * Every answer is drawn BESIDE the control that caused it, under its own key (#msgtp): one shared slot sat two screens above the buttons
 * and made working saves look broken.
 * Controls that act are drawn only when the database would accept them (aal2, 0411): at aal1 one notice at the top sends the person
 * to the step-up. The gate is is_product_admin() plus aal2, not a card (Lutan, 2026-11-18); no role is checked here.
 */
export function ProductAdminPanel({
  enquiries,
  shelters,
  regions,
  countries,
  languages,
  storage,
  people,
  myShelters,
  selfId,
  canWrite,
  stepUpPath,
  systemDatabase,
  consoleHost,
  siteFloor,
}: {
  enquiries: EnquiryRow[];
  shelters: ShelterRow[];
  regions: RegionRow[];
  countries: CountryRow[];
  languages: LanguagesRow[];
  storage: StorageRow[];
  people: PersonRow[];
  /**
   * The shelters THIS login holds a role at (#cjnav), from my_shelters(). The front door no longer offers the
   * chooser to a console holder, so this is the only place that says which shelters are the person's own.
   * NOT has_admin_role / has_admin_login on ShelterRow: those are facts about the SHELTER - whether it has an
   * Admin role and whether anybody holds it - and wiring the badge to either would mark every properly set-up
   * shelter as the reader's own.
   */
  myShelters: { id: string; canOpen: boolean }[];
  selfId: string;
  canWrite: boolean;
  stepUpPath: string;
  systemDatabase: SystemState;
  /** This console's own address (PLATFORM_HOST): never offered a Remove. */
  consoleHost: string | null;
  /** The deployment-wide PUBLIC_SITE floor: it wins when more closed than a shelter's own setting (#wbopn). */
  siteFloor: "open" | "locked" | "off";
}) {
  const { t } = useI18n();
  const p = t.admin.productAdmin;
  const call = useWriteCall();
  const [pending, startTransition] = useTransition();
  const [openId, setOpenId] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [shelterKey, setShelterKey] = useState("");
  const [shelterName, setShelterName] = useState("");
  const [hostDrafts, setHostDrafts] = useState<Record<string, string>>({});
  const [emailDrafts, setEmailDrafts] = useState<Record<string, string>>({});
  const [found, setFound] = useState<Record<string, boolean | null>>({});
  const [receiptDrafts, setReceiptDrafts] = useState<Record<string, Partial<{ series: string; name: string; address: string }>>>({});
  const [holderDrafts, setHolderDrafts] = useState<Record<string, { name: string; email: string; phone: string; location: string; line: string; messenger: string; whatsapp: string }>>({});
  const [adminEmail, setAdminEmail] = useState("");
  const [newLogin, setNewLogin] = useState<{ email: string; password: string } | null>(null);
  // One slot PER control, keyed by what was pressed, so two actions can never overwrite each other's answer.
  const [msgs, setMsgs] = useState<Record<string, { ok: boolean; text: string }>>({});
  const [noteDrafts, setNoteDrafts] = useState<Record<string, string>>({});
  const [fromDrafts, setFromDrafts] = useState<Record<string, { key: string; name: string }>>({});
  const [trialDrafts, setTrialDrafts] = useState<Record<string, string>>({});
  // A week from when the console opened: worked out once, not on every draw (render must be pure).
  const [weekOut] = useState(() => new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10));
  const [paidDrafts, setPaidDrafts] = useState<Record<string, string>>({});
  const [keyDrafts, setKeyDrafts] = useState<Record<string, string>>({});
  const [nameDrafts, setNameDrafts] =useState<Record<string, { full: string; short: string }>>({});
  const [tab, setTab] = useState<TabKey>("summary");
  const [storageDrafts, setStorageDrafts] = useState<Record<string, string>>({});
  // Closed shelters stay in the data (Reopen lives on their card) but are hidden by default (#tstrm).
  const [showClosed, setShowClosed] = useState(false);

  const [answers, setAnswers] = useState<Record<string, HostAnswer | "checking">>({});
  const [probing, setProbing] = useState(true);
  /** Does the shelter's website answer? "unknown" when no check has finished: a step is never ticked on a guess, nor called missing on one. */
  const siteOf = (s: ShelterRow): SiteAnswer => {
    const h = websiteOf(s).host;
    const a = h ? answers[h] : undefined;
    if (a === "checking" || (!a && probing)) return "checking";
    return !a ? "unknown" : a.answers ? "yes" : "no";
  };
  /** The next thing to do: an address the console could not check is not something the shelter is missing. */
  const nextOf = (s: ShelterRow) => stepsOf(s).find((x) => !x.done && !x.optional && !(x.key === "host" && websiteUnchecked(s, siteOf(s))));
  // One probe for every website, AFTER the page has drawn, so the list never waits on it (#hsttk).
  useEffect(() => {
    const hosts = shelters.filter((s) => !s.archived_at).map((s) => websiteOf(s).host).filter((h): h is string => !!h);
    if (hosts.length === 0) return;
    let gone = false;
    checkShelterHosts(hosts)
      .then((r) => {
        if (!gone && r.ok) setAnswers((a) => ({ ...a, ...r.results }));
      })
      .catch(() => undefined) // The call itself was lost: the card says "Website not checked".
      .finally(() => {
        if (!gone) setProbing(false);
      });
    return () => {
      gone = true;
    };
  }, [shelters]);
  const say = (key: string, ok: boolean, text: string) => setMsgs((m) => ({ ...m, [key]: { ok, text } }));
  const note = (key: string) =>
    msgs[key] ? (
      <p role="status" className={`text-sm ${msgs[key].ok ? "text-success" : "text-danger"}`}>
        {msgs[key].text}
      </p>
    ) : null;
  const nameDraft = (s: ShelterRow) => nameDrafts[s.id] ?? { full: s.display_name ?? s.name, short: s.short_name ?? "" };
  const holderDraft = (s: ShelterRow) =>
    holderDrafts[s.id] ?? {
      name: s.account_holder_name ?? "",
      email: s.account_holder_email ?? "",
      phone: s.account_holder_phone ?? "",
      location: s.account_holder_location ?? "",
      line: s.account_holder_line ?? "",
      messenger: s.account_holder_messenger ?? "",
      whatsapp: s.account_holder_whatsapp ?? "",
    };
  const setReceiptDraft = (id: string, patch: Partial<{ series: string; name: string; address: string }>) =>
    setReceiptDrafts((d) => ({ ...d, [id]: { ...d[id], ...patch } }));
  const admins = people.filter((x) => x.kind === "product_admin");
  const emailOf = (shelterId: string) => people.find((x) => x.kind === "shelter_admin" && x.shelterId === shelterId)?.email ?? p.noEmail;

  const lookup = (shelterId: string) => {
    const v = (emailDrafts[shelterId] ?? "").trim();
    if (!v) return setFound((f) => ({ ...f, [shelterId]: null }));
    startTransition(async () => {
      const r = await loginExists(v);
      setFound((f) => ({ ...f, [shelterId]: r.ok ? (r.exists ?? false) : null }));
      if (!r.ok) say(`login:${shelterId}`, false, r.error ?? "");
    });
  };

  const closedCount = shelters.filter((s) => s.archived_at).length;
  const stateWords: Record<CardState, string> = { closed: p.stateClosed, broken: p.stateBroken, setup: p.stateSetup, unchecked: p.stateUnchecked, ready: p.stateReady };
  const stateTone: Record<CardState, string> = {
    closed: "border-border bg-surface text-muted",
    broken: "border-danger text-danger",
    setup: "border-border bg-surface text-foreground",
    unchecked: "border-border bg-surface text-muted",
    ready: "border-success text-success",
  };
  const badge = (st: CardState, site: SiteAnswer) => (
    <span className={`rounded-full border px-2 py-0.5 text-xs font-medium ${stateTone[st]}`}>{st === "unchecked" && site === "checking" ? p.hostChecking : stateWords[st]}</span>
  );

  const stepsOf = (s: ShelterRow): { key: StepKey; done: boolean; label: string; optional?: boolean }[] => [
    { key: "host", done: websiteLive(s, siteOf(s)), label: p.stepHost },
    { key: "role", done: s.has_admin_role, label: p.stepAdminRole },
    { key: "login", done: s.has_admin_login, label: p.stepAdminLogin },
    { key: "receipts", done: s.has_receipts, label: p.stepReceipts },
    { key: "defaults", done: s.has_defaults, label: p.stepDefaults },
    // Optional: most shelters are real customers and never trials, so this step is listed but never counts as unfinished (#trltb).
    { key: "trial", done: !!s.is_trial, label: p.stepTrial, optional: true },
  ];

  /** Archive or reopen. Closing asks first, in plain words; reopening is harmless so it just does it. */
  const setArchived = (s: ShelterRow, archived: boolean) => {
    if (archived && !window.confirm(p.closeConfirm(s.name))) return;
    startTransition(async () => {
      const r = await call((id) => setShelterArchived(s.id, archived, id));
      say(`archive:${s.id}`, r.ok, r.ok ? (archived ? p.closed : p.reopened) : (r.error ?? ""));
    });
  };

  /** #sg4lz: clear a closed shelter's stored Google connection. Asks first. Offered only on a closed shelter, the only kind the function accepts. */
  const clearGoogle = (s: ShelterRow) => {
    if (!window.confirm(p.googleConfirm(s.name))) return;
    startTransition(async () => {
      const r = await call((id) => clearShelterGoogle(s.id, id));
      say(`google:${s.id}`, r.ok, r.ok ? p.googleCleared(r.cleared) : (r.error ?? ""));
    });
  };

  /** Removing a closed shelter (#noscr, scripts/remove-shelter.mjs --clear). Press one counts and changes nothing; press two removes only if that same number still goes. */
  const [removeCounts, setRemoveCounts] = useState<Record<string, number | null>>({});
  const countRemoval = (s: ShelterRow) => {
    startTransition(async () => {
      setRemoveCounts((c) => ({ ...c, [s.id]: null }));
      const r = await countShelterRemoval(s.id);
      if (!r.ok) return say(`remove:${s.id}`, false, r.error ?? "");
      setRemoveCounts((c) => ({ ...c, [s.id]: r.removed }));
      say(`remove:${s.id}`, true, p.removeCounted(r.removed, Object.entries(r.byTable).map(([t, n]) => `${t} ${n}`).join(", ")));
    });
  };
  const removeThis = (s: ShelterRow) => {
    const n = removeCounts[s.id];
    if (n == null) return;
    const typed = window.prompt(p.removeTyped, "");
    if (typed === null || typed.trim() !== s.key) return;
    if (!window.confirm(p.shelterRemoveConfirm(s.name, n))) return;
    startTransition(async () => {
      const r = await call((id) => removeShelter(s.id, n, id));
      setRemoveCounts((c) => ({ ...c, [s.id]: null })); // a number is good for one press, whatever happened
      say(`remove:${s.id}`, r.ok, r.ok ? p.removeDone(r.removed) : (r.error ?? ""));
    });
  };
  const removePress = (s: ShelterRow) =>
    canWrite && (
      <div className="flex flex-col gap-2 border-t border-border pt-3">
        <h4 className="text-sm font-semibold text-foreground">{p.removeTitle}</h4>
        <p className="max-w-prose text-xs text-muted">{p.removeNote}</p>
        <div className="flex flex-wrap items-end gap-3">
          <ActionButton icon={ACTION_ICONS.edit} variant="secondary" compact disabled={pending} onClick={() => countRemoval(s)}>
            {p.removeCount}
          </ActionButton>
          {removeCounts[s.id] != null && (
            <ActionButton icon={ACTION_ICONS.delete} variant="danger" compact disabled={pending} onClick={() => removeThis(s)}>
              {p.removeButton(removeCounts[s.id] as number)}
            </ActionButton>
          )}
        </div>
        {note(`remove:${s.id}`)}
      </div>
    );

  /** The press itself, drawn on a closed shelter only (its card under Show closed, and its settings right after Close). */
  const googleClear = (s: ShelterRow) =>
    canWrite && (
      <div className="flex flex-col gap-2 border-t border-border pt-3">
        <h4 className="text-sm font-semibold text-foreground">{p.googleTitle}</h4>
        <p className="max-w-prose text-xs text-muted">{p.googleNote}</p>
        <div>
          <ActionButton icon={ACTION_ICONS.delete} variant="danger" compact disabled={pending} onClick={() => clearGoogle(s)}>
            {p.googleButton}
          </ActionButton>
        </div>
        {note(`google:${s.id}`)}
      </div>
    );

  /** Set, change or clear (null) the paid-until date (#pdunt). The draft is dropped on success so the box shows what was stored. */
  const savePaid = (s: ShelterRow, day: string | null) => {
    startTransition(async () => {
      const r = await call((id) => setShelterPaidUntil(s.id, day, id));
      say(`paid:${s.id}`, r.ok, r.ok ? (day ? p.paidUntilSaved : p.paidUntilCleared) : (r.error ?? ""));
      if (r.ok) setPaidDrafts((d) => { const n = { ...d }; delete n[s.id]; return n; });
    });
  };
  const paidRow = (s: ShelterRow) => (
    <div className="flex flex-wrap gap-x-2 text-sm">
      <dt className="text-muted">{p.paidUntilLabel}</dt>
      <dd className="text-foreground">{s.paid_until ? isoToDmy(s.paid_until) : "—"}</dd>
    </div>
  );

  /** The trial's end date as a calendar day: the saved one, else a week from today (his "7 day" trial). */
  const trialDay = (s: ShelterRow) =>
    trialDrafts[s.id] ?? (s.trial_ends_at ? s.trial_ends_at.slice(0, 10) : weekOut);
  /** Mark a trial or move its end date (#sndpt). */
  const setTrial = (s: ShelterRow) => {
    startTransition(async () => {
      const r = await call((id) => setShelterTrial(s.id, true, trialDay(s), id));
      say(`trial:${s.id}`, r.ok, r.ok ? (s.is_trial ? p.trialSaved : p.trialStarted) : (r.error ?? ""));
    });
  };
  /** Convert: the trial becomes a live shelter and a replacement sandpit is made in the same press (answer (c)). Asks first. */
  const convertTrial = (s: ShelterRow) => {
    if (!window.confirm(p.trialStopConfirm(s.name))) return;
    const typed = window.prompt(p.trialKeyPrompt, s.key);
    if (typed === null) return;
    startTransition(async () => {
      const r = await call((id) => convertTrialShelter(s.id, typed.trim() === s.key ? "" : typed, id));
      say(`trial:${s.id}`, r.ok, r.ok ? p.trialStopped(r.key, r.host, r.attached, r.attachNote) : (r.error ?? ""));
    });
  };
  /** Retire: the sandpit is archived (nothing deleted) and a fresh one takes its address (answer (a)). Asks first. */
  const retireTrial = (s: ShelterRow) => {
    if (!window.confirm(p.trialRetireConfirm(s.name))) return;
    startTransition(async () => {
      const r = await call((id) => retireTrialShelter(s.id, id));
      if (!r.ok) return say(`trial:${s.id}`, false, r.error ?? "");
      // The retired card closes, so its note would never be seen: open the fresh sandpit on this tab and say it there.
      setOpenId(r.id);
      setTab("close");
      say(`trial:${r.id}`, true, p.trialRetired(r.key));
    });
  };
  /** The sample wipe, press one: count only, nothing changes. Press two (below) deletes only if this same number still goes (#noscr). */
  const [wipeCounts, setWipeCounts] = useState<Record<string, number | null>>({});
  const countWipe = (s: ShelterRow) => {
    startTransition(async () => {
      setWipeCounts((c) => ({ ...c, [s.id]: null }));
      const r = await countTrialSampleWipe(s.id);
      if (!r.ok) return say(`trial:${s.id}`, false, r.error ?? "");
      setWipeCounts((c) => ({ ...c, [s.id]: r.removed }));
      const tables = Object.entries(r.byTable).map(([t, n]) => `${t} ${n}`).join(", ");
      say(`trial:${s.id}`, true, p.trialWipeCounted(r.removed, tables, s.key));
    });
  };
  const wipeSample = (s: ShelterRow) => {
    const n = wipeCounts[s.id];
    if (n == null || !window.confirm(p.trialWipeConfirm(s.name, n))) return;
    startTransition(async () => {
      const r = await call((id) => wipeTrialSample(s.id, n, id));
      setWipeCounts((c) => ({ ...c, [s.id]: null })); // a number is good for one press, whatever happened
      say(`trial:${s.id}`, r.ok, r.ok ? p.trialWipeDone(r.removed) : (r.error ?? ""));
    });
  };
  /** Asking for a shelter's export (#noscr): the Pi job performs it, so this only writes the request and shows how earlier ones went. */
  const [exportRows, setExportRows] = useState<Record<string, ExportRequestRow[]>>({});
  const checkExports = (s: ShelterRow) => {
    startTransition(async () => {
      const r = await listShelterExportRequests(s.id);
      if (!r.ok) return say(`export:${s.id}`, false, r.error ?? "");
      setExportRows((c) => ({ ...c, [s.id]: r.rows }));
    });
  };
  const [exportLinks, setExportLinks] = useState<Record<string, string>>({});
  const askExport = (s: ShelterRow) => {
    startTransition(async () => {
      const r = await call((id) => requestShelterExport(s.id, id));
      say(`export:${s.id}`, r.ok, r.ok ? p.exportAsked : (r.error ?? ""));
      if (r.ok) checkExports(s);
    });
  };
  const makeLink = (s: ShelterRow, exportId: string) => {
    startTransition(async () => {
      const r = await makeShelterExportLink(exportId);
      if (!r.ok) return say(`export:${s.id}`, false, r.error ?? "");
      setExportLinks((c) => ({ ...c, [exportId]: new URL(r.url, window.location.origin).toString() }));
    });
  };
  // #cjnav. A plain yes: the card already says separately whether the shelter has an address and whether it is
  // closed, so repeating either here would duplicate what is on screen. The chooser's three states exist because
  // it links through the handoff, which refuses a closed shelter or one with no address; this card's own link is
  // the shelter's plain address, which refuses nobody, so there is nothing for a third state to warn about.
  const mineBadge = (s: ShelterRow) => {
    const mine = myShelters.find((m) => m.id === s.id);
    if (!mine) return null;
    // Straight in, one press: the same handoff the chooser uses (#cjnav, #sgnwf step 4), so an admin who
    // already signed in here does not sign in again at the shelter's own address. Pointing at it from this
    // page widens nothing - handoff_mint() refuses a login that holds no role at the shelter, whoever asks.
    if (mine.canOpen)
      return (
        <a href={`/platform/handoff?shelter=${encodeURIComponent(s.id)}`} className="rounded-full border border-success px-2 py-0.5 text-xs font-medium text-success underline">
          {p.signInHere}
        </a>
      );
    // Held, but the handoff would refuse it: archived, or no primary address to send anyone to. Say that it
    // is yours without offering a door that bounces. The card already shows WHY, so it is not repeated.
    return <span className="rounded-full border border-success px-2 py-0.5 text-xs font-medium text-success">{p.youHaveAccess}</span>;
  };

  const trialBadge = (s: ShelterRow) =>
    s.is_trial ? (
      <span className="rounded-full border border-warning px-2 py-0.5 text-xs font-medium text-warning">{p.trialBadge((s.trial_ends_at ?? "").slice(0, 10))}</span>
    ) : null;

  const stepUpNotice = (
    <p className="max-w-prose rounded-lg border border-border bg-surface p-3 text-sm text-foreground">
      {p.readOnlyTop} {p.stepUp}{" "}
      <Link href={stepUpPath} className="font-medium underline">
        {p.stepUpLink}
      </Link>
    </p>
  );

  const open = shelters.find((x) => x.id === openId) ?? null;

  /* ------------------------------------------------------------------- an enquiry (a stranger's free text: drawn as text only, never as markup) */
  const newEnquiries = enquiries.filter((x) => x.status === "new").length;
  const enquiryCard = (x: EnquiryRow) => {
    const q = p.enquiries;
    const statusWords = { new: q.statusNew, contacted: q.statusContacted, created: q.statusCreated, declined: q.statusDeclined };
    const isOpen = x.status === "new" || x.status === "contacted";
    const made = shelters.find((s) => s.enquiry_id === x.id);
    const fd = fromDrafts[x.id] ?? { key: "", name: x.shelter_name };
    const rows: [string, string | null][] = [
      [q.from, x.contact_name],
      [q.email, x.email],
      [q.phone, x.phone],
      [q.location, x.location],
      [q.arrived, x.created_at.slice(0, 16).replace("T", " ")],
    ];
    return (
      <article key={x.id} className="flex flex-col gap-2 rounded-lg border border-border p-4">
        <header className="flex flex-wrap items-start justify-between gap-2">
          <h3 className="text-base font-semibold text-foreground">{x.shelter_name}</h3>
          <span className="flex flex-wrap gap-1">
            {x.wants_trial && <span className="rounded-full border border-warning px-2 py-0.5 text-xs font-medium text-warning">{q.wantsTrial}</span>}
            <span className="rounded-full border border-border bg-surface px-2 py-0.5 text-xs font-medium text-foreground">{statusWords[x.status]}</span>
          </span>
        </header>
        <dl className="flex flex-col gap-1 text-sm">
          {rows
            .filter(([, v]) => v)
            .map(([k, v]) => (
              <div key={k} className="flex flex-wrap gap-x-2">
                <dt className="text-muted">{k}</dt>
                <dd className="break-all text-foreground">{v}</dd>
              </div>
            ))}
          {x.message && (
            <div className="flex flex-col">
              <dt className="text-muted">{q.message}</dt>
              <dd className="whitespace-pre-wrap break-words text-foreground">{x.message}</dd>
            </div>
          )}
        </dl>
        {x.status_note && <p className="text-xs text-muted">{x.status_note}</p>}
        {made && <p className="text-sm text-success">{made.name}</p>}
        {canWrite && isOpen && (
          <div className="flex flex-col gap-2 border-t border-border pt-2">
            <label className="flex max-w-xl flex-col gap-1 text-sm">
              {q.note}
              <input value={noteDrafts[x.id] ?? ""} maxLength={2000} onChange={(e) => setNoteDrafts((d) => ({ ...d, [x.id]: e.target.value }))} className={input} autoComplete="off" />
            </label>
            <div className="flex flex-wrap gap-3">
              {x.status === "new" && (
                <div className="flex flex-col gap-1">
                  <ActionButton
                    icon={ACTION_ICONS.edit}
                    variant="secondary"
                    compact
                    disabled={pending}
                    onClick={() =>
                      startTransition(async () => {
                        const r = await call((id) => setEnquiryStatus(x.id, "contacted", noteDrafts[x.id] ?? "", id));
                        say(`enq-contacted:${x.id}`, r.ok, r.ok ? q.contacted : (r.error ?? ""));
                      })
                    }
                  >
                    {q.markContacted}
                  </ActionButton>
                  {note(`enq-contacted:${x.id}`)}
                </div>
              )}
              <div className="flex flex-col gap-1">
                <ActionButton
                  icon={ACTION_ICONS.delete}
                  variant="danger"
                  compact
                  disabled={pending}
                  onClick={() => {
                    if (!window.confirm(q.declineConfirm(x.shelter_name))) return;
                    startTransition(async () => {
                      const r = await call((id) => setEnquiryStatus(x.id, "declined", noteDrafts[x.id] ?? "", id));
                      say(`enq-declined:${x.id}`, r.ok, r.ok ? q.declined : (r.error ?? ""));
                    });
                  }}
                >
                  {q.markDeclined}
                </ActionButton>
                {note(`enq-declined:${x.id}`)}
              </div>
            </div>
            <form
              className="flex max-w-xl flex-col gap-2 border-t border-border pt-2"
              onSubmit={(ev) => {
                ev.preventDefault();
                startTransition(async () => {
                  const r = await call((id) => createShelterFromEnquiry(x.id, fd.key, fd.name, id));
                  say(`enq-create:${x.id}`, r.ok, r.ok ? `${q.createdShelter} ${q.carried(r.carried)}` : (r.error ?? ""));
                  if (r.ok) setFromDrafts((d) => ({ ...d, [x.id]: { key: "", name: fd.name } }));
                });
              }}
            >
              <h4 className="text-sm font-semibold text-foreground">{q.createFrom}</h4>
              <label className="flex flex-col gap-1 text-sm">
                {q.keyLabel}
                <input value={fd.key} onChange={(e) => setFromDrafts((d) => ({ ...d, [x.id]: { ...fd, key: e.target.value } }))} className={`${input} font-mono`} autoComplete="off" spellCheck={false} />
              </label>
              <span className="max-w-prose text-xs text-muted">
                {q.keyHelp} {p.createHelp}
              </span>
              <label className="flex flex-col gap-1 text-sm">
                {q.nameLabel}
                <input value={fd.name} onChange={(e) => setFromDrafts((d) => ({ ...d, [x.id]: { ...fd, name: e.target.value } }))} className={input} autoComplete="off" />
              </label>
              <div>
                <ActionButton icon={ACTION_ICONS.add} variant="primary" compact type="submit" disabled={pending || fd.key.trim() === "" || fd.name.trim() === ""}>
                  {q.createButton}
                </ActionButton>
              </div>
              {note(`enq-create:${x.id}`)}
            </form>
          </div>
        )}
      </article>
    );
  };

  const pie = (s: ShelterRow) => <StoragePie store={storage.find((r) => r.shelter_id === s.id)} driveStatus={s.drive_status} w={p.shelterStatus.storageWords} />;

  /* ----------------------------------------------------------------------------------------------- landing: one card per shelter */
  const card = (s: ShelterRow) => {
    const st = cardState(s, siteOf(s));
    const w = websiteOf(s);
    const nextStep = nextOf(s);
    const holder = [s.account_holder_name, s.account_holder_phone].filter(Boolean).join(" · ");
    return (
      <article key={s.id} className="flex flex-col gap-2 rounded-lg border border-border p-4">
        <header className="flex flex-wrap items-start justify-between gap-2">
          <h3 className="text-base font-semibold text-foreground">{s.name}</h3>
          <span className="flex flex-wrap gap-1">
            {mineBadge(s)}
            {trialBadge(s)}
            {badge(st, siteOf(s))}
          </span>
        </header>
        {st === "closed" ? (
          <>
            <p className="text-sm text-muted">{p.closedCardNote}</p>
            <dl>{paidRow(s)}</dl>
            {pie(s)}
            {canWrite && (
              <div>
                <ActionButton icon={ACTION_ICONS.add} variant="primary" compact disabled={pending} onClick={() => setArchived(s, false)}>
                  {p.reopenButton}
                </ActionButton>
              </div>
            )}
            {note(`archive:${s.id}`)}
            {googleClear(s)}
            {removePress(s)}
          </>
        ) : (
          <>
            {st === "broken" && (
              <p className="text-sm font-medium text-danger">
                {s.drive_status === "dead" ? p.brokenDrive : p.brokenCalendar}
              </p>
            )}
            {st === "setup" && nextStep && (
              <p className="text-sm font-semibold text-foreground">
                → {p.nextStep}: {nextStep.label}
              </p>
            )}
            <dl className="flex flex-col gap-1 text-sm">
              <div className="flex flex-wrap gap-x-2">
                <dt className="text-muted">{p.websiteLabel}</dt>
                <dd className="break-all text-foreground">
                  {w.host ? (
                    <>
                      <a href={`https://${w.host}`} target="_blank" rel="noreferrer" className="underline">
                        {w.host} · {p.visitSite}
                      </a>
                      {s.has_host && siteOf(s) === "unknown" && <span className="ml-2 text-xs text-muted">{p.hostNotChecked}</span>}
                      {s.has_host && (answers[w.host] || probing) && (
                        <span className={`ml-2 text-xs ${!answers[w.host] || answers[w.host] === "checking" ? "text-muted" : (answers[w.host] as HostAnswer).answers ? "text-success" : "text-danger"}`}>
                          {!answers[w.host] || answers[w.host] === "checking"
                            ? p.hostChecking
                            : (answers[w.host] as HostAnswer).answers
                              ? `✓ ${p.hostAnswers}`
                              : `✗ ${p.hostSilent}`}
                        </span>
                      )}
                    </>
                  ) : (
                    p.websiteNone
                  )}
                </dd>
              </div>
              <div className="flex flex-wrap gap-x-2">
                <dt className="text-muted">{p.accountHolderLabel}</dt>
                <dd className="text-foreground">{holder || p.noAccountHolder}</dd>
              </div>
              {paidRow(s)}
            </dl>
            {pie(s)}
            <div>
              <ActionButton icon={ACTION_ICONS.edit} variant="primary" compact onClick={() => {
                  setTab("summary");
                  setOpenId(s.id);
                }}>
                {p.openSettings}
              </ActionButton>
            </div>
          </>
        )}
      </article>
    );
  };

  /* ----------------------------------------------------------------------------------------- behind the card: one shelter's settings */
  const settings = (s: ShelterRow) => {
    const st = cardState(s, siteOf(s));
    const steps = stepsOf(s);
    const next = nextOf(s)?.key ?? null;
    const draft = emailDrafts[s.id] ?? "";
    const w = websiteOf(s);
    const hd = holderDraft(s);
    const requiredSteps = steps.filter((x) => !x.optional);
    const doneCount = requiredSteps.filter((x) => x.done).length;
    const ownSite = (s.public_site ?? "locked") as keyof typeof siteRank;
    const floorHolds = siteRank[siteFloor] > siteRank[ownSite];
    const ownWords = ownSite === "off" ? p.healthSiteOff : ownSite === "locked" ? p.healthSiteLocked : p.healthSiteOpen;
    // Both facts, not one: the shelter's own setting and what visitors really get (#wbopn). The row mark is NOT touched: a shelter set right is not faulty.
    const siteWords = floorHolds ? p.healthSiteHeld(ownWords, p.siteState[siteFloor]) : ownWords;
    const statusTone = (x: Status) => (x === "connected" ? "text-success" : x === "dead" ? "text-danger" : x === "incomplete" ? "text-warning" : "text-muted");
    const sysWords = systemDatabase === "ok" ? p.healthOk : systemDatabase === "warn" ? p.healthWarn : systemDatabase === "fail" ? p.healthFail : p.healthUnknown;
    const sysTone = systemDatabase === "ok" ? "text-success" : systemDatabase === "warn" ? "text-warning" : systemDatabase === "fail" ? "text-danger" : "text-muted";
    const tabs = (["summary", "setup", "connections", "website", "contact", "receipts", "access", "close"] as TabKey[]).filter((k) => k !== "close" || canWrite);
    const tabLabel: Record<TabKey, string> = { summary: p.tabSummary, setup: p.tabSetup, connections: p.tabConnections, website: p.tabWebsite, contact: p.tabContact, receipts: p.tabReceipts, access: p.tabAccess, close: p.tabClose };
                    const receiptsForm = canWrite ? (() => {
                      // Drawn at all times (#rcptn) so the name and address on receipts can be corrected.
                      const stored = storedReceipts(s);
                      // The letters stay read-only over a stored series unless the database says nothing has been issued (0462).
                      const seriesFixed = stored.series !== "" && s.receipt_series_correctable !== true;
                      const seriesCorrectable = stored.series !== "" && !seriesFixed;
                      const rd = { ...stored, ...receiptDrafts[s.id], ...(seriesFixed ? { series: stored.series } : {}) };
                      return (
                      <form
                        className="flex max-w-xl flex-col gap-2"
                        onSubmit={(ev) => {
                          ev.preventDefault();
                          startTransition(async () => {
                            const r = await call((id) => setShelterReceipts(s.id, rd.series, rd.name, rd.address, id));
                            say(`receipts:${s.id}`, r.ok, r.ok ? p.receiptsSet : (r.error ?? ""));
                            if (r.ok) setReceiptDrafts((d) => { const n = { ...d }; delete n[s.id]; return n; });
                          });
                        }}
                      >
                        <span className="max-w-prose text-xs text-muted">{p.receiptsNote}</span>
                        {canWrite && (
                          <>
                            <label className="flex flex-col gap-1 text-sm">
                              {p.receiptsSeries}
                              <input value={rd.series} readOnly={seriesFixed} aria-readonly={seriesFixed} onChange={(e) => { if (!seriesFixed) setReceiptDraft(s.id, { series: e.target.value }); }} className={`${input} font-mono uppercase${seriesFixed ? " bg-muted/20 text-muted" : ""}`} autoComplete="off" spellCheck={false} />
                              {seriesFixed && <span className="text-xs text-muted">{p.receiptsSeriesFixed}</span>}
                              {seriesCorrectable && <span className="text-xs text-muted">{p.receiptsSeriesCorrectable}</span>}
                            </label>
                            <label className="flex flex-col gap-1 text-sm">
                              {p.receiptsName}
                              <input value={rd.name} onChange={(e) => setReceiptDraft(s.id, { name: e.target.value })} className={input} autoComplete="off" />
                            </label>
                            <label className="flex flex-col gap-1 text-sm">
                              {p.receiptsAddress}
                              <textarea rows={3} value={rd.address} onChange={(e) => setReceiptDraft(s.id, { address: e.target.value })} className="rounded border border-border bg-background px-3 py-2" />
                            </label>
                            <div>
                              <ActionButton
                                icon={ACTION_ICONS.add}
                                variant="primary"
                                compact
                                type="submit"
                                disabled={pending || !rd.series.trim() || !rd.name.trim() || !rd.address.trim()}
                              >
                                {p.setReceipts}
                              </ActionButton>
                            </div>
                          </>
                        )}
                        {note(`receipts:${s.id}`)}
                      </form>
                      );
                    })() : null;
    const section = "flex flex-col gap-2 border-t border-border pt-4";
    const store = storage.find((r) => r.shelter_id === s.id);
    const gb = (bytes: number) => (bytes / 1024 ** 3).toFixed(2);
    const allocationDraft = storageDrafts[s.id] ?? (store ? String(Math.round((store.allocation_bytes / 1024 ** 3) * 100) / 100) : "");
    const h4 = "text-sm font-semibold text-foreground";

    return (
      <div className="flex flex-col gap-5">
        <div>
          <button type="button" onClick={() => setOpenId(null)} className="min-h-11 text-sm font-medium text-primary underline md:min-h-9">
            {p.allShelters}
          </button>
        </div>
        <header className="flex flex-wrap items-center gap-3">
          <h2 className="text-xl font-semibold text-foreground">{s.name}</h2>
          {mineBadge(s)}
          {trialBadge(s)}
          {badge(st, siteOf(s))}
          <span className="text-xs text-muted">
            <span className="font-mono">{s.key}</span> · {p.shelterCreated} {s.created_at.slice(0, 10)}
          </span>
        </header>

        {st !== "closed" && (
          <div role="tablist" aria-label={p.tabsLabel} className="flex flex-wrap gap-2 border-b border-border pb-2">
            {tabs.map((k) => {
              const tone = tabTone(s, k, siteOf(s));
              const mark = { red: "✕", amber: "◐", green: "✓", grey: "○", none: "" }[tone];
              const words = { red: p.tabNeeds, amber: p.tabWaiting, green: p.tabDone, grey: p.tabUnchecked, none: "" }[tone];
              const color = { red: "text-danger", amber: "text-warning", green: "text-success", grey: "text-muted", none: "" }[tone];
              const broken = k === "connections" && tone === "red";
              return (
                <button
                  key={k}
                  type="button"
                  role="tab"
                  aria-selected={tab === k}
                  title={broken ? p.tabBroken : words}
                  onClick={() => setTab(k)}
                  className={`min-h-11 rounded border px-3 text-sm md:min-h-9 ${tab === k ? "border-primary font-semibold text-foreground" : "border-border text-muted"}`}
                >
                  {tabLabel[k]}
                  {mark && (
                    <span className={`ml-1.5 ${color}`} aria-label={broken ? p.tabBroken : words}>
                      {mark}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        )}

        {st === "closed" ? (
          <section className="flex flex-col gap-2">
            <p className="max-w-prose text-sm text-muted">{p.closedCardNote}</p>
            {canWrite && (
              <div>
                <ActionButton icon={ACTION_ICONS.add} variant="primary" compact disabled={pending} onClick={() => setArchived(s, false)}>
                  {p.reopenButton}
                </ActionButton>
              </div>
            )}
            {note(`archive:${s.id}`)}
            {googleClear(s)}
            {removePress(s)}
          </section>
        ) : (
          <>
            {/* How it is doing: this shelter's own indicators first, then the system's, labelled as the system's. */}
            {tab === "summary" && (
            <section className="flex flex-col gap-2">
              <h3 className={h4}>{p.healthTitle}</h3>
              <p className="text-xs font-medium uppercase tracking-wide text-muted">{p.healthShelterPart}</p>
              <ul className="flex flex-col gap-1 text-sm">
                <li className={statusTone(s.drive_status)}>{{ not_started: p.driveNotStarted, incomplete: p.driveIncomplete, connected: p.driveConnected, dead: p.driveDead }[s.drive_status]}</li>
                <li className={statusTone(s.calendar_status)}>{{ not_started: p.calNotStarted, incomplete: p.calIncomplete, connected: p.calConnected, dead: p.calDead }[s.calendar_status]}</li>
                <li className="text-foreground">{siteWords}</li>
                <li className="text-foreground">{p.healthSetup(doneCount, requiredSteps.length)}</li>
              </ul>
              <p className="pt-1 text-xs font-medium uppercase tracking-wide text-muted">{p.healthSystemPart}</p>
              <ul className="flex flex-col gap-1 text-sm">
                <li className={sysTone}>
                  {p.healthDatabase}: {sysWords}
                </li>
              </ul>
            </section>
            )}

            {tab === "summary" && (
              <form
                className={`${section} max-w-xl`}
                onSubmit={(ev) => {
                  ev.preventDefault();
                  const day = paidDrafts[s.id] ?? s.paid_until ?? "";
                  if (day) savePaid(s, day);
                }}
              >
                <h3 className={h4}>{p.paidUntilLabel}</h3>
                <span className="max-w-prose text-xs text-muted">{p.paidUntilNote}</span>
                {canWrite ? (
                  <>
                    <label className="flex flex-col gap-1 text-sm">
                      {p.paidUntilLabel}
                      <DateInput key={s.id} value={paidDrafts[s.id] ?? s.paid_until ?? ""} onChange={(e) => setPaidDrafts((d) => ({ ...d, [s.id]: e.target.value }))} className={input} />
                    </label>
                    <div className="flex flex-wrap gap-2">
                      <ActionButton icon={ACTION_ICONS.edit} variant="primary" compact type="submit" disabled={pending || !(paidDrafts[s.id] ?? s.paid_until)}>
                        {p.paidUntilSave}
                      </ActionButton>
                      {s.paid_until && (
                        <ActionButton icon={ACTION_ICONS.delete} variant="secondary" compact disabled={pending} onClick={() => savePaid(s, null)}>
                          {p.paidUntilClear}
                        </ActionButton>
                      )}
                    </div>
                  </>
                ) : (
                  <dl>{paidRow(s)}</dl>
                )}
                {note(`paid:${s.id}`)}
              </form>
            )}

            {tab === "summary" && store && (
              <section className="flex flex-col gap-2 border-t border-border pt-4">
                <h3 className="text-sm font-semibold text-foreground">{p.storageTitle}</h3>
                <label className="flex min-h-11 items-center gap-2 text-sm md:min-h-9">
                  <input
                    type="checkbox"
                    checked={store.on_platform}
                    disabled={!canWrite || pending}
                    onChange={(e) => {
                      const on = e.target.checked;
                      startTransition(async () => {
                        const r = await call((id) => setShelterPlatformStorage(s.id, on, id));
                        say(`storage:${s.id}`, r.ok, r.ok ? p.storagePlatformSaved : (r.error ?? ""));
                      });
                    }}
                  />
                  {p.storagePlatform}
                </label>
                {store.on_platform && (
                <>
                <p className="text-sm">{p.storageUsage(gb(store.used_bytes), gb(store.added_30d_bytes))}</p>
                <p className="text-xs text-muted">{store.counted_at ? p.storageCounted(shelterDayOf(store.counted_at)) : p.storageNotCounted}</p>
                <p className="max-w-prose text-xs text-muted">{p.storageDrift}</p>
                <p className="max-w-prose text-xs text-muted">{p.storageNote}</p>
                {canWrite && (
                  <form
                    className="flex flex-wrap items-end gap-2"
                    onSubmit={(ev) => {
                      ev.preventDefault();
                      startTransition(async () => {
                        const r = await call((id) => setShelterStorageAllocation(s.id, Number(allocationDraft), id));
                        say(`storage:${s.id}`, r.ok, r.ok ? p.storageSaved : (r.error ?? ""));
                      });
                    }}
                  >
                    <label className="flex flex-col gap-1 text-sm">
                      {p.storageAllocation}
                      <input type="number" min="0.01" step="any" required value={allocationDraft} onChange={(e) => setStorageDrafts((d) => ({ ...d, [s.id]: e.target.value }))} className={input} />
                    </label>
                    <ActionButton icon={ACTION_ICONS.add} variant="secondary" compact type="submit" disabled={pending}>
                      {p.storageSave}
                    </ActionButton>
                  </form>
                )}
                </>
                )}
                {note(`storage:${s.id}`)}
              </section>
            )}

            {tab === "connections" && (
            <section className="flex flex-col gap-2">
              <h3 className={h4}>{p.connectionsTitle}</h3>
              <ul className="flex flex-col gap-1 text-sm">
                <li className={statusTone(s.drive_status)}>{{ not_started: p.driveNotStarted, incomplete: p.driveIncomplete, connected: p.driveConnected, dead: p.driveDead }[s.drive_status]}</li>
                <li className={statusTone(s.calendar_status)}>{{ not_started: p.calNotStarted, incomplete: p.calIncomplete, connected: p.calConnected, dead: p.calDead }[s.calendar_status]}</li>
              </ul>
              <p className="max-w-prose text-xs text-muted">{p.connectionsNote}</p>
            </section>
            )}

            {tab === "setup" && (
            <section className="flex flex-col gap-2">
              <h3 className={h4}>{p.setupTitle}</h3>
              <ol className="flex flex-col gap-2">
                {steps.map((x) => (
                  <li key={x.key} className="flex flex-col gap-1">
                    <span className={`text-sm ${x.done ? "text-success" : x.key === next ? "font-semibold text-foreground" : "text-muted"}`}>
                      {x.done ? "✓ " : x.key === next ? `→ ${p.nextStep}: ` : "○ "}
                      {x.label}
                      {x.optional && !x.done ? ` (${p.stepOptional})` : ""}
                      {x.key === "login" && x.done ? ` (${emailOf(s.id)})` : ""}
                    </span>
                    {x.key === "host" && !x.done && <span className="max-w-prose text-xs text-muted">{p.stepHostHelp}</span>}
                    {x.key === "role" && !x.done && canWrite && (
                      <div className="flex flex-col gap-1">
                        <div>
                          <ActionButton
                            icon={ACTION_ICONS.add}
                            variant="primary"
                            compact
                            disabled={pending}
                            onClick={() =>
                              startTransition(async () => {
                                const r = await call((id) => createShelterAdminRole(s.id, id));
                                say(`role:${s.id}`, r.ok, r.ok ? p.adminRoleGiven : (r.error ?? ""));
                              })
                            }
                          >
                            {p.giveAdminRole}
                          </ActionButton>
                        </div>
                        {note(`role:${s.id}`)}
                      </div>
                    )}
                    {x.key === "login" && !x.done && canWrite && s.has_admin_role && (
                      <form
                        className="flex flex-col gap-1"
                        onSubmit={(ev) => {
                          ev.preventDefault();
                          startTransition(async () => {
                            const r = await call((id) => linkShelterAdmin(s.id, draft, id));
                            say(`login:${s.id}`, r.ok, r.ok ? p.adminLinked : (r.error ?? ""));
                            if (r.ok) setEmailDrafts((d) => ({ ...d, [s.id]: "" }));
                          });
                        }}
                      >
                        <div className="flex flex-wrap items-center gap-2">
                          <input
                            type="email"
                            aria-label={p.linkAccountId}
                            placeholder={p.linkAccountId}
                            value={draft}
                            onChange={(e) => {
                              setEmailDrafts((d) => ({ ...d, [s.id]: e.target.value }));
                              setFound((f) => ({ ...f, [s.id]: null }));
                            }}
                            onBlur={() => lookup(s.id)}
                            className={input}
                            autoComplete="off"
                            spellCheck={false}
                          />
                          <ActionButton icon={ACTION_ICONS.add} variant="primary" compact type="submit" disabled={pending || draft.trim() === "" || found[s.id] === false}>
                            {p.linkAdmin}
                          </ActionButton>
                        </div>
                        {found[s.id] === false && (
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-sm text-danger">{p.errors.noLoginForAddress}</span>
                            <ActionButton
                              icon={ACTION_ICONS.add}
                              variant="secondary"
                              compact
                              type="button"
                              disabled={pending || draft.trim() === ""}
                              onClick={() =>
                                startTransition(async () => {
                                  const r = await call((id) => createShelterAdminLogin(s.id, draft, id));
                                  say(`login:${s.id}`, r.ok, r.ok ? p.loginCreated : (r.error ?? ""));
                                  if (r.ok) {
                                    setNewLogin({ email: r.email, password: r.temporaryPassword });
                                    setEmailDrafts((d) => ({ ...d, [s.id]: "" }));
                                    setFound((f) => ({ ...f, [s.id]: null }));
                                  }
                                })
                              }
                            >
                              {p.createLogin}
                            </ActionButton>
                          </div>
                        )}
                        {found[s.id] === false && <span className="max-w-prose text-xs text-muted">{p.createLoginHelp}</span>}
                        <span className="max-w-prose text-xs text-muted">{p.linkHelp}</span>
                        {note(`login:${s.id}`)}
                      </form>
                    )}
                    {x.key === "receipts" && (
                      <div>
                        <ActionButton icon={ACTION_ICONS.add} variant="secondary" compact type="button" onClick={() => setTab("receipts")}>
                          {p.receiptsOpen}
                        </ActionButton>
                      </div>
                    )}
                    {x.key === "trial" && canWrite && (
                      <div className="flex flex-col gap-1">
                        <span className="max-w-prose text-xs text-muted">{p.stepTrialHelp}</span>
                <div className="flex flex-wrap items-end gap-3">
                  <label className="flex flex-col gap-1 text-sm">
                    {p.trialEndsLabel}
                    <DateInput value={trialDay(s)} onChange={(e) => setTrialDrafts((d) => ({ ...d, [s.id]: e.target.value }))} className={input} />
                  </label>
                  <ActionButton icon={ACTION_ICONS.edit} variant="primary" compact disabled={pending} onClick={() => setTrial(s)}>
                    {s.is_trial ? p.trialSave : p.trialStart}
                  </ActionButton>
                        </div>
                        {note(`trial:${s.id}`)}
                      </div>
                    )}
                    {x.key === "defaults" && !x.done && canWrite && (
                      <div className="flex flex-col gap-1">
                        <div>
                          <ActionButton
                            icon={ACTION_ICONS.add}
                            variant="primary"
                            compact
                            disabled={pending}
                            onClick={() =>
                              startTransition(async () => {
                                const r = await call((id) => seedShelterDefaults(s.id, id));
                                say(`seed:${s.id}`, r.ok, r.ok ? p.seeded : (r.error ?? ""));
                              })
                            }
                          >
                            {p.seedDefaults}
                          </ActionButton>
                        </div>
                        {note(`seed:${s.id}`)}
                      </div>
                    )}
                  </li>
                ))}
              </ol>
              {!s.has_site_content && (
                <div className="flex flex-col gap-1">
                  <div className="flex flex-wrap items-center gap-2 text-sm text-warning">
                    <span>{p.siteContentMissing}</span>
                    {canWrite && (
                      <ActionButton
                        icon={ACTION_ICONS.add}
                        variant="primary"
                        compact
                        disabled={pending}
                        onClick={() =>
                          startTransition(async () => {
                            const r = await call((id) => seedShelterDefaults(s.id, id));
                            say(`seed-site:${s.id}`, r.ok, r.ok ? p.seeded : (r.error ?? ""));
                          })
                        }
                      >
                        {p.seedDefaults}
                      </ActionButton>
                    )}
                  </div>
                  {note(`seed-site:${s.id}`)}
                </div>
              )}
            </section>
            )}

            {tab === "website" && (
            <section className="flex flex-col gap-2">
              <div className="flex flex-col gap-2 pb-2">
                <h3 className={h4}>{p.siteTitle}</h3>
                <p className="text-sm text-foreground">{siteWords}</p>
                {floorHolds && <p className="max-w-prose text-xs text-warning">{p.siteFloorWins(p.siteState[siteFloor])}</p>}
                {canWrite && (
                  <div className="flex flex-wrap items-center gap-2">
                    {(["open", "locked", "off"] as const).filter((v) => v !== (s.public_site ?? "locked")).map((v) => (
                      <ActionButton
                        key={v}
                        icon={ACTION_ICONS.add}
                        variant={v === "open" ? "primary" : "secondary"}
                        compact
                        disabled={pending}
                        onClick={() =>
                          startTransition(async () => {
                            const r = await call((id) => setShelterSite(s.id, v, id));
                            say(`site:${s.id}`, r.ok, r.ok ? p.siteSet : (r.error ?? ""));
                          })
                        }
                      >
                        {p.siteAction[v]}
                      </ActionButton>
                    ))}
                  </div>
                )}
                {note(`site:${s.id}`)}
                <p className="max-w-prose text-xs text-muted">{p.siteHelp}</p>
              </div>
              <div className="flex flex-col gap-2 pb-2">
                <h3 className={h4}>{p.signInAllTitle}</h3>
                {canWrite && (
                  <div className="flex flex-wrap items-center gap-2">
                    <ActionButton
                      icon={ACTION_ICONS.add}
                      variant="secondary"
                      compact
                      disabled={pending}
                      onClick={() =>
                        startTransition(async () => {
                          const r = await call((id) => showAllSignInButtons(s.id, id));
                          say(`signin:${s.id}`, r.ok, r.ok ? p.signInAllSet : (r.error ?? ""));
                        })
                      }
                    >
                      {p.signInAllAction}
                    </ActionButton>
                  </div>
                )}
                {note(`signin:${s.id}`)}
                <p className="max-w-prose text-xs text-muted">{p.signInAllHelp}</p>
              </div>
              <h3 className={h4}>{p.addressesTitle}</h3>
              {s.hosts && s.hosts.length > 0 && <p className="text-xs text-muted">{p.websiteUnchecked}</p>}
              {s.hosts && s.hosts.length > 0 && <p className="max-w-prose text-xs text-muted">{p.hostOutstanding}</p>}
              <p className="max-w-prose text-xs text-muted">{p.addressesNote}</p>
              {canWrite && s.hosts && s.hosts.length > 0 && <p className="max-w-prose text-xs text-muted">{p.attachNote}</p>}
              {s.hosts && s.hosts.length > 0 ? (
                <ul className="flex flex-col gap-2 text-sm">
                  {s.hosts.map((h) => (
                    <li key={h} className="flex flex-col gap-1">
                      <span className="flex flex-wrap items-center gap-2 break-all">
                        <span className={h === w.host ? "font-semibold text-foreground" : "text-foreground"}>{h}</span>
                        {h === w.host && <span className="text-xs text-muted">({p.websiteLabel})</span>}
                        {canWrite && h !== s.primary_host && (
                          <ActionButton
                            icon={ACTION_ICONS.add}
                            variant="secondary"
                            compact
                            disabled={pending}
                            onClick={() =>
                              startTransition(async () => {
                                const r = await call((id) => setShelterPrimaryHost(s.id, h, id));
                                say(`primary:${s.id}`, r.ok, r.ok ? p.websiteMade : (r.error ?? ""));
                              })
                            }
                          >
                            {p.makeWebsite}
                          </ActionButton>
                        )}
                        {h !== consoleHost && (
                          <>
                            {answers[h] && answers[h] !== "checking" && (
                              <span className={`text-xs ${(answers[h] as HostAnswer).answers ? "text-success" : "text-danger"}`}>
                                {(answers[h] as HostAnswer).answers ? p.hostAnswers : p.hostSilent}
                              </span>
                            )}
                            <ActionButton
                              icon={ACTION_ICONS.add}
                              variant="secondary"
                              compact
                              disabled={pending || answers[h] === "checking"}
                              onClick={() => {
                                setAnswers((a) => ({ ...a, [h]: "checking" }));
                                startTransition(async () => {
                                  const r = await checkShelterHost(h);
                                  if (r.ok) setAnswers((a) => ({ ...a, [h]: { answers: r.answers, status: r.status } }));
                                  else {
                                    setAnswers((a) => { const n = { ...a }; delete n[h]; return n; });
                                    say(`host-check:${s.id}`, false, r.error ?? "");
                                  }
                                });
                              }}
                            >
                              {answers[h] === "checking" ? p.hostChecking : p.hostCheck}
                            </ActionButton>
                          </>
                        )}
                        {h === consoleHost && <span className="text-xs text-muted">({p.consoleAddress}. {p.consoleAddressNote})</span>}
                        {h !== consoleHost && s.attached_hosts?.includes(h) && (
                          <span className="text-xs text-muted">({p.attachMarkedBadge})</span>
                        )}
                        {canWrite && h !== consoleHost && !s.attached_hosts?.includes(h) && (
                            <ActionButton
                              icon={ACTION_ICONS.add}
                              variant="secondary"
                              compact
                              disabled={pending}
                              onClick={() =>
                                startTransition(async () => {
                                  const r = await call((id) => setShelterHostAttach(s.id, h, true, id));
                                  say(`host-attach:${s.id}`, r.ok, r.ok ? p.attachMarked(h) : (r.error ?? ""));
                                })
                              }
                            >
                              {p.attachHost}
                            </ActionButton>
                        )}
                        {canWrite && h !== consoleHost && s.attached_hosts?.includes(h) && (
                            <ActionButton
                              icon={ACTION_ICONS.delete}
                              variant="secondary"
                              compact
                              disabled={pending}
                              onClick={() =>
                                startTransition(async () => {
                                  const r = await call((id) => setShelterHostAttach(s.id, h, false, id));
                                  say(`host-attach:${s.id}`, r.ok, r.ok ? p.detachMarked(h) : (r.error ?? ""));
                                })
                              }
                            >
                              {p.detachHost}
                            </ActionButton>
                        )}
                        {canWrite && h !== consoleHost && (
                          <ActionButton
                            icon={ACTION_ICONS.delete}
                            variant="danger"
                            compact
                            disabled={pending}
                            onClick={() => {
                              if (!window.confirm(p.unmapConfirm(h))) return;
                              startTransition(async () => {
                                const r = await call((id) => unmapShelterHost(h, id));
                                say(`host-rm:${s.id}`, r.ok, r.ok ? p.unmapped : (r.error ?? ""));
                              });
                            }}
                          >
                            {p.unmapHost}
                          </ActionButton>
                        )}
                      </span>
                      {h !== consoleHost && s.attached_hosts?.includes(h) && answers[h] && answers[h] !== "checking" && !(answers[h] as HostAnswer).answers && (
                        <span className="max-w-prose text-xs text-muted">{p.attachMarkedSilent}</span>
                      )}
                    </li>
                  ))}
                </ul>
              ) : (
                <span className="text-sm text-muted">{p.noHosts}</span>
              )}
              {!s.primary_host && w.host && <p className="text-xs text-muted">{p.websiteFallbackNote}</p>}
              {note(`primary:${s.id}`)}
              {note(`host-rm:${s.id}`)}
              {note(`host-check:${s.id}`)}
              {note(`host-attach:${s.id}`)}
              {canWrite && (
                <form
                  className="flex flex-wrap items-center gap-2"
                  onSubmit={(ev) => {
                    ev.preventDefault();
                    startTransition(async () => {
                      const r = await call((id) => mapShelterHost(s.id, hostDrafts[s.id] ?? "", id));
                      say(`host-add:${s.id}`, r.ok, r.ok ? p.mapped : (r.error ?? ""));
                      if (r.ok) setHostDrafts((d) => ({ ...d, [s.id]: "" }));
                    });
                  }}
                >
                  <input aria-label={p.host} placeholder={p.host} value={hostDrafts[s.id] ?? ""} onChange={(e) => setHostDrafts((d) => ({ ...d, [s.id]: e.target.value }))} className={`${input} font-mono`} autoComplete="off" spellCheck={false} />
                  <ActionButton icon={ACTION_ICONS.add} variant="primary" compact type="submit" disabled={pending || (hostDrafts[s.id] ?? "").trim() === ""}>
                    {p.mapHost}
                  </ActionButton>
                </form>
              )}
              {note(`host-add:${s.id}`)}
              {canWrite && <p className="max-w-prose text-xs text-muted">{p.mapHelp}</p>}
            </section>
            )}

            {tab === "receipts" && (
              <section className="flex flex-col gap-2">
                <h3 className={h4}>{p.tabReceipts}</h3>
                {receiptsForm ?? <span className="max-w-prose text-sm text-muted">{p.receiptsNote}</span>}
              </section>
            )}
            {tab === "access" && <ShelterAccess shelterId={s.id} shelterName={s.display_name ?? s.name} canWrite={canWrite} />}
            {tab === "contact" && (
            <>
            <form
              className="flex max-w-xl flex-col gap-2"
              onSubmit={(ev) => {
                ev.preventDefault();
                startTransition(async () => {
                  const r = await call((id) => setShelterAccountHolder(s.id, hd.name, hd.email, hd.phone, hd.location, hd.line, hd.messenger, hd.whatsapp, id));
                  say(`holder:${s.id}`, r.ok, r.ok ? p.holderSaved : (r.error ?? ""));
                });
              }}
            >
              <h3 className={h4}>{p.accountHolderTitle}</h3>
              <span className="max-w-prose text-xs text-muted">{p.accountHolderNote}</span>
              {canWrite ? (
                <>
                  {(
                    [
                      ["name", p.holderName],
                      ["email", p.holderEmail],
                      ["phone", p.holderPhone],
                      ["location", p.holderLocation, null],
                      ["line", p.holderLine, p.holderLineHelp],
                      ["messenger", p.holderMessenger, p.holderMessengerHelp],
                      ["whatsapp", p.holderWhatsapp, p.holderWhatsappHelp],
                    ] as const
                  ).map(([k, label, help]) => (
                    <label key={k} className="flex flex-col gap-1 text-sm">
                      {label}
                      <input value={hd[k]} onChange={(e) => setHolderDrafts((d) => ({ ...d, [s.id]: { ...hd, [k]: e.target.value } }))} className={input} autoComplete="off" />
                      {help && <span className="text-xs text-muted">{help}</span>}
                    </label>
                  ))}
                  <div>
                    <ActionButton icon={ACTION_ICONS.add} variant="primary" compact type="submit" disabled={pending || !hd.name.trim()}>
                      {p.saveHolder}
                    </ActionButton>
                  </div>
                </>
              ) : (
                <p className="text-sm text-foreground">{[s.account_holder_name, s.account_holder_email, s.account_holder_phone, s.account_holder_location].filter(Boolean).join(" · ") || p.noAccountHolder}</p>
              )}
              {note(`holder:${s.id}`)}
              <HolderMessagingLinks row={s} />
            </form>

            {canWrite && (
              <form
                className={`${section} max-w-xl`}
                onSubmit={(ev) => {
                  ev.preventDefault();
                  startTransition(async () => {
                    const r = await call((id) => renameShelterKey(s.id, keyDrafts[s.id] ?? s.key, id));
                    say(`key:${s.id}`, r.ok, r.ok ? p.keySet : (r.error ?? ""));
                  });
                }}
              >
                <h3 className={h4}>{p.keyTitle}</h3>
                <span className="max-w-prose text-xs text-muted">{p.keyNote}</span>
                <input value={keyDrafts[s.id] ?? s.key} onChange={(e) => setKeyDrafts((d) => ({ ...d, [s.id]: e.target.value }))} maxLength={40} className={input} autoComplete="off" aria-label={p.keyTitle} />
                <div>
                  <ActionButton icon={ACTION_ICONS.add} variant="primary" compact type="submit" disabled={pending || !(keyDrafts[s.id] ?? s.key).trim() || (keyDrafts[s.id] ?? s.key).trim() === s.key}>
                    {p.keyButton}
                  </ActionButton>
                </div>
                {note(`key:${s.id}`)}
              </form>
            )}

            <form
              className={`${section} max-w-xl`}
              onSubmit={(ev) => {
                ev.preventDefault();
                const nd = nameDraft(s);
                startTransition(async () => {
                  const r = await call((id) => setShelterNames(s.id, nd.full, nd.short, id));
                  say(`names:${s.id}`, r.ok, r.ok ? p.namesSet : (r.error ?? ""));
                });
              }}
            >
              <h3 className={h4}>{p.namesTitle}</h3>
              <span className="max-w-prose text-xs text-muted">{p.namesNote}</span>
              {canWrite ? (
                <>
                  <label className="flex flex-col gap-1 text-sm">
                    {p.namesFull}
                    <input value={nameDraft(s).full} onChange={(e) => setNameDrafts((d) => ({ ...d, [s.id]: { ...nameDraft(s), full: e.target.value } }))} maxLength={120} className={input} autoComplete="off" />
                  </label>
                  <label className="flex flex-col gap-1 text-sm">
                    {p.namesShort}
                    <input value={nameDraft(s).short} onChange={(e) => setNameDrafts((d) => ({ ...d, [s.id]: { ...nameDraft(s), short: e.target.value } }))} maxLength={60} className={input} autoComplete="off" />
                  </label>
                  <div>
                    <ActionButton icon={ACTION_ICONS.add} variant="primary" compact type="submit" disabled={pending || !nameDraft(s).full.trim() || !nameDraft(s).short.trim()}>
                      {p.setNames}
                    </ActionButton>
                  </div>
                </>
              ) : (
                <p className="text-sm text-foreground">
                  {s.display_name ?? "—"} · {s.short_name ?? "—"}
                </p>
              )}
              {note(`names:${s.id}`)}
            </form>
            <RegionForm key={s.id} shelterId={s.id} region={regions.find((r) => r.shelter_id === s.id)} countries={countries} canWrite={canWrite} />
            <LanguagesForm key={`lang:${s.id}`} shelterId={s.id} row={languages.find((r) => r.shelter_id === s.id)} canWrite={canWrite} />
            </>
            )}

            {tab === "close" && canWrite && s.is_trial && !s.archived_at && (
              <section className="flex flex-col gap-2">
                <h3 className={h4}>{p.trialTitle}</h3>
                <p className="max-w-prose text-xs text-muted">{p.trialNote}</p>
                <p className="max-w-prose text-xs text-muted">{p.trialWipeNote}</p>
                <div className="flex flex-wrap items-end gap-3">
                  {s.is_trial && !s.archived_at && (
                    <>
                      <ActionButton icon={ACTION_ICONS.edit} variant="secondary" compact disabled={pending} onClick={() => convertTrial(s)}>
                        {p.trialStop}
                      </ActionButton>
                      <ActionButton icon={ACTION_ICONS.delete} variant="danger" compact disabled={pending} onClick={() => retireTrial(s)}>
                        {p.trialRetire}
                      </ActionButton>
                      <ActionButton icon={ACTION_ICONS.edit} variant="secondary" compact disabled={pending} onClick={() => countWipe(s)}>
                        {p.trialWipeCount}
                      </ActionButton>
                      {wipeCounts[s.id] != null && (
                        <ActionButton icon={ACTION_ICONS.delete} variant="danger" compact disabled={pending} onClick={() => wipeSample(s)}>
                          {p.trialWipeButton(wipeCounts[s.id] as number)}
                        </ActionButton>
                      )}
                    </>
                  )}
                </div>
                {note(`trial:${s.id}`)}
              </section>
            )}
            {tab === "close" && canWrite && (
              <section className="flex flex-col gap-2">
                <h3 className={h4}>{p.exportTitle}</h3>
                <p className="max-w-prose text-xs text-muted">{p.exportNote}</p>
                <div className="flex flex-wrap items-end gap-3">
                  <ActionButton icon={ACTION_ICONS.edit} variant="secondary" compact disabled={pending} onClick={() => askExport(s)}>
                    {p.exportAsk}
                  </ActionButton>
                  <ActionButton icon={ACTION_ICONS.edit} variant="secondary" compact disabled={pending} onClick={() => checkExports(s)}>
                    {p.exportCheck}
                  </ActionButton>
                </div>
                {exportRows[s.id] && (
                  <ul className="flex max-w-prose flex-col gap-1 text-xs text-muted">
                    {exportRows[s.id].length === 0 && <li>{p.exportNone}</li>}
                    {exportRows[s.id].map((x) => {
                      const live = x.status === "done" && x.plain && !x.purged_at && !!x.expires_at && new Date(x.expires_at) > new Date();
                      const state = x.status === "pending" ? p.exportState.pending
                        : x.status === "claimed" ? p.exportState.claimed
                        : x.status === "failed" ? p.exportState.failed(x.error ?? "")
                        : live ? p.exportState.ready((x.expires_at ?? "").slice(0, 10))
                        : x.plain ? p.exportState.gone
                        : p.exportState.encrypted(x.file_path ?? "");
                      return (
                        <li key={x.id} className="flex flex-col gap-1">
                          <span>{x.requested_at.slice(0, 16).replace("T", " ")}: {state}</span>
                          {live && (
                            <>
                              {x.files.map((f) => (
                                <a key={f} className="break-all underline" href={`/platform/export-file/${x.id}?f=${encodeURIComponent(f)}`}>
                                  {p.exportDownload(f)}
                                </a>
                              ))}
                              {x.has_link && <span>{p.exportLinkUsed(x.link_used.length, x.files.length)}</span>}
                              <ActionButton icon={ACTION_ICONS.edit} variant="secondary" compact disabled={pending} onClick={() => makeLink(s, x.id)}>
                                {p.exportMakeLink}
                              </ActionButton>
                              {exportLinks[x.id] && (
                                <>
                                  <span>{p.exportLinkNote}</span>
                                  <input readOnly value={exportLinks[x.id]} onFocus={(ev) => ev.currentTarget.select()} aria-label={p.exportMakeLink} className="w-full rounded-md border border-border bg-transparent px-2 py-1" />
                                </>
                              )}
                            </>
                          )}
                        </li>
                      );
                    })}
                  </ul>
                )}
                {note(`export:${s.id}`)}
              </section>
            )}
            {tab === "close" && canWrite && (
              <section className="flex flex-col gap-2 border-t border-border pt-4">
                <h3 className={h4}>{p.closeTitle}</h3>
                <p className="max-w-prose text-xs text-muted">{p.closeNote}</p>
                <div>
                  <ActionButton icon={ACTION_ICONS.delete} variant="danger" compact disabled={pending} onClick={() => setArchived(s, true)}>
                    {p.closeButton}
                  </ActionButton>
                </div>
                {note(`archive:${s.id}`)}
              </section>
            )}
          </>
        )}
      </div>
    );
  };

  return (
    <div className="flex flex-col gap-8">
      {!canWrite && stepUpNotice}
      {newLogin && <TemporaryPasswordNotice email={newLogin.email} password={newLogin.password} />}

      {open ? (
        settings(open)
      ) : (
        <>
          <section className="flex flex-col gap-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-lg font-semibold text-foreground">{p.sheltersTitle}</h2>
              {canWrite && (
                <div className="flex flex-wrap gap-2">
                  <ActionButton
                    icon={ACTION_ICONS.add}
                    variant="primary"
                    compact
                    disabled={pending}
                    onClick={() =>
                      startTransition(async () => {
                        const r = await call((id) => makeTrialShelter(id));
                        if (!r.ok) return say("makeTrial", false, r.error ?? "");
                        setOpenId(r.id);
                        setTab("setup");
                        say(`trial:${r.id}`, true, p.makeTrialDone(r.key, r.host, r.attached, r.attachNote));
                      })
                    }
                  >
                    {p.makeTrial}
                  </ActionButton>
                  <ActionButton icon={ACTION_ICONS.add} variant="secondary" compact onClick={() => setAdding((a) => !a)}>
                    {adding ? p.cancel : p.addShelter}
                  </ActionButton>
                </div>
              )}
            </div>

            {canWrite && adding && (
              <form
                className="flex max-w-xl flex-col gap-2 rounded-lg border border-border p-4"
                onSubmit={(ev) => {
                  ev.preventDefault();
                  startTransition(async () => {
                    const r = await call((id) => createShelter(shelterKey, shelterName, id));
                    say("create", r.ok, r.ok ? [p.created(r.created), r.attachNote && p.createdNotAttached(r.attachNote)].filter(Boolean).join(" ") : (r.error ?? ""));
                    if (r.ok) {
                      setShelterKey("");
                      setShelterName("");
                    }
                  });
                }}
              >
                <h3 className="text-base font-semibold text-foreground">{p.createTitle}</h3>
                <p className="text-sm text-muted">{p.createHelp}</p>
                <label className="flex flex-col gap-1 text-sm">
                  {p.createKey}
                  <input value={shelterKey} onChange={(e) => setShelterKey(e.target.value)} className={`${input} font-mono`} autoComplete="off" spellCheck={false} />
                </label>
                <label className="flex flex-col gap-1 text-sm">
                  {p.createName}
                  <input value={shelterName} onChange={(e) => setShelterName(e.target.value)} className={input} autoComplete="off" />
                </label>
                <div>
                  <ActionButton icon={ACTION_ICONS.add} variant="primary" type="submit" disabled={pending || shelterKey.trim() === "" || shelterName.trim() === ""}>
                    {p.create}
                  </ActionButton>
                </div>
                {note("create")}
              </form>
            )}
            {/* The create answer also shows when the form is closed, so a created shelter is never confirmed out of sight. */}
            {!adding && note("create")}
            {note("makeTrial")}
            {note("makeTrial")}

            {shelters.length === 0 && <p className="text-sm text-muted">{p.noShelters}</p>}
            {closedCount > 0 && (
              <label className="flex items-center gap-2 text-sm text-muted">
                <input type="checkbox" checked={showClosed} onChange={(e) => setShowClosed(e.target.checked)} />
                {p.showClosed(closedCount)}
              </label>
            )}
            {/* A shelter closed in this visit keeps its card until reload, so the Closed answer is never confirmed out of sight. */}
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {shelters.filter((s) => showClosed || !s.archived_at || msgs[`archive:${s.id}`]).map(card)}
            </div>
          </section>

          {/* The enquiry queue (#shsup): a stranger's request to join, newest first. Collapsed unless something is new, so the landing stays the shelters. */}
          <details className="flex flex-col gap-2" open={newEnquiries > 0}>
            <summary className="cursor-pointer text-lg font-semibold text-foreground">
              {p.enquiries.title}
              {newEnquiries > 0 && <span className="ml-2 rounded-full border border-success px-2 py-0.5 text-xs font-medium text-success">{p.enquiries.newCount(newEnquiries)}</span>}
            </summary>
            <div className="flex flex-col gap-3 pt-2">
              {enquiries.length === 0 && <p className="text-sm text-muted">{p.enquiries.none}</p>}
              {enquiries.map(enquiryCard)}
            </div>
          </details>

          <details className="flex flex-col gap-2">
            <summary className="cursor-pointer text-lg font-semibold text-foreground">{p.adminsTitle}</summary>
            <div className="flex flex-col gap-2 pt-2">
              <ul className="flex flex-col divide-y divide-border rounded-lg border border-border">
                {admins.map((a) => (
                  <li key={a.userId} className="flex flex-col gap-1 px-3 py-2 text-sm">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="break-all">
                        {a.email ?? p.noEmail}
                        {a.userId === selfId && <span className="text-muted"> ({p.you})</span>}
                      </span>
                      {canWrite && a.userId !== selfId && (
                        <ActionButton
                          icon={ACTION_ICONS.delete}
                          variant="danger"
                          compact
                          disabled={pending}
                          onClick={() => {
                            if (!window.confirm(p.removeConfirm)) return;
                            startTransition(async () => {
                              const r = await call((id) => removeProductAdmin(a.userId, id));
                              say(`admin-rm:${a.userId}`, r.ok, r.ok ? p.removed : (r.error ?? ""));
                            });
                          }}
                        >
                          {p.remove}
                        </ActionButton>
                      )}
                    </div>
                    {note(`admin-rm:${a.userId}`)}
                  </li>
                ))}
              </ul>
              {admins.length <= 1 && <p className="text-sm text-muted">{p.noAdmins}</p>}

              {canWrite && (
                <form
                  className="flex max-w-xl flex-col gap-2 pt-2"
                  onSubmit={(ev) => {
                    ev.preventDefault();
                    startTransition(async () => {
                      const r = await call((id) => addProductAdmin(adminEmail, id));
                      say("admin-add", r.ok, r.ok ? p.added : (r.error ?? ""));
                      if (r.ok) setAdminEmail("");
                    });
                  }}
                >
                  <h3 className="text-base font-semibold text-foreground">{p.addTitle}</h3>
                  <p className="text-sm text-muted">{p.addHelp}</p>
                  <label className="flex flex-col gap-1 text-sm">
                    {p.accountId}
                    <input type="email" value={adminEmail} onChange={(e) => setAdminEmail(e.target.value)} className={input} autoComplete="off" spellCheck={false} />
                  </label>
                  <div>
                    <ActionButton icon={ACTION_ICONS.add} variant="primary" type="submit" disabled={pending || adminEmail.trim() === ""}>
                      {p.add}
                    </ActionButton>
                  </div>
                  {note("admin-add")}
                </form>
              )}
            </div>
          </details>
        </>
      )}
    </div>
  );
}
