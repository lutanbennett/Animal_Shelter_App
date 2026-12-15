"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ActionButton } from "@/components/ActionButton";
import { ACTION_ICONS } from "@/components/hub-icons";
import { useI18n } from "@/lib/i18n/I18nProvider";
import { useWriteCall } from "@/lib/use-write-form";
import { descendantIds, treeOrder } from "@/lib/bills/kind-tree";
import { KIND_ROUTES, type KindRoute } from "@/lib/bills/kinds";
import { groupUnmatched, type MatchGroup } from "@/lib/suppliers/match-groups";
import {
  addKind,
  addPremises,
  moveKind,
  renameKind,
  setKindVatRule,
  matchAccountsToBranch,
  saveAccount,
  setAccountArchived,
  setKindArchived,
  setPremisesArchived,
  updatePremises,
} from "./actions";

export type PremisesRow = { id: string; name: string; note: string; archived: boolean };
export type AccountRow = { id: string; supplier: string; accountRef: string; note: string; premisesId: string; kindId: string; supplierLocationId: string; archived: boolean };
export type BranchOption = { id: string; label: string; supplierName: string; name: string; branchCode: string | null; suburb: string | null; archived: boolean };
export type SuburbSpend = { id: string; suburb: string; label: string; count: number; total: number };
export type KindRow = { id: string; key: string; label: string; parentId: string | null; sort: number; vatRule: string; archived: boolean };

const inputClass =
  "rounded border border-border bg-background px-3 py-2 text-sm text-foreground outline-none focus:border-primary focus:ring-2 focus:ring-primary/40";

type Result = { ok: true } | { ok: false; error: string };

/** Runs one settings write, shows its refusal in words, and refreshes the lists on success. */
function useRun() {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const run = (work: () => Promise<Result>, onDone?: () => void) =>
    startTransition(async () => {
      setError(null);
      const result = await work();
      if (!result.ok) {
        setError(result.error);
        return;
      }
      onDone?.();
      router.refresh();
    });
  return { run, pending, error };
}

type Tab = "premises" | "accounts" | "match" | "suburb" | "kinds";

export function BillsSettings({ premises, accounts, kinds, branches, suburbSpend, spendSources }: { premises: PremisesRow[]; accounts: AccountRow[]; kinds: KindRow[]; branches: BranchOption[]; suburbSpend: SuburbSpend[]; spendSources: { utilities: boolean; general: boolean } }) {
  const { t } = useI18n();
  const s = t.bills.settings;
  const [tab, setTab] = useState<Tab>("premises");
  const tabs: { key: Tab; label: string }[] = [
    { key: "premises", label: s.tabs.premises },
    { key: "accounts", label: s.tabs.accounts },
    { key: "match", label: s.tabs.match },
    { key: "suburb", label: s.tabs.suburb },
    { key: "kinds", label: s.tabs.kinds },
  ];
  return (
    <div className="flex flex-col gap-4">
      <div role="tablist" className="flex flex-wrap gap-2">
        {tabs.map((x) => (
          <button
            key={x.key}
            type="button"
            role="tab"
            aria-selected={tab === x.key}
            onClick={() => setTab(x.key)}
            className={`min-h-11 rounded border px-4 text-sm font-medium ${tab === x.key ? "border-primary bg-primary text-primary-foreground" : "border-border text-foreground hover:bg-surface-hover"}`}
          >
            {x.label}
          </button>
        ))}
      </div>
      {tab === "premises" && <PremisesList rows={premises} />}
      {tab === "accounts" && <AccountsList rows={accounts} premises={premises} kinds={kinds} branches={branches} />}
      {tab === "match" && <MatchOld accounts={accounts} branches={branches} />}
      {tab === "suburb" && <BySuburb rows={suburbSpend} sources={spendSources} />}
      {tab === "kinds" && <KindsList rows={kinds} />}
    </div>
  );
}

/** What we buy in one suburb: pick a suburb, see its branches with the bills filed on them (count and total). */
function BySuburb({ rows, sources }: { rows: SuburbSpend[]; sources: { utilities: boolean; general: boolean } }) {
  const { t } = useI18n();
  const s = t.bills.settings.suburb;
  const suburbs = [...new Set(rows.map((r) => r.suburb))].sort((a, b) => a.localeCompare(b));
  const [pick, setPick] = useState("");
  const shown = rows.filter((r) => r.suburb === pick).sort((a, b) => b.total - a.total);
  const count = shown.reduce((n, r) => n + r.count, 0);
  const total = shown.reduce((n, r) => n + r.total, 0);
  const fmt = (n: number) => n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  return (
    <div className="flex flex-col gap-3">
      <p className="max-w-3xl text-sm text-muted">{s.hint}</p>
      {suburbs.length === 0 ? (
        <p className="rounded border border-border bg-surface p-4 text-sm text-muted">{s.none}</p>
      ) : (
        <label className="flex flex-col gap-1 text-sm font-medium text-muted">
          {s.pick}
          <select value={pick} onChange={(e) => setPick(e.target.value)} className={`${inputClass} w-64`}>
            <option value="">{s.choose}</option>
            {suburbs.map((x) => (
              <option key={x} value={x}>
                {x}
              </option>
            ))}
          </select>
        </label>
      )}
      {!sources.utilities && !sources.general && <p className="text-sm text-muted">{s.noAccess}</p>}
      {pick && (
        <div className="overflow-x-auto rounded border border-border">
          <table className="w-full text-left text-sm">
            <thead className="bg-surface text-muted">
              <tr>
                <th className="px-4 py-2 font-medium">{s.branch}</th>
                <th className="px-4 py-2 text-right font-medium">{s.bills}</th>
                <th className="px-4 py-2 text-right font-medium">{s.total}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {shown.map((r) => (
                <tr key={r.id}>
                  <td className="px-4 py-2">{r.label}</td>
                  <td className="px-4 py-2 text-right">{r.count}</td>
                  <td className="px-4 py-2 text-right">{fmt(r.total)}</td>
                </tr>
              ))}
              <tr className="font-semibold">
                <td className="px-4 py-2">{pick}</td>
                <td className="px-4 py-2 text-right">{count}</td>
                <td className="px-4 py-2 text-right">{fmt(total)}</td>
              </tr>
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

function Message({ error }: { error: string | null }) {
  return error ? (
    <p role="alert" className="text-sm text-danger">
      {error}
    </p>
  ) : null;
}

function ArchiveButton({ archived, pending, onClick }: { archived: boolean; pending: boolean; onClick: () => void }) {
  const { t } = useI18n();
  return (
    <ActionButton compact icon={archived ? ACTION_ICONS.restore : ACTION_ICONS.archive} disabled={pending} onClick={onClick}>
      {archived ? t.bills.settings.restore : t.bills.settings.archive}
    </ActionButton>
  );
}

// ---------------------------------------------------------------- premises

function PremisesList({ rows }: { rows: PremisesRow[] }) {
  const { t } = useI18n();
  const s = t.bills.settings;
  const { run, pending, error } = useRun();
  const addWrite = useWriteCall();
  const [name, setName] = useState("");
  const [note, setNote] = useState("");
  return (
    <section className="flex flex-col gap-3">
      <p className="max-w-3xl text-sm text-muted">{s.premises.hint}</p>
      <form
        className="flex flex-wrap items-end gap-3"
        onSubmit={(e) => {
          e.preventDefault();
          run(
            () => addWrite((id) => addPremises(name, note, id)),
            () => {
              setName("");
              setNote("");
            },
          );
        }}
      >
        <label className="flex flex-col gap-1 text-sm font-medium text-muted">
          {s.premises.name}
          <input value={name} onChange={(e) => setName(e.target.value)} className={`${inputClass} w-64`} />
        </label>
        <label className="flex min-w-0 flex-1 basis-48 flex-col gap-1 text-sm font-medium text-muted">
          {s.note}
          <input value={note} onChange={(e) => setNote(e.target.value)} className={`${inputClass} w-full`} />
        </label>
        <ActionButton type="submit" variant="primary" icon={ACTION_ICONS.add} disabled={pending}>
          {s.premises.add}
        </ActionButton>
      </form>
      <Message error={error} />
      {rows.length === 0 ? (
        <p className="rounded border border-border bg-surface p-4 text-sm text-muted">{s.premises.none}</p>
      ) : (
        <ul className="flex flex-col gap-2">
          {rows.map((r) => (
            <PremisesItem key={r.id} row={r} />
          ))}
        </ul>
      )}
    </section>
  );
}

function PremisesItem({ row }: { row: PremisesRow }) {
  const { t } = useI18n();
  const s = t.bills.settings;
  const { run, pending, error } = useRun();
  const saveWrite = useWriteCall();
  const archiveWrite = useWriteCall();
  const [name, setName] = useState(row.name);
  const [note, setNote] = useState(row.note);
  return (
    <li className={`flex flex-col gap-2 rounded border border-border bg-surface p-3 ${row.archived ? "opacity-60" : ""}`}>
      <div className="flex flex-wrap items-end gap-3">
        <label className="flex flex-col gap-1 text-sm font-medium text-muted">
          {s.premises.name}
          <input value={name} onChange={(e) => setName(e.target.value)} className={`${inputClass} w-64`} />
        </label>
        <label className="flex min-w-0 flex-1 basis-48 flex-col gap-1 text-sm font-medium text-muted">
          {s.note}
          <input value={note} onChange={(e) => setNote(e.target.value)} className={`${inputClass} w-full`} />
        </label>
        <ActionButton compact icon={ACTION_ICONS.save} disabled={pending} onClick={() => run(() => saveWrite((id) => updatePremises(row.id, name, note, id)))}>
          {s.save}
        </ActionButton>
        <ArchiveButton archived={row.archived} pending={pending} onClick={() => run(() => archiveWrite((id) => setPremisesArchived(row.id, !row.archived, id)))} />
      </div>
      {row.archived && <p className="text-xs text-muted">{s.archivedNote}</p>}
      <Message error={error} />
    </li>
  );
}

// ---------------------------------------------------------------- accounts

/**
 * The old free-text suppliers, grouped by shop so one press matches every way a shop was written (#slocn). The action asks bills.sites,
 * the activity this whole page opens for, and writes only the branch: the typed text and the place stay.
 */
function MatchOld({ accounts, branches }: { accounts: AccountRow[]; branches: BranchOption[] }) {
  const { t } = useI18n();
  const s = t.bills.settings;
  const open = branches.filter((b) => !b.archived);
  const groups = groupUnmatched(
    accounts.filter((a) => !a.archived && !a.supplierLocationId).map((a) => ({ id: a.id, supplier: a.supplier, accountRef: a.accountRef || null })),
    open.map((b) => ({ id: b.id, supplierName: b.supplierName, name: b.name, branchCode: b.branchCode })),
  );
  return (
    <section className="flex flex-col gap-3">
      <p className="max-w-3xl text-sm text-muted">{s.match.hint}</p>
      {open.length === 0 && <p className="rounded border border-border bg-surface p-4 text-sm text-muted">{s.match.noBranches}</p>}
      {groups.length === 0 ? (
        <p className="rounded border border-border bg-surface p-4 text-sm text-muted">{s.match.none}</p>
      ) : (
        <ul className="flex flex-col gap-2">
          {groups.map((g) => (
            <MatchGroupRow key={g.key} group={g} branches={open} />
          ))}
        </ul>
      )}
    </section>
  );
}

function MatchGroupRow({ group, branches }: { group: MatchGroup; branches: BranchOption[] }) {
  const { t } = useI18n();
  const s = t.bills.settings;
  const { run, pending, error } = useRun();
  const write = useWriteCall();
  const [pick, setPick] = useState(group.suggestedId);
  const n = group.accountIds.length;
  return (
    <li className="flex flex-col gap-2 rounded border border-border bg-surface p-3">
      <p className="text-sm font-medium text-foreground">{s.match.accounts(n)}</p>
      <ul className="text-sm text-muted">
        {group.strings.map((x) => (
          <li key={x}>{x}</li>
        ))}
      </ul>
      <div className="flex flex-wrap items-end gap-3">
        <label className="flex flex-col gap-1 text-sm font-medium text-muted">
          {group.suggestedId && pick === group.suggestedId ? s.accounts.branch + " · " + s.match.suggested : s.accounts.branch}
          <select value={pick} onChange={(e) => setPick(e.target.value)} className={`${inputClass} w-72`}>
            <option value="">{s.match.pick}</option>
            {branches.map((b) => (
              <option key={b.id} value={b.id}>
                {b.label}
              </option>
            ))}
          </select>
        </label>
        <ActionButton compact icon={ACTION_ICONS.save} disabled={pending || !pick} onClick={() => run(() => write((id) => matchAccountsToBranch(group.accountIds, pick, id)))}>
          {s.match.action(n)}
        </ActionButton>
      </div>
      {error && <p className="text-sm text-danger">{error}</p>}
    </li>
  );
}

function AccountsList({ rows, premises, kinds, branches }: { rows: AccountRow[]; premises: PremisesRow[]; kinds: KindRow[]; branches: BranchOption[] }) {
  const { t } = useI18n();
  const s = t.bills.settings;
  return (
    <section className="flex flex-col gap-3">
      <p className="max-w-3xl text-sm text-muted">{s.accounts.hint}</p>
      <AccountForm key="new" row={null} premises={premises} kinds={kinds} branches={branches} />
      {rows.length === 0 ? (
        <p className="rounded border border-border bg-surface p-4 text-sm text-muted">{s.accounts.none}</p>
      ) : (
        <ul className="flex flex-col gap-2">
          {rows.map((r) => (
            <AccountForm key={r.id} row={r} premises={premises} kinds={kinds} branches={branches} />
          ))}
        </ul>
      )}
    </section>
  );
}

function AccountForm({ row, premises, kinds, branches }: { row: AccountRow | null; premises: PremisesRow[]; kinds: KindRow[]; branches: BranchOption[] }) {
  const { t } = useI18n();
  const s = t.bills.settings;
  const { run, pending, error } = useRun();
  const saveWrite = useWriteCall();
  const archiveWrite = useWriteCall();
  const [supplier, setSupplier] = useState(row?.supplier ?? "");
  const [accountRef, setAccountRef] = useState(row?.accountRef ?? "");
  const [note, setNote] = useState(row?.note ?? "");
  const [premisesId, setPremisesId] = useState(row?.premisesId ?? "");
  const [kindId, setKindId] = useState(row?.kindId ?? "");
  const [supplierLocationId, setSupplierLocationId] = useState(row?.supplierLocationId ?? "");
  const input = { supplier, accountRef, note, premisesId, kindId, supplierLocationId };
  const branchOptions = branches.filter((x) => !x.archived || x.id === supplierLocationId);
  // A retired place or kind is still shown on the account that has it, but is not offered to a new choice.
  const placeOptions = premises.filter((p) => !p.archived || p.id === premisesId);
  const kindOptions = treeOrder(kinds).filter((k) => !k.archived || k.id === kindId);
  const body = (
    <>
      <div className="flex flex-wrap items-end gap-3">
        <label className="flex flex-col gap-1 text-sm font-medium text-muted">
          {s.accounts.supplier}
          <input value={supplier} onChange={(e) => setSupplier(e.target.value)} className={`${inputClass} w-56`} />
        </label>
        <label className="flex flex-col gap-1 text-sm font-medium text-muted">
          {s.accounts.branch}
          <select
            value={supplierLocationId}
            onChange={(e) => {
              setSupplierLocationId(e.target.value);
              const picked = branches.find((x) => x.id === e.target.value);
              if (picked && !supplier.trim()) setSupplier(picked.supplierName);
            }}
            title={s.accounts.branchHint}
            className={`${inputClass} w-56`}
          >
            <option value="">{s.accounts.noBranch}</option>
            {branchOptions.map((x) => (
              <option key={x.id} value={x.id}>
                {x.label}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1 text-sm font-medium text-muted">
          {s.accounts.reference}
          <input value={accountRef} onChange={(e) => setAccountRef(e.target.value)} className={`${inputClass} w-44`} />
        </label>
        <label className="flex flex-col gap-1 text-sm font-medium text-muted">
          {s.accounts.premises}
          <select value={premisesId} onChange={(e) => setPremisesId(e.target.value)} className={`${inputClass} w-48`}>
            <option value="">{s.accounts.anyPlace}</option>
            {placeOptions.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1 text-sm font-medium text-muted">
          {s.accounts.kind}
          <select value={kindId} onChange={(e) => setKindId(e.target.value)} className={`${inputClass} w-48`}>
            <option value="">{s.accounts.anyKind}</option>
            {kindOptions.map((k) => (
              <option key={k.id} value={k.id}>
                {"– ".repeat(k.depth)}
                {k.label}
              </option>
            ))}
          </select>
        </label>
        <label className="flex min-w-0 flex-1 basis-40 flex-col gap-1 text-sm font-medium text-muted">
          {s.note}
          <input value={note} onChange={(e) => setNote(e.target.value)} className={`${inputClass} w-full`} />
        </label>
        {row ? (
          <>
            <ActionButton compact icon={ACTION_ICONS.save} disabled={pending} onClick={() => run(() => saveWrite((id) => saveAccount(row.id, input, id)))}>
              {s.save}
            </ActionButton>
            <ArchiveButton archived={row.archived} pending={pending} onClick={() => run(() => archiveWrite((id) => setAccountArchived(row.id, !row.archived, id)))} />
          </>
        ) : (
          <ActionButton
            variant="primary"
            icon={ACTION_ICONS.add}
            disabled={pending}
            onClick={() =>
              run(
                () => saveWrite((id) => saveAccount(null, input, id)),
                () => {
                  setSupplier("");
                  setAccountRef("");
                  setNote("");
                  setPremisesId("");
                  setKindId("");
                },
              )
            }
          >
            {s.accounts.add}
          </ActionButton>
        )}
      </div>
      {row?.archived && <p className="text-xs text-muted">{s.archivedNote}</p>}
      <Message error={error} />
    </>
  );
  return row ? (
    <li className={`flex flex-col gap-2 rounded border border-border bg-surface p-3 ${row.archived ? "opacity-60" : ""}`}>{body}</li>
  ) : (
    <div className="flex flex-col gap-2">{body}</div>
  );
}

// ---------------------------------------------------------------- kinds

function KindsList({ rows }: { rows: KindRow[] }) {
  const { t } = useI18n();
  const s = t.bills.settings;
  const { run, pending, error } = useRun();
  const addWrite = useWriteCall();
  const [label, setLabel] = useState("");
  const [parentId, setParentId] = useState("");
  const [vatRule, setVatRule] = useState("");
  const [behaviour, setBehaviour] = useState<KindRoute | "">("");
  const ordered = treeOrder(rows);
  return (
    <section className="flex flex-col gap-3">
      <p className="max-w-3xl text-sm text-muted">{s.kinds.hint}</p>
      <p className="max-w-3xl text-sm text-muted">{s.kinds.coverHint}</p>
      <form
        className="flex flex-wrap items-end gap-3"
        onSubmit={(e) => {
          e.preventDefault();
          run(
            () => addWrite((id) => addKind(label, parentId, vatRule, id, behaviour || undefined)),
            () => {
              setLabel("");
              setParentId("");
              setVatRule("");
              setBehaviour("");
            },
          );
        }}
      >
        <label className="flex flex-col gap-1 text-sm font-medium text-muted">
          {s.kinds.label}
          <input value={label} onChange={(e) => setLabel(e.target.value)} className={`${inputClass} w-64`} />
        </label>
        <label className="flex flex-col gap-1 text-sm font-medium text-muted">
          {s.kinds.under}
          <select value={parentId} onChange={(e) => setParentId(e.target.value)} className={`${inputClass} w-56`}>
            <option value="">{s.kinds.topLevel}</option>
            {ordered
              .filter((k) => !k.archived)
              .map((k) => (
                <option key={k.id} value={k.id}>
                  {"– ".repeat(k.depth)}
                  {k.label}
                </option>
              ))}
          </select>
        </label>
        <label className="flex flex-col gap-1 text-sm font-medium text-muted">
          {s.kinds.behaviour}
          <select name="kind-behaviour" value={behaviour} onChange={(e) => setBehaviour(e.target.value as KindRoute | "")} className={`${inputClass} w-64`}>
            <option value="">{s.kinds.behaviourSame}</option>
            {KIND_ROUTES.map((v) => (
              <option key={v} value={v}>
                {s.kinds.behaviours[v]}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1 text-sm font-medium text-muted">
          {s.kinds.vat}
          <select required value={vatRule} onChange={(e) => setVatRule(e.target.value)} className={`${inputClass} w-64`}>
            <option value="">{s.kinds.vatChoose}</option>
            {(["vat", "exempt", "medication", "none"] as const).map((v) => (
              <option key={v} value={v}>
                {s.kinds.vatRules[v]}
              </option>
            ))}
          </select>
        </label>
        <ActionButton type="submit" variant="primary" icon={ACTION_ICONS.add} disabled={pending}>
          {s.kinds.add}
        </ActionButton>
      </form>
      <Message error={error} />
      <p className="max-w-3xl text-sm text-muted">{s.kinds.moveHint}</p>
      <ul className="flex flex-col gap-2">
        {ordered.map((k) => (
          <KindItem key={k.id} row={k} depth={k.depth} all={ordered} />
        ))}
      </ul>
    </section>
  );
}

function KindItem({ row, depth, all }: { row: KindRow; depth: number; all: (KindRow & { depth: number })[] }) {
  const { t } = useI18n();
  const s = t.bills.settings;
  const { run, pending, error } = useRun();
  const vatWrite = useWriteCall();
  const saveWrite = useWriteCall();
  const archiveWrite = useWriteCall();
  const [label, setLabel] = useState(row.label);
  const moveWrite = useWriteCall();
  // Never itself or anything under it: the database refuses those, and this keeps them off the list.
  const below = descendantIds(all, row.id);
  const groups = all.filter((k) => k.id !== row.id && !below.has(k.id) && (!k.archived || k.id === row.parentId));
  return (
    <li style={{ marginLeft: `${depth * 1.5}rem` }} className={`flex flex-col gap-2 rounded border border-border bg-surface p-3 ${row.archived ? "opacity-60" : ""}`}>
      <div className="flex flex-wrap items-end gap-3">
        <label className="flex flex-col gap-1 text-sm font-medium text-muted">
          {s.kinds.label}
          <input value={label} onChange={(e) => setLabel(e.target.value)} className={`${inputClass} w-64`} />
        </label>
        <label className="flex flex-col gap-1 text-sm font-medium text-muted">
          {s.kinds.under}
          <select
            name="kind-parent"
            aria-label={`${s.kinds.under}: ${row.label}`}
            value={row.parentId ?? ""}
            disabled={pending}
            onChange={(e) => {
              const to = e.target.value;
              run(() => moveWrite((id) => moveKind(row.id, to, id)));
            }}
            className={`${inputClass} w-56`}
          >
            <option value="">{s.kinds.topLevel}</option>
            {groups.map((k) => (
              <option key={k.id} value={k.id}>
                {"– ".repeat(k.depth)}
                {k.label}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1 text-sm font-medium text-muted">
          {s.kinds.vat}
          <select
            name="kind-vat-rule"
            value={row.vatRule}
            disabled={pending}
            onChange={(e) => {
              const rule = e.target.value;
              run(() => vatWrite((id) => setKindVatRule(row.id, rule, id)));
            }}
            className="rounded border border-border bg-background px-3 py-2 text-sm text-foreground"
          >
            {(["vat", "exempt", "medication", "none"] as const).map((v) => (
              <option key={v} value={v}>
                {s.kinds.vatRules[v]}
              </option>
            ))}
          </select>
        </label>
        <ActionButton compact icon={ACTION_ICONS.save} disabled={pending} onClick={() => run(() => saveWrite((id) => renameKind(row.id, label, id)))}>
          {s.save}
        </ActionButton>
        <ArchiveButton archived={row.archived} pending={pending} onClick={() => run(() => archiveWrite((id) => setKindArchived(row.id, !row.archived, id)))} />
      </div>
      {row.archived && <p className="text-xs text-muted">{s.archivedNote}</p>}
      <Message error={error} />
    </li>
  );
}
