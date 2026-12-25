# The five properties and five electricity accounts (#bbase t37, t38)

Decided by Lutan 2026-12-25: five separate properties (Shelter, Guesthouse, Ed's House, Happy Hill, Water pump).

- `scripts/load-properties.mjs` reads the private accounts CSV (main checkout `.local/`, never committed) and creates the
  five `premises` and one `bill_accounts` row per property (supplier `PEA`, kind Electricity, `premises_id` set, the customer number as
  `account_ref`). It matches by name / reference, so a re-run creates nothing. It prints counts only. The UNKNOWN row gets no account.
- No migration: `premises` and `bill_accounts` already hold this.
- Place mapping is by the file's own place text, never the address group alone. The `Don Pao, Mae Wang` group also holds two
  water bills for the dog farm, so a places file written by address would send them to the Water pump. The private places file
  therefore carries only the four unambiguous properties; Water pump electricity is placed by account, in the held-bills load (blimp).
- Water accounts wait on t36 and are not created here.
