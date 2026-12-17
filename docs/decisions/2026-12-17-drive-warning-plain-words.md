# The Drive warning: three states, and the technical text stays under a heading (#drvwd)

- **Three headlines, not two.** `failed` is Google not answering (try again in a minute), not a connection that stopped
  working; the item read it as the latter. Never connected (Connect), stopped working (Reconnect) and did not answer are
  now separate. `DriveNeverConnectedError` tells the first two apart.
- **The technical text stays** for every state except never connected, under "Details for whoever looks after the system:".
  It is the only clue to which fault it is, and hiding it would send a second person to the logs. It is English only.
  The never-connected refusal is not shown at all: the dictionary line says the same thing.
- **The link** is a prop (`connectHref`), passed only by the Settings page inside its `isAdmin` block, which is what
  `/admin/google-connection` and `/admin/google/start` ask.
- **Not fixed:** the System status Drive tile still shows the thrown English message as its small print, and a shelter on
  the environment's Google settings cannot repair a dead token from the connection page (a new consent is staged).
- The Thai strings have not been read by a Thai speaker.
