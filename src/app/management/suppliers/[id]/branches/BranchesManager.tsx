"use client";

import { useState, useTransition } from "react";
import { ActionButton } from "@/components/ActionButton";
import { ACTION_ICONS } from "@/components/hub-icons";
import { useI18n } from "@/lib/i18n/I18nProvider";
import { useWriteCall } from "@/lib/use-write-form";
import { addressText } from "@/lib/contacts/contacts";
import type { SupplierLocation } from "@/lib/suppliers/locations";
import { addBranch, setBranchArchived } from "./actions";

const inputClass = "w-full rounded border border-border bg-background px-2 py-1 text-sm text-foreground outline-none focus:border-primary";

/** The page only renders for suppliers.directory at edit, the activity addBranch and setBranchArchived ask. */
export function BranchesManager({
  supplierId,
  supplier,
  rows,
  suburbs,
}: {
  supplierId: string;
  supplier: { address: string | null; mapUrl: string | null; phone: string | null };
  rows: SupplierLocation[];
  suburbs: string[];
}) {
  const { t } = useI18n();
  const b = t.management.suppliers.branches;
  const addCall = useWriteCall();
  const archiveCall = useWriteCall();
  const [name, setName] = useState("");
  const [branchCode, setBranchCode] = useState("");
  const [suburb, setSuburb] = useState("");
  const [address, setAddress] = useState("");
  const [mapUrl, setMapUrl] = useState("");
  const [phone, setPhone] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function add() {
    setError(null);
    startTransition(async () => {
      const r = await addCall((id) => addBranch(supplierId, { name, branchCode, suburb, address, mapUrl, phone }, id));
      if (!r.ok) return setError(r.error);
      setName("");
      setBranchCode("");
      setSuburb("");
      setAddress("");
      setMapUrl("");
      setPhone("");
    });
  }

  function archive(row: SupplierLocation) {
    setError(null);
    startTransition(async () => {
      const r = await archiveCall((id) => setBranchArchived(supplierId, row.id, !row.archived_at, id));
      if (!r.ok) setError(r.error);
    });
  }

  const inherit = <span className="text-muted">{b.inherits}</span>;
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-end gap-3 rounded border border-border p-3">
        <label className="flex flex-col gap-1 text-sm font-medium text-muted">
          {b.name}
          <input value={name} onChange={(e) => setName(e.target.value)} className={`${inputClass} w-48`} />
        </label>
        <label className="flex flex-col gap-1 text-sm font-medium text-muted">
          {b.code}
          <input value={branchCode} onChange={(e) => setBranchCode(e.target.value)} className={`${inputClass} w-32`} />
        </label>
        <label className="flex flex-col gap-1 text-sm font-medium text-muted">
          {b.suburb}
          <input list="branch-suburbs" value={suburb} onChange={(e) => setSuburb(e.target.value)} className={`${inputClass} w-40`} />
          <datalist id="branch-suburbs">
            {suburbs.map((x) => (
              <option key={x} value={x} />
            ))}
          </datalist>
        </label>
        <label className="flex flex-col gap-1 text-sm font-medium text-muted">
          {b.address}
          <input value={address} onChange={(e) => setAddress(e.target.value)} placeholder={b.inherits} className={`${inputClass} w-56`} />
        </label>
        <label className="flex flex-col gap-1 text-sm font-medium text-muted">
          {b.mapUrl}
          <input inputMode="url" value={mapUrl} onChange={(e) => setMapUrl(e.target.value)} placeholder={b.inherits} className={`${inputClass} w-48`} />
        </label>
        <label className="flex flex-col gap-1 text-sm font-medium text-muted">
          {b.phone}
          <input type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder={b.inherits} className={`${inputClass} w-36`} />
        </label>
        <ActionButton icon={ACTION_ICONS.add} variant="primary" compact disabled={pending} onClick={add}>
          {b.add}
        </ActionButton>
        <span className="basis-full text-xs text-muted">{b.codeHint}</span>
      </div>
      {error && (
        <p role="alert" className="text-sm text-danger">
          {error}
        </p>
      )}
      {rows.length === 0 ? (
        <p className="text-sm text-muted">{b.none}</p>
      ) : (
        <div className="overflow-x-auto rounded border border-border">
          <table className="w-full text-left text-sm">
            <thead className="bg-surface text-muted">
              <tr>
                <th className="px-4 py-2 font-medium">{b.name}</th>
                <th className="px-4 py-2 font-medium">{b.code}</th>
                <th className="px-4 py-2 font-medium">{b.suburb}</th>
                <th className="px-4 py-2 font-medium">{b.address}</th>
                <th className="px-4 py-2 font-medium">{b.phone}</th>
                <th className="px-4 py-2 font-medium" />
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {rows.map((r) => (
                <tr key={r.id} className={`align-top ${r.archived_at ? "bg-surface/60 text-muted" : ""}`}>
                  <td className="px-4 py-2 font-medium">
                    {r.name}
                    {r.archived_at && <span className="ml-2 text-xs text-muted">{b.archived}</span>}
                  </td>
                  <td className="px-4 py-2">{r.branch_code ?? t.common.dash}</td>
                  <td className="px-4 py-2">{r.suburb ?? t.common.dash}</td>
                  <td className="px-4 py-2">
                    {r.address ? addressText(r.address) : supplier.address ? inherit : t.common.dash}
                    {(r.map_url ?? supplier.mapUrl) && (
                      <a href={r.map_url ?? supplier.mapUrl ?? "#"} target="_blank" rel="noopener noreferrer" className="ml-2 text-xs text-primary hover:underline">
                        {b.mapUrl} ↗
                      </a>
                    )}
                  </td>
                  <td className="px-4 py-2">{r.phone ?? (supplier.phone ? inherit : t.common.dash)}</td>
                  <td className="px-4 py-2">
                    <ActionButton icon={r.archived_at ? ACTION_ICONS.restore : ACTION_ICONS.archive} compact disabled={pending} onClick={() => archive(r)}>
                      {r.archived_at ? b.restore : b.archive}
                    </ActionButton>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
