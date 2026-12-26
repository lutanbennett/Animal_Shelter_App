# Text navigation: type where you want to go (#gotxt t1, t2)

Lutan, 2026-12-26: add navigation prompts to the text assistant until AI is in production.

- **Catalogue source:** `buildNavCatalogue(perms)` (`src/lib/assistant/navigate-catalogue.ts`) walks `ROUTES` and keeps what `canOpen` allows, so a page outside the login's cards is never offered (Admin through its own short-circuit). Titles are the registry's own labels in English and Thai. The only hand-written thing is `EVERYDAY_WORDS`, by path. No second list of pages. A later model picks from the same list (#ainav t5/t9).
- **Scoring (`navigate.ts`, words not meaning):** a phrase (title, Thai title or everyday word) scores when all its words are in the sentence (English, stemmed, filler dropped) or it appears as text (Thai): 10 per word plus its length. A page's score is its best phrase. A form (`/new`, "Add ...") scores only if the sentence has an add cue (add, new, create, เพิ่ม, สร้าง, ใหม่) and loses to its list otherwise. Minimum 12. A top score 8 clear of the second opens the page; otherwise up to three within 8 are offered; none says so and points to the menu.
- **Residents:** by name (English or Thai) from the rows the login may already read, only with a page word (page, record, profile, open, หน้า, ประวัติ ...), so "Panda ate well" is not a navigation.
- **Order:** navigation runs only for a sentence the 15 keyword requests (`parseRequest`) do not claim, and before the model, so every existing request behaves exactly as before.
- **Which surfaces:** the assistant conversation everywhere it is drawn: Admin Home box, `/assistant`, and the header slide-over. Other roles' homes have no box, so they get it through the header.
- **Saves nothing:** it only calls `router.push` and shows links.
- **Limit:** words, not meaning; an unusual sentence gets "not sure". Not done: t3 (40-sentence check), and a check listing pages with no everyday words.
