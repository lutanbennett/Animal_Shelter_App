/**
 * What the anonymous update form on the public adoption page accepts (#adupd). Plain constants, no imports: the client
 * form, the server action and the photo route all load this file.
 */

/** Which animal the visitor says it is about, in their own words. Matches `about`'s check in 0482. */
export const WEBSITE_UPDATE_ABOUT_MAX_CHARS = 200;
/** Their name, if they give one. Matches `sender_name`'s check in 0482. */
export const WEBSITE_UPDATE_NAME_MAX_CHARS = 200;
/** Their email, if they give one. Matches `sender_email`'s check in 0482. */
export const WEBSITE_UPDATE_EMAIL_MAX_CHARS = 320;
/** The news itself. Matches `note`'s check in 0482. */
export const WEBSITE_UPDATE_NOTE_MAX_CHARS = 4000;
/**
 * Photos one submission may carry. Lower than the signed-in portal's six: this form has no account behind it, so every
 * file is an unauthenticated write to the shelter's Drive, and the review queue has to stay readable.
 */
export const WEBSITE_UPDATE_MAX_FILES = 3;
/** A photo. The same 15 MB every other upload path allows (src/lib/uploads/limits.ts); a phone photo is 2-6 MB. */
export const WEBSITE_UPDATE_MAX_PHOTO_BYTES = 15 * 1024 * 1024;
/**
 * A video, which (unlike a photo) is a big body. It passes through the app to Drive in one request, so the limit is
 * what a Worker request can carry, not the signed-in portal's 150 MB resumable path. About 40 s of phone video.
 */
export const WEBSITE_UPDATE_MAX_VIDEO_BYTES = 40 * 1024 * 1024;
/**
 * How long after the words were sent a photo may still be added to them. The submission's own id is what the photo
 * route is shown, so this window is what keeps that id from being a standing write permit (see the route's own note).
 */
export const WEBSITE_UPDATE_PHOTO_WINDOW_MS = 20 * 60 * 1000;
/** Submissions one caller may send per window, and the window. Enough for a proud owner; too few to flood the queue. */
export const WEBSITE_UPDATE_SENDS_PER_WINDOW = 5;
export const WEBSITE_UPDATE_SEND_WINDOW_MS = 10 * 60 * 1000;
/** Photos one caller may post per window. Three per submission, so this allows several submissions' worth. */
export const WEBSITE_UPDATE_PHOTOS_PER_WINDOW = 20;
