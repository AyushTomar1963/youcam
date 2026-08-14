import type { AnalyzeSkinResult, GenerateTryOnResult } from "@/lib/youcam/types";
import { tipForYouCamError } from "@/lib/youcam-errors";

/** Client-side: strip data-URL prefix + whitespace before JSON POST. */
export function toRawBase64(input: string): string {
  let s = input.trim();
  if (s.startsWith("blob:") || s.startsWith("http://") || s.startsWith("https://")) {
    throw new Error("Expected raw/base64 image data, got a URL. Use the uploaded File bytes.");
  }
  const idx = s.indexOf("base64,");
  if (s.startsWith("data:") && idx !== -1) {
    s = s.slice(idx + "base64,".length);
  }
  return s.replace(/\s+/g, "");
}

async function readApiError(res: Response): Promise<string> {
  const data = (await res.json().catch(() => ({}))) as {
    error?: string;
    code?: string;
  };
  return tipForYouCamError(data.code, data.error ?? `Request failed (${res.status})`);
}

export async function postSkinAnalyze(input: {
  imageBase64: string;
  mimeType: string;
}): Promise<AnalyzeSkinResult> {
  const res = await fetch("/api/skin/analyze", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      imageBase64: toRawBase64(input.imageBase64),
      mimeType: input.mimeType === "image/png" ? "image/png" : "image/jpeg",
    }),
  });
  if (!res.ok) throw new Error(await readApiError(res));
  return (await res.json()) as AnalyzeSkinResult;
}

export async function postVtoGenerate(
  input: {
    personImageBase64: string;
    garmentImageBase64?: string;
    garmentImageUrl?: string;
    mimeType: string;
    garmentCategory: "full_body" | "upper_body" | "lower_body" | "auto" | "shoes";
  },
  signal?: AbortSignal,
): Promise<GenerateTryOnResult> {
  const body: Record<string, unknown> = {
    personImageBase64: toRawBase64(input.personImageBase64),
    mimeType: input.mimeType === "image/png" ? "image/png" : "image/jpeg",
    garmentCategory: input.garmentCategory,
  };
  if (input.garmentImageUrl) {
    body.garmentImageUrl = input.garmentImageUrl;
  } else if (input.garmentImageBase64) {
    body.garmentImageBase64 = toRawBase64(input.garmentImageBase64);
  }

  const res = await fetch("/api/vto/generate", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
    signal,
  });
  if (!res.ok) throw new Error(await readApiError(res));
  return (await res.json()) as GenerateTryOnResult;
}
