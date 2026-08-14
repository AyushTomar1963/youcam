"use client";

import { useCallback, useRef, useState } from "react";
import { CameraCapture } from "@/components/CameraCapture";
import {
  prepareImageFromBlob,
  type ImagePayload,
  type PrepareMode,
} from "@/lib/prepare-image";

export type { ImagePayload };

type Props = {
  onImage: (payload: ImagePayload) => void;
  /** Gallery button label */
  cta?: string;
  /** Camera button label */
  cameraCta?: string;
  hint?: string;
  label?: string;
  disabled?: boolean;
  mode?: PrepareMode;
  enforceSkinMinSize?: boolean;
  cameraTitle?: string;
  cameraTip?: string;
  facingMode?: "user" | "environment";
};

export function ImageUpload({
  onImage,
  cta = "Upload photo",
  cameraCta = "Use camera",
  hint,
  label,
  disabled,
  mode,
  enforceSkinMinSize,
  cameraTitle,
  cameraTip,
  facingMode = "user",
}: Props) {
  const resolvedMode: PrepareMode =
    mode ?? (enforceSkinMinSize === false ? "vto" : "skin");
  const galleryText = cta || label || "Upload photo";
  const tip =
    hint ??
    (resolvedMode === "skin"
      ? "Sit normally — we’ll crop your face for the analysis"
      : resolvedMode === "vto"
        ? "Head and shoulders in the shot, facing the camera"
        : "Take a photo or choose one from your gallery");

  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [cameraOpen, setCameraOpen] = useState(false);

  const handleFile = useCallback(
    async (file: File | null) => {
      if (!file || disabled) return;
      if (!file.type.startsWith("image/")) {
        setError("Please choose a photo (JPG or PNG).");
        return;
      }
      setBusy(true);
      setError(null);
      try {
        const payload = await prepareImageFromBlob(file, resolvedMode);
        onImage(payload);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Couldn’t use that photo.");
      } finally {
        setBusy(false);
      }
    },
    [disabled, onImage, resolvedMode],
  );

  return (
    <div className="w-full">
      <div
        onDragOver={(e) => {
          e.preventDefault();
          if (!disabled) setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          if (!disabled) void handleFile(e.dataTransfer.files?.[0] ?? null);
        }}
        className={`rounded-2xl border-2 border-dashed px-5 py-8 text-center transition ${
          dragging
            ? "border-[var(--accent)] bg-[var(--accent-soft)]"
            : "border-[var(--line)] bg-[var(--surface)]"
        }`}
      >
        <p className="text-sm leading-relaxed text-[var(--muted)]">{busy ? "Checking your photo…" : tip}</p>

        <div className="mt-5 flex flex-col gap-2 sm:flex-row sm:justify-center">
          <button
            type="button"
            disabled={disabled || busy}
            onClick={() => setCameraOpen(true)}
            className="inline-flex items-center justify-center gap-2 rounded-2xl bg-[var(--accent)] px-5 py-3 text-sm font-medium text-white transition hover:opacity-90 disabled:opacity-40"
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden>
              <path d="M4 8h3l2-2h6l2 2h3v11H4V8z" strokeLinejoin="round" />
              <circle cx="12" cy="13" r="3.5" />
            </svg>
            {cameraCta}
          </button>
          <button
            type="button"
            disabled={disabled || busy}
            onClick={() => inputRef.current?.click()}
            className="inline-flex items-center justify-center gap-2 rounded-2xl border border-[var(--line)] bg-[var(--wash)] px-5 py-3 text-sm font-medium text-[var(--ink)] transition hover:border-[var(--accent)] disabled:opacity-40"
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden>
              <path d="M12 16V8M12 8l-3 3M12 8l3 3" strokeLinecap="round" strokeLinejoin="round" />
              <path d="M4 16.5V18a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-1.5" strokeLinecap="round" />
            </svg>
            {galleryText}
          </button>
        </div>

        <p className="mt-3 text-xs text-[var(--muted)]">Or drag a photo onto this box</p>
      </div>

      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        className="hidden"
        disabled={disabled || busy}
        onChange={(e) => void handleFile(e.target.files?.[0] ?? null)}
      />

      {error ? (
        <p className="mt-2 text-sm text-[var(--danger)]" role="alert">
          {error}
        </p>
      ) : null}

      <CameraCapture
        open={cameraOpen}
        mode={resolvedMode}
        facingMode={facingMode}
        title={cameraTitle ?? (resolvedMode === "vto" ? "Body photo" : "Selfie")}
        tip={
          cameraTip ??
          (resolvedMode === "skin"
            ? "Face the camera. Leave a little space above your head."
            : "Step back so shoulders are in the shot.")
        }
        onClose={() => setCameraOpen(false)}
        onCapture={(payload) => {
          setError(null);
          onImage(payload);
        }}
      />
    </div>
  );
}
