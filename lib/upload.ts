/**
 * Image helpers for server-side uploads to YouCam File API.
 * Always send clean JPEG/PNG bytes — never data-URLs, blob: URLs, or JSON blobs.
 */

import { assertSkinImageDims, type ImageDims } from "@/lib/image-dims";

/** Strip data-URL prefix + whitespace/newlines. Returns raw base64 only. */
export function cleanBase64(raw: string): string {
  let s = raw.trim();
  if (s.startsWith("blob:")) {
    throw new Error(
      "Received a blob: URL — pass File/Blob bytes or raw base64, not an object URL.",
    );
  }
  if (s.startsWith("http://") || s.startsWith("https://")) {
    throw new Error(
      "Received an http(s) URL as imageBase64 — use garmentImageUrl for remote URLs, or upload bytes.",
    );
  }
  const dataIdx = s.indexOf("base64,");
  if (s.startsWith("data:") && dataIdx !== -1) {
    s = s.slice(dataIdx + "base64,".length);
  } else if (s.startsWith("data:")) {
    const comma = s.indexOf(",");
    if (comma !== -1) s = s.slice(comma + 1);
  }
  // Remove whitespace / newlines that break Buffer.from(..., "base64")
  return s.replace(/\s+/g, "");
}

export function stripDataUrlPrefix(data: string): string {
  return cleanBase64(data);
}

export function base64ToBuffer(imageBase64: string): Buffer {
  const clean = cleanBase64(imageBase64);
  const buffer = Buffer.from(clean, "base64");
  if (buffer.byteLength < 100) {
    throw new Error("Decoded image is empty or too small — base64 may be mangled.");
  }
  return buffer;
}

/** Ensure buffer is a real JPEG or PNG (not HTML/JSON/SVG). */
export function assertDecodableImage(
  buffer: Buffer,
  role: "person" | "garment",
): "image/jpg" | "image/png" {
  const isJpeg = buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
  const isPng =
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47;

  if (isJpeg) return "image/jpg";
  if (isPng) return "image/png";

  const head = buffer.subarray(0, 32).toString("utf8");
  throw new Error(
    `${role} image could not be decoded: bytes are not JPEG/PNG ` +
      `(got magic "${head.slice(0, 16).replace(/[^\x20-\x7e]/g, "?")}"). ` +
      `Send raw base64 of a real photo — not a data-URL, SVG, or blob URL.`,
  );
}

/** Reject undersized skin images with 422 before any YouCam call (saves units). */
export function guardSkinImageBase64(imageBase64: string): ImageDims {
  return assertSkinImageDims(base64ToBuffer(imageBase64));
}

export function normalizeMimeType(mime: string): "image/jpg" | "image/png" {
  if (mime === "image/png") return "image/png";
  return "image/jpg";
}

export function extensionForMime(mime: string): string {
  return mime === "image/png" ? "png" : "jpg";
}
