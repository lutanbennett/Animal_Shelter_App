# The welcome video is a file in the repository, and the Worker cuts it into ranges

#wlcme t4. Replaces one line of `2026-12-28-welcome-video-recording.md`: the video **is** now committed.

- **Served from `public/onboarding/`** (MP4, two caption files, a poster frame). It is the same for every shelter and every
  environment, needs no upload and no account. A shelter's Drive is per shelter, and nothing else here hosts files.
- **The cost:** about 13 MB of git history each time it is recorded again. If it is re-recorded often, move it to object storage.
- **Public, so checked frame by frame:** only the invented shelter, `Sample Admin` and `example.com` addresses. One scene shows a
  temporary password for `sample.person@example.com`; the recorder deletes that login when it finishes (dev count read: 0).
- **Ranges:** Cloudflare's asset server answered `Range: bytes=0-1` with 200 and the whole 13 MB (measured with `wrangler dev`),
  and iPhones need 206. `/onboarding/welcome-video.mp4` is in `run_worker_first` and `worker/asset-range.mjs` answers it.
  `next start` and `next dev` handle ranges themselves.
- **Nothing downloads until play** (`preload="none"` and a poster), since the Home page panel is opened on phones.
- **Not established:** playback on a real iPhone, and the range answer on a deployed Worker.
