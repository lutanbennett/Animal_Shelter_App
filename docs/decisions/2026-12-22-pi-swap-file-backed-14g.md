# Pi swap: 14 GB of file-backed swap, judged from /proc/swaps (#pimem t1, t2)

- `setup.sh` step 2b now creates `/swapfile2` (4 GB) and `/swapfile3` (10 GB), idempotently. The live Pi carries exactly that and builds fine; 4 GB of file swap was what the 0.59.3 build died on.
- `deploy-pi.sh` sums only `file`-type rows of `/proc/swaps` (zram is type `partition`, compressed RAM, and once let a Pi that could not build pass). Minimum 13 GiB, so the 14 GiB set-up passes with slack. `SWAPS` replaces `MEMINFO` as the test override.
- Fixture proof: zram + one 4 GB file gives exit 2; zram + 4 GB + 10 GB gives exit 0.
- Not run on the Pi. t3 is Lutan's.
