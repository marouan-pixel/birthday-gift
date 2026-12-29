/**
 * Background music bundled with the site as a static file in `public/music/`.
 *
 * Used as the last-resort loop whenever the admin music library has no track
 * for the current stage, so the experience always has music without any
 * database, upload, or API call.
 *
 * The path is pre-encoded (spaces as %20): assigning it to
 * `HTMLAudioElement.src` keeps the resolved URL byte-identical, which the
 * audio crossfade logic relies on to detect "same track keeps playing".
 */
export const BUNDLED_MUSIC_URL =
  "/music/Arctic%20Monkeys%20-%20I%20Wanna%20Be%20Yours%20(Lyrics).mp3";
