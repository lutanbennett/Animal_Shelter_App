// Bills by email (#vmail t3, docs/decisions/2026-12-15-bills-by-email.md). Pure helpers, shared by the route and its test.

/** `bills.<shelter key>@<any domain>` -> the shelter key. The domain is decided by the Cloudflare rule that sent the mail here, not by this code. */
export function shelterKeyFromAddress(to: string | null | undefined): string | null {
  const m = /^bills\.([a-z0-9]+(?:-[a-z0-9]+)*)@[a-z0-9.-]+$/i.exec((to ?? "").trim().replace(/^.*<|>$/g, ""));
  return m ? m[1].toLowerCase() : null;
}

export type IntakeAddress = { kind: "bills" | "medical"; key: string | null; host: string };

/**
 * Which queue a message is for and how to find its shelter: `bills.<key>@any` / `medical.<key>@any` by the shelter's key, and a bare
 * `bills@host` / `medical@host` (a shelter's own domain, #vmail t5) by the domain, looked up in shelter_hosts. Null: not an intake address.
 */
export function intakeAddress(to: string | null | undefined): IntakeAddress | null {
  const m = /^(bills|medical)(?:\.([a-z0-9]+(?:-[a-z0-9]+)*))?@([a-z0-9.-]+)$/i.exec((to ?? "").trim().replace(/^.*<|>$/g, ""));
  return m ? { kind: m[1].toLowerCase() as IntakeAddress["kind"], key: m[2]?.toLowerCase() ?? null, host: m[3].toLowerCase().replace(/\.$/, "") } : null;
}

/** A small inline picture is a signature logo or tracking pixel, not an invoice. It is skipped without a trace. */
export const INLINE_NOISE_BYTES = 20 * 1024;

export type Part = { filename?: string | null; mimeType?: string; disposition?: string | null; size: number };

export function isInlineNoise(p: Part): boolean {
  return p.disposition === "inline" && (p.mimeType ?? "").startsWith("image/") && p.size < INLINE_NOISE_BYTES;
}

/** The refusal sentence for a message that filed nothing, or null when something was filed. Written for the shelter, not a developer. */
export function refusalReason(filed: number, refused: string[], attachments: number): string | null {
  if (filed > 0) return null;
  if (attachments === 0) return "The email had no attachment, so there was nothing to file. Invoices must be attached as a PDF or photo.";
  return refused.join(" ");
}

/**
 * #bphfl t12. An emailed payment slip is recognised by a word in the SUBJECT, because nothing in the app reads a file's contents yet.
 * Matches "slip", "payment slip", "สลิป" as a whole word. NOT "packing slip" / "pay slip" / "delivery slip" / "credit slip" (those are paperwork about goods or wages),
 * and NOT a message from a recorded supplier's domain (a supplier sends invoices). A wrong guess is undone by the card's "not a slip" toggle. The card still waits for a person to attach it.
 */
export function looksLikeSlip(subject: string | null | undefined, fromRecordedSupplier: boolean): boolean {
  if (fromRecordedSupplier) return false;
  const s = (subject ?? "").normalize("NFC").toLowerCase();
  if (/\b(packing|pay|delivery|credit|pick|deposit)[\s-]+slips?\b/.test(s)) return false;
  return /(^|[^a-z0-9])slips?($|[^a-z0-9])/.test(s) || s.includes("สลิป");
}
