# The welcome video is recorded by a script, through Chrome's own encoder

`scripts/welcome-video.mjs` records `docs/onboarding/welcome-video-script.md` from the real app on dev (#wlcme t3).

- **No Playwright recorder.** `recordVideo` needs an ffmpeg downloaded from Playwright's servers and none is on this PC.
  The script takes Chrome's screencast frames through `playwright-core` and encodes them with Chrome's MediaRecorder:
  no download, no dependency, and an MP4 rather than VP8. It needs installed Chrome or Edge.
- **The script file is the source** of caption text, scene order and scene length. Actions on screen are in the recorder.
- **Loading between pages is cut**: the recorder pauses, and the caption clock with it.
- **Changed for the camera**, and only in the recorded browser: the dev badge, strip and Next overlay are hidden; the
  throwaway login is shown as `Sample Admin` / `admin@example.com`; the light theme; a pointer dot is drawn.
- **Two app faults are masked, not fixed** (remove the masks when they are): the Drive warning says the holding area is
  full for a shelter with no `drive_holding` row (`src/lib/holding/notice.ts`, a null cap compares as 0), and the manual's
  introduction says "the Lanna Care for Animals app".
- The video is not committed (about 13 MB, and it is replaced whenever a screen changes). The caption files are.
