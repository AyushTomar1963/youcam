/**
 * Lightweight JPEG/PNG dimension probe — server-only (Buffer).
 * SD Skin Analysis: short side ≥ 480 (docs). Face-ratio checks run client-side.
 */

import { MAX_LONG_SIDE, SKIN_MIN_SHORT_SIDE } from "@/lib/image-limits";

export type ImageDims = { width: number; height: number };

export { MAX_LONG_SIDE, SKIN_MIN_SHORT_SIDE };

export function getImageDimensions(buffer: Buffer): ImageDims | null {
  if (buffer.length < 24) return null;

  if (
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47
  ) {
    const width = buffer.readUInt32BE(16);
    const height = buffer.readUInt32BE(20);
    if (width > 0 && height > 0) return { width, height };
    return null;
  }

  if (buffer[0] === 0xff && buffer[1] === 0xd8) {
    let offset = 2;
    while (offset + 9 < buffer.length) {
      if (buffer[offset] !== 0xff) {
        offset += 1;
        continue;
      }
      const marker = buffer[offset + 1];
      if (marker === 0xd8 || marker === 0xd9) {
        offset += 2;
        continue;
      }
      const length = buffer.readUInt16BE(offset + 2);
      if (
        (marker >= 0xc0 && marker <= 0xc3) ||
        (marker >= 0xc5 && marker <= 0xc7) ||
        (marker >= 0xc9 && marker <= 0xcb) ||
        (marker >= 0xcd && marker <= 0xcf)
      ) {
        const height = buffer.readUInt16BE(offset + 5);
        const width = buffer.readUInt16BE(offset + 7);
        if (width > 0 && height > 0) return { width, height };
        return null;
      }
      offset += 2 + length;
    }
  }

  return null;
}

export function assertSkinImageDims(buffer: Buffer): ImageDims {
  const dims = getImageDimensions(buffer);
  if (!dims) {
    throw new Error("Could not read image dimensions. Use a JPG or PNG.");
  }

  const shortSide = Math.min(dims.width, dims.height);
  const longSide = Math.max(dims.width, dims.height);

  if (longSide > MAX_LONG_SIDE) {
    throw new Error(
      `Image is too large (${dims.width}×${dims.height}). Max long side is ${MAX_LONG_SIDE}px.`,
    );
  }

  if (shortSide < SKIN_MIN_SHORT_SIDE) {
    throw new Error(
      `Image too small (${dims.width}×${dims.height}). Short side must be at least ${SKIN_MIN_SHORT_SIDE}px (SD Skin Analysis).`,
    );
  }

  return dims;
}
