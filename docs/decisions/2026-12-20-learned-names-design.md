# Remembered names: one design (`#lrnnm` t1)

A design and nothing else: no code, no migration, no screen. Lutan asked for it on 2026-12-20 (*"accuracy would increase over time with the translation table that builds unknowns to answers"*). Names in this file are examples of shape only; no real supplier, person or amount appears (the repository is public).

## In plain English, for Lutan

**What it will feel like.** You correct a name once, on the screen you already use: a payment slip says one company, you pick the shop it belongs to and attach the slip, and the name is remembered. The next slip that prints that same name is recognised, and the shop is already chosen. Nothing changes about how you work today; there is no extra tick (Lutan, 2026-12-21: *"no remember this button, it should just automatically save into the translation table"*), and a list you can open to see everything remembered and delete a wrong line.

**What it will never do by itself.**
- It never learns from the machine's own guess. Only a name a person confirmed by choosing the record goes in the list.
- It never picks between two. If one printed name could mean two shops, or two animals, it asks.
- It never changes or overwrites a line a person typed.
- It never mixes shelters: each shelter has its own list.
- Names that only look alike (a letter off, a Thai letter that resembles another) are at most **offered as a suggestion** you accept or ignore. They are never applied silently.

**How much it would help (measured on the 1,855 slips on this PC, counts only).** The slips carry 478 different payee names, and 177 of them come back more than once. If every name were taught once, 1,371 of the 1,849 slips that carry a payee (74%) would be recognised without anyone touching them. Teaching only the 20 most common names already covers about half (51%); 50 names cover 64%, 100 names 75%, 200 names 85%. The other 26% are names that appear once: nothing remembered can help those.

**What is truly yours to decide** (I recommend the first in each):
1. *Who may delete a wrong remembered name?* (a) The same card that may add one (recommended: fewest cards, a person who can teach can unlearn). (b) A separate card for deleting.
2. *Where does the list live on screen?* (a) One page, "Remembered names", with a tab per kind (recommended). (b) Inside each kind's own screen (suppliers, residents, stock) with no shared page.

Nothing else needs you. The order of building is in section 9.

## 1. Inventory: what already turns a printed name into a record

Read on main at `f23398dbb`, 2026-12-20.

| # | Where | Kept | Written by | Read by | Card | Person can see and remove? |
|---|---|---|---|---|---|---|
| 1 | Payee to supplier: `supplier_payees` (0573, `docs/decisions/2026-12-19-remember-payee-name.md`) | database table, per shelter; `source` typed or learned; `is_processor` flag | the Bills inbox "also remember" tick on a slip (insert only), plus typed rows | `src/lib/bills/slip-match.ts` (`payeeSuppliers`) when matching slips to bills | writes: `suppliers.directory`; reads: the six screens that already name a supplier | can be edited by a holder of `suppliers.directory`; **no screen lists it yet** (`#slgap` t2 is to build the seed and list) |
| 2 | Stock delivery alias: `alias,ingredient` two-column file (`scripts/lib/bills-deliveries.mjs`, `#z04wr` t13) | a CSV on this PC, not the database, not per shelter | by hand | the delivery loader script only (longest alias wins, a tie is ambiguous) | none: it is a script outside the app | only by opening the file |
| 3 | Blood work notes: the private lessons file the skill reads (`.claude/skills/upload-blood-work/SKILL.md`, "name alias the user confirmed") | a private notes file, not in the database | the skill, after a person confirms | the skill, when matching a resident (one candidate by name or a confirmed alias; two or more, or only a close spelling, is asked) | none | only by opening the file |
| 4 | Resident name lookup in the assistant (`src/app/assistant/lookups.ts`) | reads `name` and `thai_name` on the resident record | the ordinary resident form | the assistant | the cards that open the resident record | the name is the record itself; no alias exists |
| 5 | Resident import (`scripts/load-residents.mjs`) | column-heading aliases only (not names) | n/a | n/a | n/a | not a name list; listed so nobody counts it |
| 6 | Emailed bills' sender domain (`src/lib/bills/sender-check.ts`) | `suppliers` holds the verified domains | a person on the supplier form | the email route | `suppliers.directory` | yes, on the supplier form |

Looked for and not found: no other table, column or file in `src/`, `supabase/` or `scripts/` maps a printed name to a record. Row 6 is a different thing (a verified mail domain, not a printed name) and stays as it is. The matching on `suppliers.name` itself (migration 0521, unique per shelter) is the record's own name, not a learned one.

## 2. Matching comparison and the decision

| Shape | For | Against |
|---|---|---|
| **A. One table for every kind** (`kind`, `printed_name`, one nullable column per target) | one screen, one policy, one audit label | every target needs its own foreign key, so either several nullable keys with a check (what `supplier_payees` already avoided) or a bare uuid with no integrity: a deleted animal leaves a name pointing at nothing; one policy cannot ask a different card per kind (the supplier card must not write animals' names) |
| **B. One table per kind beside its own record, one shared convention** | real foreign keys; each kind asked by the card that already governs that record; `supplier_payees` is already built and read; each kind ships alone | three small tables; the list screen has to union them |
| **C. Leave what exists, add only what is missing** | cheapest today | the stock aliases and the blood work notes stay in files outside the app with no card, no shelter and no delete button, which breaks Lutan's rules |

**Decision: B.** One table per kind, beside the record it points at, all following the shape of `supplier_payees` (section 8) so a single tidy-name function, a single policy pattern and a single list screen serve them.

- **`supplier_payees` stays exactly as it is.** It is the supplier kind and the template; nothing about it is replaced or renamed, no migration touches it.
- **The stock aliases (row 2) are fed, not replaced, by the stock kind:** a new per-shelter table `stock_item_names` takes the file's rows on load, and the delivery loader keeps its CSV path until the table exists, then reads the table first. `#z04wr` t13 is therefore *fed by* this design (it names the asset; this design gives it a home).
- **The blood work notes (row 3) are fed by the animal kind** (`resident_names`): confirmed aliases move from the private file into the table through the ordinary correction press, one at a time; the file stays as a fallback until the skill reads the table. Nothing is bulk-loaded without a person confirming it.
- **`#slgap` t2** (seed from the 70 loaded suppliers, per-supplier default description) **is fed by this design, not replaced:** its seed writes `supplier_payees` rows with `source = 'typed'`, and this design only adds the screen to see and remove them (t5) and the learning press for animals and stock.

## 3. When a correction counts as confirmed (deliverable 5)

Nothing is learned by being shown, by saving a form, or by the model reading something. **Exactly one act teaches the list: a person chooses a record for a printed name and saves that choice (attaching the slip), as `supplier_payees` does, with no tick (2026-12-21).** A name the machine only guessed is never saved.

- **What is stored:** the tidied printed name, the record it points to, `source = 'learned'`, who and when. Never the document, never the model's guess.
- **When the box is drawn:** only if the printed name differs from the record's own name once tidied, is not already held for that record, the login's cards allow writing that kind, and the printed name was a *read* value (not one the person typed on a blank form).
- **How they are told:** the confirmation line after saving says "Remembered 'X' as Y" or, if refused, why in plain words. A refusal never undoes the correction itself (the attach runs first; remembering is a second write, as in 2026-12-19).
- **Typed versus read:** a name entered by the manual form on a record is `source = 'typed'`; a name taught from a confirmed correction on a document is `source = 'learned'`. A later re-run by a better reader may only insert; it never updates a row (the rule from `docs/decisions/2026-12-14-document-first.md`). The manual way stays as the only path until a document-reading screen exists.

## 4. Awkward cases (deliverable 6)

| Case | The list does |
|---|---|
| Two animals with one name | The name may be held for both (unique per name **and** record, as `supplier_payees`). Two or more candidates means a **question** showing both with their codes; never a pick. |
| A retired name (a record no longer called that) | The entry stays and still matches; the person sees it marked "not the current name" on the list. Removing it is the person's call. |
| An animal renamed | The old printed name is kept as an entry for the same animal (a rename inserts the old name as `learned`-by-rename, with the person's confirmation tick on the rename screen); the new name matches by the record itself. |
| A supplier merged | The loser's entries are re-pointed to the survivor in the same transaction as the merge (a name that would then be held twice for one record is dropped, not duplicated). |
| A supplier or animal removed | Foreign key `on delete cascade` for supplier and stock names; the audit trail keeps the removed rows. Deleting a supplier is already a deliberate act. |
| An animal that has died | Entries stay. A match to a deceased animal is **still offered, marked deceased, never applied silently**, because an old document may truly be about it. |
| A name that is a payment processor | As today: `is_processor`, never points at a record, read the note instead. |

## 5. Matching rules (deliverable 7)

- **Exact after tidying, and only that applies automatically.** Tidying = Unicode NFC, trim, collapse runs of whitespace, case-fold, drop zero-width characters, and strip surrounding punctuation. English and Thai are tidied the same way; Thai and English forms of one shop are two entries, not one folded.
- **Near matches are suggested, never applied.** A suggestion appears where the person is already choosing a record (the same select), as "similar to a remembered name", one tap to accept. Measured: 193 of the 478 names share their first 10 characters with another name, so prefix-style matching would collide often.
- **What helps:** tidying, the printed text as the key, and remembering the form each shop is printed under at each bank.
- **What would be dangerous, and is therefore not done:** folding Thai letters that look alike or are mis-read into one another (the reader already confuses some); matching on a leading word or partial string; applying a fuzzy match without a person; ever learning from a near match. A name that tidies to two records is a question.

## 6. Measurement (deliverable 8)

From `slips-read` on this PC (1,855 slips; counts only, no name leaves the private folder). The bills sheet was not needed: the payee names come from the slips and bills name shops, which the existing seed covers.

| | Count |
|---|---|
| Slips | 1,855 (6 with no payee) |
| Slips with a payee | 1,849 |
| Distinct payee names after tidying | 478 (144 contain Thai, 294 slips) |
| Names seen once | 301 |
| Names seen more than once | 177, carrying 1,548 slips |
| Covered if each name is taught once | 1,371 slips, 74.1% |
| After teaching the top 5 / 10 / 20 / 50 / 100 / 200 names | 30.4% / 41.4% / 50.7% / 64.0% / 74.8% / 85.0% of slips with a payee are recognised |

So a short teaching session pays quickly: about 20 corrections reach half of all slips. The long tail of 301 single-use names will never be helped by this list. Animals' names were not measured here (no animal-name documents are on this PC); the same shape applies and should be measured on the first real batch.

## 7. By card (deliverable 9)

No role is named anywhere. A kind is written by the card that already governs the record it points at, read from that record's own save (never guessed from a label):

| Kind | Writes an entry | Reads |
|---|---|---|
| Supplier (`supplier_payees`) | `suppliers.directory` (already so, 0573) | the six already named in 0573 |
| Animal (`resident_names`) | the activity the resident correction itself asks; the building stream reads it from the action file and states it | the same set that reads that resident record |
| Stock item (`stock_item_names`) | `stock.delivery` / `stock.purchasing`, as the existing delivery reads | the same |

**One new card is needed: `names.review`** (opens the "Remembered names" page, listing every kind the login may read and its delete button). It grants only that page and delete on kinds the login already writes; it does not grant a read of any kind it does not already hold, so a login holding it alone sees nothing it could not see elsewhere. It must apply real access (`card-grants-applied`) and have a tile. Admin sits outside the card system as ever. The delete button on the page is drawn only when the login's cards let it delete that kind.

## 8. Schema in words (deliverable 10)

Each new table copies `supplier_payees` and differs only in its target column:

- `id` uuid; `shelter_id` (default the current shelter, required); `printed_name` text, non-empty after trimming; the target (`resident_id` or `stock_item_id`, a real foreign key); `source` `typed` or `learned`; `note`; `created_by` (set null when the login goes); `created_at`.
- **Unique:** per shelter, the tidied name plus the target, so a name is held once per record and may point at several records (that only narrows candidates). A SQL function `learned_name_key(text)` does the tidying, and the TypeScript twin is tested against the same cases.
- **Read and write:** policies resolve through `has_permission()`. Insert and delete by the writing card of section 7; update by the same, for correcting a typo, but the learning press never updates. A restrictive per-shelter policy and an audit trigger, as 0573.
- **Proof each rule needs:** (1) a login of another shelter reads nothing and cannot insert for this shelter (`role=anon` claims, per the scoping-harness rule); (2) a login without the card cannot insert or delete; (3) the same name inserted twice for one record is refused; (4) two records for one name are both held; (5) learning never changes a typed row; (6) merge re-points and de-duplicates; (7) removing a record removes its names.
- **A list view** `remembered_names` unions the kinds for the page, each branch carrying the writing activity so a login sees only the kinds it may read.

## 9. Order of building (deliverable 11)

One stream each; **only the second carries a migration**, and no two ever share a batch.

1. **`lrnnm` t5, the screen, suppliers only (no migration):** "Remembered names" lists what `supplier_payees` holds and removes a wrong line. This is the smallest piece worth having alone: for the first time a person sees every remembered payee name. It needs the `names.review` card, which is a card definition and not a table; if the card's own seed needs a migration, that stream is the one that carries it and the schema stream waits.
2. **t2, schema:** `resident_names`, `stock_item_names`, the tidy function and the list view.
3. **t3, supplier learning on bills:** the same tick on a bill's supplier correction (the slip path exists).
4. **t4, animals:** the tick on the resident correction, with the two-animals question; the screen gains its animals tab.
5. **Stock aliases** move into the table and the delivery loader reads it (`#z04wr` t13).

## 10. What this design does not change

`supplier_payees` and its slip tick stay as shipped; the slip matcher is untouched; no screen is built here; nothing is loaded into any database; the blood work and stock files stay until the tables exist.
