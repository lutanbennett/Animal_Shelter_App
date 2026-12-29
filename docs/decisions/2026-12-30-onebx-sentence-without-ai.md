# A sentence on All bills becomes filters, without AI (#onebx t3), 2026-12-30

- **Where it lives.** `src/lib/search/sentence.ts` is pure and knows nothing of bills: text, today and a list of named things (kind, id, names) in; dates, amounts, matches and unread parts out. #fchat and #onebx t4 pass their own names. `src/app/bills/list/ask.ts` supplies categories, suppliers and animals under the asker's cards.
- **A sentence sets the existing filters and nothing else.** The page redirects to the ordinary filter address plus `said=`, so paging, "back to the list" and removing a chip all work as before. A new sentence replaces the filters; narrowing the current list is t9.
- **Not a sentence:** one word, exactly a name, an invoice number (also after "invoice no."), or words with no date, amount or command word ("dog food"). These search as before.
- **Not guessed, and listed as not understood:** an unknown word or name, two animals of one name, a second category, supplier or animal (the list takes one of each), anything after "not"/"except"/ยกเว้น, an impossible date, a number with no "over/under/between". The parts that were read are still applied.
- **A date with no year** is the latest one that has begun; the chip shows the year. Dates are day first. Buddhist years are converted.
- **Names are matched whole** (without "Co., Ltd." or บริษัท/จำกัด). Part of a supplier's name is not matched.
- **"Over" and "under"** are stored as .01 and .99 because the filter includes both ends; the chip turns them back.
- **Thai category words** work only where the category has a Thai label.
