# The Files page takes a sentence, without AI (#fchat t3), 2026-12-30

- **A filter, never files.** `?ask=` is read by `src/lib/files/sentence-words.ts` (over the shared `src/lib/search/sentence.ts`) and redirects to the page's ordinary address filters. Every query runs as the asker, so a login with only the browse card gets an empty list and no hint. Proof: `node scripts/prove-files-sentence.mjs --port <dev port>`.
- **New filters:** `from`/`to`, `area=bills`, `zone`, `animal`, `profile`. Zone, animal and profile picture are facts about residents, so `ask.ts` looks the ids up (zone from `resident_current_state`) and asks `file_index` in chunks of 100. No migration.
- **Names are read under the asker's cards.** With no card for animals or zones their names are just "not understood".
- **Not understood, and said so:** species ("dogs"), "videos", amounts, part of a zone's name ("front zone" for "Front Zone - White"), anything after "not".
- **"photos" and "documents" do not narrow by kind of file.** "resident photos" is every file on an animal that the login may see.
- **The shared reader gained options** (words, filler, command words, amounts off); bills uses the defaults.
- **"from last month" is now that month** (also "from yesterday", "from last week"), on bills too: it used to mean everything since its first day. "since last month" still runs on to today, and "from March" still means from 1 March onwards.
