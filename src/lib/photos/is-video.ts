/** The video extensions record_attachment refuses the profile picture by (0306/0313). */
const VIDEO_NAME = /\.(mp4|mov|m4v|webm|mkv|avi|3gp|mpg|mpeg|wmv)\s*$/i;

/** By kind or by name: two videos on production are filed with media_kind 'photo' (#phorg t8). */
export function isVideoFile(photo: { media_kind?: string | null; file_name?: string | null }): boolean {
  return photo.media_kind === "video" || VIDEO_NAME.test(photo.file_name ?? "");
}
