"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { LabelInputs } from "@/components/LabelInputs";
import type { LabelValues } from "@/lib/i18n/labels";
import { useWriteCall } from "@/lib/use-write-form";
import { addCard, createRole } from "../who-does-what/actions";

export type ProposalRole = {
  id: string;
  name: string;
  nameLabels: LabelValues;
  cards: { key: string; label: string; description: string; includes: string; needsApprover: boolean; approves: boolean }[];
};

export type ProposalLabels = {
  intro: string;
  include: string;
  name: string;
  includes: string;
  press: string;
  working: string;
  made: string;
  nothingPicked: string;
  approverNeeded: string;
};

/**
 * The card step. Nothing is written until the press, and the press calls the same two server actions Who does what's own
 * buttons call: createRole(), then addCard() for each ticked card. The page draws this only for a login those two accept.
 * It stays mounted once pressed, so the page refreshing underneath cannot hide what happened.
 */
export function DefaultRoles({ roles, labels, done }: { roles: ProposalRole[]; labels: ProposalLabels; done: boolean }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [draft, setDraft] = useState(() =>
    roles.map((r) => ({ id: r.id, on: true, name: r.name, nameLabels: r.nameLabels, cards: r.cards.map((c) => c.key) })),
  );
  const [errors, setErrors] = useState<string[]>([]);
  const [made, setMade] = useState<string[]>([]);
  const [pressed, setPressed] = useState(false);
  const writeRole = useWriteCall();
  const writeCard = useWriteCall();

  if (done && !pressed) return null;

  const set = (id: string, change: Partial<(typeof draft)[number]>) => setDraft((d) => d.map((r) => (r.id === id ? { ...r, ...change } : r)));
  const picked = draft.filter((r) => r.on && r.cards.length > 0);
  const info = new Map(roles.flatMap((r) => r.cards.map((c) => [c.key, c] as const)));
  const approverMissing =
    picked.some((r) => r.cards.some((c) => info.get(c)?.needsApprover)) && !picked.some((r) => r.cards.some((c) => info.get(c)?.approves));

  const press = () =>
    startTransition(async () => {
      setPressed(true);
      setErrors([]);
      for (const role of picked) {
        const created = await writeRole((id) => createRole(role.name, role.nameLabels, id));
        if (!created.ok) {
          setErrors((e) => [...e, `${role.name}: ${created.error}`]);
          continue;
        }
        let given = 0;
        // In the proposal's order, which puts the photo approver before the cards that need one.
        for (const card of role.cards) {
          const added = await writeCard((id) => addCard(created.key, card, id));
          if (added.ok) given++;
          else setErrors((e) => [...e, `${role.name}, ${info.get(card)?.label ?? card}: ${added.error}`]);
        }
        setMade((m) => [...m, labels.made.replace("{role}", role.name).replace("{n}", String(given))]);
      }
      router.refresh();
    });

  return (
    <div className="flex flex-col gap-3">
      {!pressed && <p className="text-sm text-muted">{labels.intro}</p>}
      {!pressed &&
        draft.map((role, i) => (
          <fieldset key={role.id} data-proposed-role={role.id} className="flex flex-col gap-2 rounded-md border border-border p-3">
            <label className="flex min-h-11 items-center gap-2 text-sm font-semibold text-foreground">
              <input type="checkbox" checked={role.on} onChange={(e) => set(role.id, { on: e.target.checked })} />
              {labels.include}: {role.name}
            </label>
            {role.on && (
              <>
                <div className="flex flex-wrap gap-2">
                  <label className="flex flex-col gap-1 text-sm text-foreground">
                    {labels.name}
                    <input value={role.name} maxLength={80} onChange={(e) => set(role.id, { name: e.target.value })} className="min-h-11 rounded-md border border-border bg-background px-3 py-2" />
                  </label>
                  <LabelInputs
                    column="name"
                    label={labels.name}
                    idPrefix={`role-${role.id}`}
                    className="min-h-11 rounded-md border border-border bg-background px-3 py-2"
                    values={role.nameLabels}
                    onChange={(l, text) => set(role.id, { nameLabels: { ...role.nameLabels, [l]: text } })}
                  />
                </div>
                <ul className="flex flex-col gap-1">
                  {roles[i].cards.map((card) => (
                    <li key={card.key}>
                      <label className="flex items-start gap-2 text-sm text-foreground">
                        <input
                          type="checkbox"
                          className="mt-1"
                          checked={role.cards.includes(card.key)}
                          onChange={(e) =>
                            // Keep the proposal's order whatever order they are ticked in.
                            set(role.id, {
                              cards: roles[i].cards.map((c) => c.key).filter((k) => (k === card.key ? e.target.checked : role.cards.includes(k))),
                            })
                          }
                        />
                        <span className="[overflow-wrap:anywhere]">
                          <span className="font-medium">{card.label}</span> <span className="text-muted">{card.description}</span>
                          {card.includes && <span className="text-muted"> ({labels.includes}: {card.includes})</span>}
                        </span>
                      </label>
                    </li>
                  ))}
                </ul>
              </>
            )}
          </fieldset>
        ))}

      {!pressed && picked.length === 0 && <p className="text-sm text-muted">{labels.nothingPicked}</p>}
      {!pressed && approverMissing && <p role="alert" className="text-sm font-medium text-danger">{labels.approverNeeded}</p>}
      {!pressed && (
        <button
          type="button"
          onClick={press}
          disabled={pending || picked.length === 0 || approverMissing || picked.some((r) => !r.name.trim())}
          className="min-h-11 self-start rounded-md border border-primary bg-primary px-4 py-2 text-sm font-medium text-primary-foreground disabled:opacity-60"
        >
          {labels.press}
        </button>
      )}
      {pending && <p role="status" className="text-sm text-muted">{labels.working}</p>}
      {made.map((m) => (
        <p key={m} role="status" className="text-sm text-success">{m}</p>
      ))}
      {errors.map((e) => (
        <p key={e} role="alert" className="text-sm text-danger [overflow-wrap:anywhere]">{e}</p>
      ))}
    </div>
  );
}
