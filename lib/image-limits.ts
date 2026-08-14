/** Image size limits from Perfect Corp Skin Analysis docs (SD actions). */
/** SD skincare: short side ≥ 480. HD would be 1080 — we use SD dst_actions. */
export const SKIN_MIN_SHORT_SIDE = 480;
/** Docs: long side auto-resized past 2560; hard cap we enforce client-side. */
export const MAX_LONG_SIDE = 4096;
/** Docs: face width must be > 60% of image width. */
export const SKIN_MIN_FACE_WIDTH_RATIO = 0.6;
