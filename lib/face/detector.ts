import {
  FaceDetector,
  FilesetResolver,
  type Detection,
} from "@mediapipe/tasks-vision";

type RunningMode = "IMAGE" | "VIDEO";

const detectors: Partial<Record<RunningMode, FaceDetector>> = {};

export async function getFaceDetector(
  runningMode: RunningMode = "VIDEO",
): Promise<FaceDetector> {
  const existing = detectors[runningMode];
  if (existing) return existing;

  const vision = await FilesetResolver.forVisionTasks(
    "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/wasm",
  );

  const created = await FaceDetector.createFromOptions(vision, {
    baseOptions: {
      modelAssetPath:
        "https://storage.googleapis.com/mediapipe-models/face_detector/blaze_face_short_range/float16/1/blaze_face_short_range.tflite",
      delegate: "GPU",
    },
    runningMode,
  });

  detectors[runningMode] = created;
  return created;
}

export type FaceBox = { x: number; y: number; w: number; h: number };

export type FrameCheck =
  | { ok: true; face: FaceBox; confidence: number; hint: string }
  | { ok: false; reason: string; hint: string; face?: FaceBox };

export function detectionToFaceBox(det: Detection | undefined): FaceBox | null {
  const box = det?.boundingBox;
  if (!box || box.width < 8 || box.height < 8) return null;
  return {
    x: box.originX,
    y: box.originY,
    w: box.width,
    h: box.height,
  };
}

/** BlazeFace hugs eyes/mouth — pad so crop includes forehead + chin. */
export function expandFaceBox(
  face: FaceBox,
  frameW: number,
  frameH: number,
): FaceBox {
  const padX = face.w * 0.4;
  const padTop = face.h * 0.55;
  const padBottom = face.h * 0.4;
  const x = Math.max(0, face.x - padX);
  const y = Math.max(0, face.y - padTop);
  const right = Math.min(frameW, face.x + face.w + padX);
  const bottom = Math.min(frameH, face.y + face.h + padBottom);
  return { x, y, w: Math.max(1, right - x), h: Math.max(1, bottom - y) };
}

/**
 * Soft live check — enables Take photo when a usable face is present.
 * Crop clamping happens in cropForSkin (does not block the button).
 */
export function evaluateFrame(
  rawFace: FaceBox | null,
  frameW: number,
  frameH: number,
): FrameCheck {
  if (!rawFace) {
    return {
      ok: false,
      reason: "no_face",
      hint: "Look at the camera — we need to see your face",
    };
  }

  const face = expandFaceBox(rawFace, frameW, frameH);
  const faceFrac = rawFace.w / frameW; // use raw size for distance hints
  const cx = (rawFace.x + rawFace.w / 2) / frameW;
  const cy = (rawFace.y + rawFace.h / 2) / frameH;

  if (faceFrac < 0.08) {
    return {
      ok: false,
      face,
      reason: "face_too_small_in_frame",
      hint: "Move a little closer",
    };
  }

  if (faceFrac > 0.9) {
    return {
      ok: false,
      face,
      reason: "face_too_close",
      hint: "Back up a bit",
    };
  }

  // Center is guidance only — never block capture for being slightly off
  const offCenter = Math.hypot(cx - 0.5, cy - 0.45);
  const hint =
    offCenter > 0.28
      ? "Center your face in the oval, then tap Take photo"
      : offCenter > 0.16
        ? "Almost — center a bit more, then tap Take photo"
        : "Looking good — tap Take photo when you’re ready";

  return {
    ok: true,
    face,
    confidence: Math.max(0, 1 - offCenter),
    hint,
  };
}

/** Crop around expanded face; clamps to frame edges. */
export async function cropForSkin(
  source: HTMLVideoElement | HTMLImageElement | HTMLCanvasElement,
  face: FaceBox,
  sourceW: number,
  sourceH: number,
): Promise<Blob> {
  const targetFaceFrac = 0.6;
  let cropW = Math.min(Math.max(face.w / targetFaceFrac, face.w * 1.2), sourceW);
  let cropH = Math.min(cropW * 1.35, sourceH);
  if (cropH >= sourceH - 1) {
    cropH = sourceH;
    cropW = Math.min(cropH / 1.35, sourceW);
  }

  const cx = face.x + face.w / 2;
  const cy = face.y + face.h / 2;
  const cropX = Math.max(0, Math.min(sourceW - cropW, cx - cropW / 2));
  const cropY = Math.max(0, Math.min(sourceH - cropH, cy - cropH / 2));

  const scale = Math.max(1, 1280 / Math.max(cropW, cropH));
  const outW = Math.round(cropW * scale);
  const outH = Math.round(cropH * scale);

  const canvas = document.createElement("canvas");
  canvas.width = outW;
  canvas.height = outH;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Could not prepare your photo.");
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(source, cropX, cropY, cropW, cropH, 0, 0, outW, outH);

  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (b) => (b ? resolve(b) : reject(new Error("Could not save the photo."))),
      "image/jpeg",
      0.92,
    );
  });
}

export async function detectFaceInImage(
  source: HTMLImageElement | HTMLCanvasElement,
): Promise<FaceBox | null> {
  const detector = await getFaceDetector("IMAGE");
  const result = detector.detect(source);
  return detectionToFaceBox(result.detections[0]);
}
