"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  cropForSkin,
  detectionToFaceBox,
  evaluateFrame,
  getFaceDetector,
  type FrameCheck,
} from "@/lib/face/detector";
import {
  prepareImageFromBlob,
  type ImagePayload,
  type PrepareMode,
} from "@/lib/prepare-image";

type Props = {
  open: boolean;
  mode: PrepareMode;
  facingMode?: "user" | "environment";
  title?: string;
  tip?: string;
  onClose: () => void;
  onCapture: (payload: ImagePayload) => void;
};

function drawOverlay(
  canvas: HTMLCanvasElement,
  displayW: number,
  displayH: number,
  check: FrameCheck | null,
) {
  canvas.width = displayW;
  canvas.height = displayH;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  ctx.clearRect(0, 0, displayW, displayH);

  const targetW = displayW * 0.5;
  const targetH = targetW * 1.35;
  const cx = displayW / 2;
  const cy = displayH * 0.48;

  ctx.strokeStyle = check?.ok
    ? "rgba(80, 200, 120, 0.95)"
    : "rgba(230, 180, 80, 0.9)";
  ctx.lineWidth = Math.max(3, displayW * 0.006);
  ctx.setLineDash(check?.ok ? [] : [12, 8]);
  ctx.beginPath();
  ctx.ellipse(cx, cy, targetW / 2, targetH / 2, 0, 0, Math.PI * 2);
  ctx.stroke();
}

/**
 * Skin: live oval guide + manual “Take photo” (no auto-snap).
 * Body: manual capture.
 */
export function CameraCapture({
  open,
  mode,
  facingMode = "user",
  title = "Take a photo",
  tip,
  onClose,
  onCapture,
}: Props) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const overlayRef = useRef<HTMLCanvasElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const statusRef = useRef<FrameCheck | null>(null);
  const lastUiUpdateRef = useRef(0);
  const onCaptureRef = useRef(onCapture);
  const onCloseRef = useRef(onClose);
  onCaptureRef.current = onCapture;
  onCloseRef.current = onClose;

  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [ready, setReady] = useState(false);
  const [framedOk, setFramedOk] = useState(false);
  const [hint, setHint] = useState("Getting ready…");

  const stopStream = useCallback(() => {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    setReady(false);
  }, []);

  const handleClose = useCallback(() => {
    stopStream();
    onCloseRef.current();
  }, [stopStream]);

  useEffect(() => {
    if (!open) {
      stopStream();
      statusRef.current = null;
      setFramedOk(false);
      setHint("Getting ready…");
      return;
    }

    // Prevent background scroll / accidental nav taps under the modal
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    let cancelled = false;
    let raf = 0;
    setError(null);
    setBusy(false);
    setFramedOk(false);
    setHint("Starting camera…");

    (async () => {
      try {
        if (!navigator.mediaDevices?.getUserMedia) {
          throw new Error("Camera isn’t available here. Upload a photo instead.");
        }

        const stream = await navigator.mediaDevices.getUserMedia({
          audio: false,
          video: {
            facingMode: { ideal: facingMode },
            width: { ideal: mode === "skin" ? 1920 : 1280 },
            height: { ideal: mode === "skin" ? 1080 : 1280 },
          },
        });

        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }

        streamRef.current = stream;
        const video = videoRef.current;
        if (!video) return;
        video.srcObject = stream;
        await video.play();
        if (cancelled) return;
        setReady(true);
        setHint(
          mode === "skin"
            ? "Line your face up with the oval, then tap Take photo"
            : (tip ?? "Head and shoulders in the shot"),
        );

        if (mode !== "skin") return;

        const detector = await getFaceDetector("VIDEO");
        if (cancelled) return;

        const tick = () => {
          if (cancelled) return;
          const v = videoRef.current;
          const overlay = overlayRef.current;
          if (!v || !overlay) {
            raf = requestAnimationFrame(tick);
            return;
          }

          const w = v.videoWidth;
          const h = v.videoHeight;
          if (w && h) {
            const result = detector.detectForVideo(v, performance.now());
            const face = detectionToFaceBox(result.detections[0]);
            const check = evaluateFrame(face, w, h);
            statusRef.current = check;

            const rect = v.getBoundingClientRect();
            drawOverlay(overlay, rect.width, rect.height, check);

            // Throttle React updates so taps stay responsive
            const now = performance.now();
            if (now - lastUiUpdateRef.current > 150) {
              lastUiUpdateRef.current = now;
              setFramedOk(check.ok);
              setHint(check.hint);
            }
          }

          raf = requestAnimationFrame(tick);
        };

        raf = requestAnimationFrame(tick);
      } catch (err) {
        const msg =
          err instanceof DOMException && err.name === "NotAllowedError"
            ? "Camera permission was blocked. Allow access, or upload a photo instead."
            : err instanceof Error
              ? err.message
              : "Could not open the camera.";
        setError(msg);
      }
    })();

    return () => {
      cancelled = true;
      cancelAnimationFrame(raf);
      document.body.style.overflow = prevOverflow;
      stopStream();
    };
  }, [open, facingMode, mode, tip, stopStream]);

  const takePhoto = async () => {
    const video = videoRef.current;
    if (!video || !ready || busy) return;

    setBusy(true);
    setError(null);
    try {
      const w = video.videoWidth;
      const h = video.videoHeight;

      if (mode === "skin") {
        const detector = await getFaceDetector("VIDEO");
        const result = detector.detectForVideo(video, performance.now());
        const face = detectionToFaceBox(result.detections[0]);
        const check = evaluateFrame(face, w, h);
        if (!check.ok) {
          throw new Error(check.hint);
        }
        const blob = await cropForSkin(video, check.face, w, h);
        const payload = await prepareImageFromBlob(blob, "none");
        stopStream();
        onCaptureRef.current(payload);
        onCloseRef.current();
        return;
      }

      const canvas = document.createElement("canvas");
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("Could not capture. Try again.");
      ctx.drawImage(video, 0, 0, w, h);
      const blob = await new Promise<Blob>((resolve, reject) => {
        canvas.toBlob(
          (b) => (b ? resolve(b) : reject(new Error("Could not capture."))),
          "image/jpeg",
          0.92,
        );
      });
      // Skip slow face re-check on live capture — gallery upload still validates.
      const payload = await prepareImageFromBlob(blob, "none");
      stopStream();
      onCaptureRef.current(payload);
      onCloseRef.current();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not use this photo.");
    } finally {
      setBusy(false);
    }
  };

  if (!open) return null;

  // Always allow Take photo once the camera is ready — validate on tap
  // so the button never stays stuck disabled behind a strict framing gate.
  const canSnap = ready && !busy;

  return (
    <div
      className="fixed inset-0 z-[100] flex items-end justify-center bg-black/60 p-4 sm:items-center"
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onClick={(e) => {
        if (e.target === e.currentTarget) handleClose();
      }}
    >
      <div
        className="w-full max-w-md overflow-hidden rounded-3xl bg-[var(--surface)] shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-[var(--line)] px-4 py-3">
          <h2 className="font-[family-name:var(--font-display)] text-lg text-[var(--ink)]">
            {title}
          </h2>
          <button
            type="button"
            onClick={handleClose}
            className="relative z-10 rounded-lg px-3 py-2 text-sm text-[var(--muted)] hover:bg-[var(--wash)]"
          >
            Close
          </button>
        </div>

        <div className="relative aspect-[3/4] bg-black">
          {/* eslint-disable-next-line jsx-a11y/media-has-caption */}
          <video
            ref={videoRef}
            playsInline
            muted
            className={`h-full w-full object-cover ${facingMode === "user" ? "scale-x-[-1]" : ""}`}
          />
          {mode === "skin" ? (
            <canvas
              ref={overlayRef}
              className={`pointer-events-none absolute inset-0 h-full w-full ${
                facingMode === "user" ? "scale-x-[-1]" : ""
              }`}
            />
          ) : null}
          {!ready && !error ? (
            <div className="absolute inset-0 flex items-center justify-center text-sm text-white/80">
              Starting camera…
            </div>
          ) : null}
        </div>

        <p
          className={`px-4 pt-3 text-center text-sm ${
            framedOk ? "text-emerald-700" : "text-[var(--muted)]"
          }`}
        >
          {busy ? "Preparing your photo…" : hint}
        </p>

        {error ? (
          <p className="px-4 pt-2 text-center text-sm text-[var(--danger)]" role="alert">
            {error}
          </p>
        ) : null}

        <div className="flex gap-3 p-4">
          <button
            type="button"
            onClick={handleClose}
            className="rounded-2xl border border-[var(--line)] px-4 py-3 text-sm text-[var(--muted)] hover:bg-[var(--wash)]"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={!canSnap}
            onClick={() => void takePhoto()}
            className="relative z-10 flex-1 rounded-2xl bg-[var(--accent)] px-4 py-3 text-sm font-medium text-white transition hover:opacity-90 disabled:opacity-40"
          >
            {busy ? "Working…" : "Take photo"}
          </button>
        </div>
      </div>
    </div>
  );
}
