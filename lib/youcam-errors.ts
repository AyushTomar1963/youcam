/**
 * Friendly recovery tips for photo / analysis errors.
 */

const TIPS: Record<string, string> = {
  error_src_face_out_of_bound:
    "Part of your face is cut off — back up so your whole face is in the frame.",
  error_src_face_too_small:
    "You’re a bit far away — move closer so your face fills most of the photo.",
  error_below_min_image_size:
    "This photo is too low-resolution. Try another one with better quality.",
  error_exceed_max_image_size:
    "This photo is too large. Try a smaller version or take a new one.",
  error_no_face:
    "We couldn’t find a face. Brighter light, no sunglasses, look straight ahead.",
  error_lighting_dark:
    "It’s too dark — face a window or turn on a lamp so your face is evenly lit.",
  error_decode_image:
    "We couldn’t read that photo. Try a regular JPG or PNG from your camera roll.",
  error_download_image:
    "Something went wrong loading an outfit image. Pick another piece and try again.",
  error_apply_region_mismatch:
    "This piece needs a standing photo with your shoulders in frame.",
  error_nsfw_content_detected:
    "This photo couldn’t be used. Please try a different one.",
  DECODE_LOCAL:
    "We couldn’t read that photo. Try a JPG or PNG from your camera.",
  IMAGE_TOO_SMALL:
    "This photo is too small. Try a clearer, higher-quality shot.",
};

export function tipForYouCamError(code?: string, fallback?: string): string {
  if (code && TIPS[code]) return TIPS[code];
  if (fallback && !fallback.includes(`[${code}]`)) return fallback;
  if (fallback) {
    return fallback
      .replace(/\s*\[error_[^\]]+\]\s*/gi, " ")
      .replace(/\s*\(error_[^)]+\)\s*/gi, " ")
      .trim();
  }
  return "Something went wrong with the photo. Try a clearer shot looking straight ahead.";
}
