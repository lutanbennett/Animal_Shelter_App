# Lao wording finished: no phrase falls back to English (#mulng t13)

**Machine draft. No Lao speaker has read any of it.** Written by Claude straight into the files on 2026-12-27, at
Lutan's request (*"have a burst of you doing the translation as opposed to using up the cloudflare tokens"*). Nothing
went through Cloudflare and no model ran on the development PC.

## The count

Counted by walking every leaf of `en.ts` (strings and functions, array entries included) and comparing it with the
merged Lao dictionary (`lo.ts`'s default export):

| | Leaves in `en.ts` | Still English in Lao |
|---|---|---|
| Start of the day (`origin/main` at `4842f5ba5`) | 10,658 | 5,200 |
| End (this branch) | 10,658 | **0** |

The task's notes said "about 4,700 of 10,139". That figure was keys written against a leaf count taken on 26 December;
`en.ts` has grown since (the product pages, paid-until, the read-only notice) and entries inside arrays were not being
reached at all (below). Covered at the start by this walk: 5,458, against the notes' "about 5,415", so the two methods
agree to within the day's additions.

Of the 9,138 strings, 3 are empty in English (nothing to translate) and **120 read the same in both languages on
purpose**: LINE, Facebook, PromptPay and the like, CSV file names and column headings, the sample animal names and page
addresses on the product pages, and `{shelter}` on its own. All 1,520 functions have a Lao version.

## Arrays could not be translated before today

`lo.ts` merges the Lao over the English with `overlay()`. It used to treat an array as a single value, so a Lao entry
for `privacy.sections.0.heading` would have turned the whole `sections` array into an object and broken the page. That is
why the privacy notice, the product site's questions and feature pages, the weekday names and the "what recording a death
does" lists were all still English. `overlay()` now keeps an array an array and merges entry by entry. Checked: all 194
arrays in `en.ts` are still arrays of the same length in the Lao dictionary.

## Where it is

`lo-areas/` gained `public1`, `public2` (the public website, done first as asked), `core`, `app`, `residents2`, `giving`,
`social`, `files`, `admin11`, `ops` and `rest`, wired in `index.ts`. Same shape as before: a flat map of dotted `en.ts`
paths to Lao text, with the functions in a second map.

## Choices

- Terms follow the earlier areas (ສັດ resident, ຄອກ enclosure, ບັດ card, ບົດບາດ role, ສູນ shelter).
- Lao has no plural, so a phrase that chose between "1 photo" and "n photos" is one Lao phrase. Every function keeps the
  English argument count and order; the existing test checks that.
- Every `{placeholder}` is kept as written. The one Thai-script phrase in English (the Thai name of the Department of
  Livestock Development on the international adoption page) is written in English, because the Lao test refuses Thai
  script.
- A phrase a person never reads as language is left as it is: file names, the product pages' section addresses
  (`slug`), brand names.
- "Thai" in a phrase stays "Thai" in Lao (ໄທ). Several screens say "Thai" where they now mean "the other language"; that
  is the English wording's to fix, not the translation's.

## Not covered, and never part of the count

The manual (`src/lib/manual/`) and the release notes are English only. A phrase added to `en.ts` after today falls back
to English until its Lao is written; nothing fails when that happens.

## Still owed

A Lao speaker's read of all of it. The least certain parts are the accounting words (void, reconciliation, deposit), the
veterinary words, and the product site's sales pages.
