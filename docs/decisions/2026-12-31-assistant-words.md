# Home page sentence misses fixed, and the prompt reworded (#snmis t1, #askwd t1)

**Score** on the kept sentences (`navigate-sentences.json`, unedited): **40/40** (English 22/22, Thai 18/18). The fair, blind
figure is still **22/40** (`2026-12-31-gotxt-sentence-score.md`); 30/40 was after the first fixes. 40/40 is **not blind**: every
fix was made from these misses, so it says nothing about sentences nobody has written yet. The floor in the test is now 22 and 18.

**What changed**
- The booking card no longer claims a bill ("a bill from the vet") or "when are the vet visits", **only when no resident is named**.
  The move card likewise leaves "put in a bill" alone.
- A settings page (`/admin/...`) ranks below a same-named working page unless the sentence asks for settings, setup, import or admin.
- "แจ้งซ่อม" (report a repair) outweighs the thing also named (the kennel).
- Everyday words added for suppliers, upcoming visits, the medicine round and photos waiting; "photos waiting" moved from the
  resident-photos queue to the Photos to approve page.
- Prompt: "What are we working on?", Thai "เรากำลังทำอะไรกันอยู่?", Lao "ພວກເຮົາກຳລັງເຮັດຫຍັງກັນ?". **The Thai and Lao are
  unchecked by a speaker.**
