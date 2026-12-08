# Local production dumps: keep three, report the rest, delete none (#bkprn)

**Retention: the newest 3 dumps of an environment** in the `--local` folder
(`LOCAL_KEEP` in `scripts/lib/local-dump-report.mjs`). Three rather than two: the
one just made for the change in hand, the one before the previous change, and one
more in case that previous change is what is being undone. The cost of the third
is one small file.

**The script reports and never deletes.** After writing a `--local` dump,
`backup.mjs` names each older dump with its age, marked NOT deleted. There is no
flag, prompt or `--yes`: the files are the operator's. `--local-copy` keeps its
own pruning, because there Drive holds the confirmed copy; `--local` has none.

- Only a name that is exactly `lannacare-<this env>-<timestamp>.dump.age` is
  counted or named. A renamed copy, another environment's dump or any other file
  is ignored.
- Age comes from the name. Files are listed, not opened or statted.
- `--keep` and `--keep-days` do not change this report; it is a fixed default.
- A report that cannot list the folder warns and leaves the backup successful.
- Three or fewer prints nothing.

The local dump stays local (`#bkwho`): nothing here uploads it.
