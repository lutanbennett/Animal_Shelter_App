# The wording is data, loaded when a page needs it (#cfsiz t4, t2)

**Measured on test deploys, 2026-12-27.** `main` (with #2853) uploads **31,517 KiB**; this change uploads
**23,683 KiB**, 7.7 MiB less (36% of Cloudflare's 64 MiB). The server build holds no dictionary chunk.

## What it is

- `src/lib/i18n/dictionaries/*.ts` are still the files a person edits. `scripts/build-content.mjs` writes each
  language as `.content/<hash>/{en,th,lo}.json`, the same way #2853 handles the manual and release notes, and
  `getDictionary()` (now async) reads it. One language is read once per process.
- The browser is unchanged: it still fetches its language as its own chunk, which costs the Worker nothing.
- **A function phrase is written as data** by `scripts/lib/dictionary-data.mjs`, from the function's own source:
  `(n: number) => n === 1 ? "1 file" : `${n} files`` becomes
  `{"§": [["n"], ["?", ["b","===",["v","n"],1], "1 file", ["t","",["v","n"]," files"]]]}`: parameters, then a
  small expression tree. `src/lib/i18n/interpret.ts` reads it back into a function at the point of use. No
  `eval`, which the Worker forbids.
- **Only the constructs listed in the compiler are understood** (templates, choices, comparisons, a few string
  and array methods, `const`/`if`/`return`). A new phrase using anything else **fails the build**, naming the
  key, rather than showing something else. Add it to the compiler and the interpreter together.
- `src/lib/i18n/dictionary-data.test.mjs` renders every key in en, th and lo from the source and from the data
  and compares them, with every choice inside a phrase taken both ways. It also fails if a file in `src/`
  imports a dictionary's values: one static import puts that whole language back into the program.

## Two traps

- The build drops an unreachable `import()` only when it sits **inside** the `if` block that is false. After
  an early return it is kept, and the first test deploy of this change saved nothing for that reason.
- #2835 (`2026-12-26-dictionary-copies-per-layer.md`) found three copies because each Next layer bundles its
  own. There are now none, so its cost is gone.

## Cost

Reading a language costs a few tens of milliseconds, once per process (17 ms parse and 10 ms rebuild for
English on the development PC). The Pi renders the pages, so this matters only on the Worker fallback.

**The Worker fallback is over the free plan's CPU limit with or without this change.** With the Pi bypassed
(`--no-pi`) the same signed-in loop gave 5 of 19 requests `exceededCpu` on this branch and 5 of 18 on
`main`, each shown to the visitor as Cloudflare error 1102. That is `docs/pi-hosting.md`'s known limit.
