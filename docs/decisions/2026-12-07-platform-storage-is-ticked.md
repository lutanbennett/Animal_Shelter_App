# Whose storage a shelter is on is ticked, not guessed (#shqta fix)

0496 read "on platform storage" as `uses_environment_google` with no connection of its own. Lanna's move to the platform
account (2026-12-06) wrote such a connection, so the shelter the gauge was built for read as being on its own Google.

Lutan chose a tickbox, "Uses CooperJaidee storage", on the console (0497). The move scripts set and clear it. The
migration ticks, once, any shelter whose live connection is the platform account. The backfill counts every ticked shelter.
The platform-storage line in 2026-12-07-storage-allocation-gauge.md is superseded by this file.
