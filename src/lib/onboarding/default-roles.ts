/**
 * The starting roles and cards the setup wizard OFFERS (#onbwz, Lutan 2026-12-06). A proposal, not a grant: nothing here is
 * read by any check. The Admin sees every card, may change the names and untick anything, and nothing is written until
 * they press; each card then goes through Who does what's own addCard(). The names are ones the wizard creates, never ones
 * it looks for. Skipped means nothing granted.
 *
 * ORDER MATTERS: a card that needs a photo approver somewhere (requiresCardSomewhere) is refused by the database until
 * Approve photos has been given, so the role holding it comes first (default-roles.test.mjs holds this).
 *
 * Pure and client-safe.
 */
import type { CardKey } from "@/lib/permissions/cards";

export type ProposedRole = { id: "manager" | "care" | "medical"; name: string; nameTh: string; cards: readonly CardKey[] };

export const PROPOSED_ROLES: readonly ProposedRole[] = [
  {
    id: "manager",
    name: "Manager",
    nameTh: "ผู้จัดการ",
    cards: ["approve_photos", "approve_text", "residents", "view_medical", "contacts", "enclosures", "recurring_jobs", "dashboard", "donations_receipts", "website"],
  },
  {
    id: "care",
    name: "Care team",
    nameTh: "ทีมดูแลสัตว์",
    cards: ["view_residents", "my_tasks", "add_photos", "feed_special_diets", "do_maintenance"],
  },
  {
    id: "medical",
    name: "Medical team",
    nameTh: "ทีมการแพทย์",
    cards: ["medical_records", "book_clinic_visits", "administer_medication", "record_weight", "add_medical_photos"],
  },
];
