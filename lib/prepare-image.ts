import {
  cropForSkin,
  detectFaceInImage,
  evaluateFrame,
} from "@/lib/face/detector";
import { MAX_LONG_SIDE } from "@/lib/image-limits";

export type ImagePayload = {
  base64: string;
  mimeType: "image/jpeg";
  previewUrl: string;
  cheekRgb: { r: number; g: number; b: number };
  width: number;
  height: number;
};

export type PrepareMode = "skin" | "vto" | "none";

const JPEG_QUALITY = 0.9;

function sampleCheek(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
): { r: number; g: number; b: number } {
  const sampleX = Math.floor(width * 0.35);
  const sampleY = Math.floor(height * 0.42);
  const sampleSize = Math.max(8, Math.floor(Math.min(width, height) * 0.06));
  const pixels = ctx.getImageData(sampleX, sampleY, sampleSize, sampleSize).data;
  let r = 0;
  let g = 0;
  let b = 0;
  let count = 0;
  for (let i = 0; i < pixels.length; i += 4) {
    r += pixels[i];
    g += pixels[i + 1];
    b += pixels[i + 2];
    count += 1;
  }
  return {
    r: Math.round(r / count),
    g: Math.round(g / count),
    b: Math.round(b / count),
  };
}

async function blobToPayload(blob: Blob): Promise<ImagePayload> {
  const bitmap = await createImageBitmap(blob);
  const canvas = document.createElement("canvas");
  canvas.width = bitmap.width;
  canvas.height = bitmap.height;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    bitmap.close();
    throw new Error("Could not prepare your photo.");
  }
  ctx.drawImage(bitmap, 0, 0);
  bitmap.close();

  const cheekRgb = sampleCheek(ctx, canvas.width, canvas.height);
  const dataUrl = canvas.toDataURL("image/jpeg", JPEG_QUALITY);
  return {
    base64: dataUrl.split(",")[1] ?? "",
    mimeType: "image/jpeg",
    previewUrl: dataUrl,
    cheekRgb,
    width: canvas.width,
    height: canvas.height,
  };
}

/**
 * Gallery / camera pipeline.
 * Skin: detect face → evaluate crop viability → auto-crop for the API.
 * VTO: light torso check (face shouldn't dominate).
 * none: encode only (already cropped from live camera).
 */
export async function prepareImageFromBlob(
  source: Blob,
  mode: PrepareMode,
): Promise<ImagePayload> {
  if (mode === "none") {
    return blobToPayload(source);
  }

  const bitmap = await createImageBitmap(
    source,
    { imageOrientation: "from-image" } as ImageBitmapOptions,
  );

  let width = bitmap.width;
  let height = bitmap.height;
  const longSide = Math.max(width, height);

  if (longSide > MAX_LONG_SIDE) {
    const scale = MAX_LONG_SIDE / longSide;
    width = Math.round(width * scale);
    height = Math.round(height * scale);
  }

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    bitmap.close();
    throw new Error("Could not prepare your photo.");
  }
  ctx.drawImage(bitmap, 0, 0, width, height);
  bitmap.close();

  if (mode === "skin") {
    const face = await detectFaceInImage(canvas);
    const check = evaluateFrame(face, width, height);
    if (!check.ok) {
      throw new Error(check.hint);
    }
    const cropped = await cropForSkin(canvas, check.face, width, height);
    return blobToPayload(cropped);
  }

  if (mode === "vto") {
    // Soft check: reject extreme close-ups that look like face-only crops
    try {
      const face = await detectFaceInImage(canvas);
      if (face) {
        const faceFrac = face.w / width;
        if (faceFrac > 0.55) {
          throw new Error(
            "This looks like a close-up. Step back so your head and shoulders are both in the shot.",
          );
        }
      }
    } catch (err) {
      if (err instanceof Error && err.message.includes("Step back")) throw err;
      // Detector unavailable — continue with the photo
    }
  }

  const cheekRgb = sampleCheek(ctx, width, height);
  const dataUrl = canvas.toDataURL("image/jpeg", JPEG_QUALITY);
  return {
    base64: dataUrl.split(",")[1] ?? "",
    mimeType: "image/jpeg",
    previewUrl: dataUrl,
    cheekRgb,
    width,
    height,
  };
}
