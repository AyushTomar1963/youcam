import { getEnv } from "@/lib/env";
import {
  assertDecodableImage,
  base64ToBuffer,
  extensionForMime,
} from "@/lib/upload";
import { tipForYouCamError } from "@/lib/youcam-errors";
import { getCached, hashInput, setCached } from "@/lib/youcam/cache";
import {
  analyzeSkinResultSchema,
  fileApiResponseSchema,
  generateTryOnResultSchema,
  skinAnalysisJsonResultsSchema,
  skinMetricEntrySchema,
  taskCreateResponseSchema,
  taskStatusResponseSchema,
} from "@/lib/youcam/schemas";
import { YouCamError, type AnalyzeSkinResult, type GenerateTryOnResult } from "@/lib/youcam/types";
import { logUnitSpend } from "@/lib/youcam/units";
import type { z } from "zod";

/**
 * Sole module allowed to call YouCam.
 * Auth header verified: Authorization: Bearer (Quick Start Guide + Skin/Clothes docs).
 * Base URL verified: https://yce-api-01.makeupar.com
 *
 * Skin Analysis v2.1 is job-based (file → task → poll).
 * Docs: https://docs.perfectcorp.com/reference/ai_skin_analysis/v2.1
 *
 * Clothes VTO cloth-v3 is job-based (file → task → poll).
 * Docs: https://docs.perfectcorp.com/reference/ai_clothes/v3.0
 */

const MAX_POLL_ATTEMPTS = 40;
const INITIAL_BACKOFF_MS = 1500;
const MAX_BACKOFF_MS = 8000;
const MAX_TOTAL_WAIT_MS = 90_000;

/** SD actions — cannot mix with HD. Docs enum for POST /s2s/v2.1/task/skin-analysis */
const DEFAULT_SKIN_ACTIONS = [
  "wrinkle",
  "pore",
  "texture",
  "acne",
  "oiliness",
  "radiance",
  "moisture",
  "redness",
  "skin_type",
] as const;

function authHeaders(): HeadersInit {
  const { YOUCAM_API_KEY } = getEnv();
  return {
    Authorization: `Bearer ${YOUCAM_API_KEY}`,
    "Content-Type": "application/json",
  };
}

function baseUrl(): string {
  return getEnv().YOUCAM_API_BASE_URL.replace(/\/$/, "");
}

async function youcamFetch(
  path: string,
  init?: RequestInit,
  signal?: AbortSignal,
): Promise<unknown> {
  if (signal?.aborted) {
    throw new DOMException("Aborted", "AbortError");
  }

  const res = await fetch(`${baseUrl()}${path}`, {
    ...init,
    signal,
    headers: {
      ...authHeaders(),
      ...(init?.headers ?? {}),
    },
  });

  let json: unknown;
  try {
    json = await res.json();
  } catch {
    throw new YouCamError(
      `YouCam returned non-JSON (HTTP ${res.status})`,
      "INVALID_RESPONSE",
      res.status,
    );
  }

  if (!res.ok) {
    const body = json as { error?: string; error_code?: string };
    throw new YouCamError(
      body.error ?? `YouCam request failed (HTTP ${res.status})`,
      body.error_code ?? "HTTP_ERROR",
      res.status,
    );
  }

  return json;
}

/**
 * POST /s2s/v2.1/file/skin-analysis or /s2s/v2.0/file/cloth-v3
 * then PUT binary to the pre-signed URL.
 */
async function uploadFile(
  featurePath: "skin-analysis" | "cloth-v3",
  imageBase64: string,
  role: "person" | "garment",
  signal?: AbortSignal,
): Promise<string> {
  let buffer: Buffer;
  try {
    buffer = base64ToBuffer(imageBase64);
  } catch (err) {
    throw new YouCamError(
      `${role}: ${err instanceof Error ? err.message : "invalid base64"}`,
      "DECODE_LOCAL",
      400,
    );
  }

  let contentType: "image/jpg" | "image/png";
  try {
    contentType = assertDecodableImage(buffer, role);
  } catch (err) {
    throw new YouCamError(
      err instanceof Error ? err.message : `${role} image undecodable`,
      "DECODE_LOCAL",
      400,
    );
  }

  if (process.env.NODE_ENV !== "production") {
    console.info(
      `[youcam-upload] ${role} → ${contentType}, ${buffer.byteLength} bytes, feature=${featurePath}`,
    );
  }

  const fileName = `${role}_${Date.now()}.${extensionForMime(contentType)}`;
  const versionPrefix = featurePath === "skin-analysis" ? "v2.1" : "v2.0";
  // Docs: POST /s2s/{v2.1|v2.0}/file/{skin-analysis|cloth-v3}
  const raw = await youcamFetch(
    `/s2s/${versionPrefix}/file/${featurePath}`,
    {
      method: "POST",
      body: JSON.stringify({
        files: [
          {
            content_type: contentType,
            file_name: fileName,
            file_size: buffer.byteLength,
          },
        ],
      }),
    },
    signal,
  );

  const parsed = fileApiResponseSchema.safeParse(raw);
  if (!parsed.success) {
    throw new YouCamError(
      `File API response failed validation: ${parsed.error.message}`,
      "SCHEMA_ERROR",
    );
  }

  const files = parsed.data.data?.files ?? parsed.data.files;
  const file = files?.[0];
  if (!file?.file_id || !file.requests?.[0]?.url) {
    throw new YouCamError("File API did not return file_id / upload URL", "UPLOAD_ERROR");
  }

  const uploadReq = file.requests[0];
  // Prefer magic-byte MIME; merge pre-signed headers but force matching Content-Type.
  const putHeaders: Record<string, string> = {
    ...(uploadReq.headers ?? {}),
    "Content-Type": contentType,
    "Content-Length": String(buffer.byteLength),
  };

  if (signal?.aborted) {
    throw new DOMException("Aborted", "AbortError");
  }

  const putRes = await fetch(uploadReq.url, {
    method: uploadReq.method || "PUT",
    headers: putHeaders,
    body: new Uint8Array(buffer),
    signal,
  });

  if (!putRes.ok) {
    const putBody = await putRes.text().catch(() => "");
    throw new YouCamError(
      `Failed to upload ${role} image (HTTP ${putRes.status})${putBody ? `: ${putBody.slice(0, 200)}` : ""}`,
      "UPLOAD_ERROR",
      putRes.status,
    );
  }

  return file.file_id;
}

function sleep(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(new DOMException("Aborted", "AbortError"));
      return;
    }
    const timer = setTimeout(resolve, ms);
    signal?.addEventListener(
      "abort",
      () => {
        clearTimeout(timer);
        reject(new DOMException("Aborted", "AbortError"));
      },
      { once: true },
    );
  });
}

async function pollTask(
  statusPath: string,
  label: string,
  signal?: AbortSignal,
): Promise<unknown> {
  const started = Date.now();
  let backoff = INITIAL_BACKOFF_MS;

  for (let attempt = 1; attempt <= MAX_POLL_ATTEMPTS; attempt++) {
    if (signal?.aborted) {
      throw new DOMException("Aborted", "AbortError");
    }
    if (Date.now() - started > MAX_TOTAL_WAIT_MS) {
      throw new YouCamError(`${label} timed out waiting for result`, "POLL_TIMEOUT", 504);
    }

    // Polling status does not spend units per docs (units charged on task completion).
    const raw = await youcamFetch(statusPath, { method: "GET" }, signal);
    const parsed = taskStatusResponseSchema.safeParse(raw);
    if (!parsed.success) {
      throw new YouCamError(
        `${label} status failed validation: ${parsed.error.message}`,
        "SCHEMA_ERROR",
      );
    }

    const { task_status, error, error_message, results } = parsed.data.data;

    if (task_status === "success") {
      return results ?? null;
    }

    if (task_status === "error") {
      const code = error ?? "unknown_internal_error";
      const friendly = tipForYouCamError(code, error_message ?? undefined);
      if (process.env.NODE_ENV !== "production") {
        console.error(`[youcam] ${label} upstream error:`, { code, error_message, raw });
      }
      throw new YouCamError(friendly, code, 422);
    }

    await sleep(backoff, signal);
    backoff = Math.min(backoff * 1.4, MAX_BACKOFF_MS);
  }

  throw new YouCamError(`${label} exceeded poll attempt cap`, "POLL_CAP", 504);
}

function severityFromScore(uiScore: number): "low" | "moderate" | "high" {
  // Docs: higher ui_score = healthier. Low scores are concerns.
  // https://docs.perfectcorp.com/reference/ai_skin_analysis
  if (uiScore < 55) return "high";
  if (uiScore < 70) return "moderate";
  return "low";
}

/** Docs enum order for skin_type categorical result when delivered as an index. */
const SKIN_TYPE_BY_INDEX = [
  "Normal",
  "Oily",
  "Dry",
  "Combination",
  "Redness",
  "Dry & Redness",
  "Oily & Redness",
  "Combination & Redness",
] as const;

function resolveSkinTypeLabel(
  entry: z.infer<typeof skinMetricEntrySchema>,
): string | null {
  const raw =
    entry.skin_type ??
    entry.label ??
    (typeof entry.value === "string" ? entry.value : null);
  if (raw && /[a-zA-Z]/.test(raw)) {
    return raw.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
  }
  const idx = entry.ui_score ?? entry.score ?? (typeof entry.value === "number" ? entry.value : null);
  if (idx != null && Number.isInteger(idx) && idx >= 0 && idx < SKIN_TYPE_BY_INDEX.length) {
    return SKIN_TYPE_BY_INDEX[idx];
  }
  return null;
}

function normalizeSkinOutput(results: unknown): AnalyzeSkinResult {
  const parsed = skinAnalysisJsonResultsSchema.safeParse(results);
  if (!parsed.success) {
    throw new YouCamError(
      `Skin analysis result failed validation: ${parsed.error.message}`,
      "SCHEMA_ERROR",
    );
  }

  if (process.env.NODE_ENV !== "production") {
    const skinTypeRaw = parsed.data.output.filter((e) => e.type === "skin_type");
    if (skinTypeRaw.length) {
      console.info("[youcam] skin_type raw entries:", JSON.stringify(skinTypeRaw));
    }
  }

  const skinTypeEntry = parsed.data.output.find(
    (e) => e.type === "skin_type" && (e.region === "whole" || !e.region),
  );
  const skinType = skinTypeEntry ? resolveSkinTypeLabel(skinTypeEntry) : null;

  const metrics = parsed.data.output
    .filter((entry) => entry.type !== "skin_type")
    .map((entry) => ({
      type: entry.type,
      region: entry.region ?? "whole",
      uiScore: entry.ui_score ?? entry.score ?? entry.raw_score ?? 0,
      rawScore: entry.raw_score,
    }));

  const overall =
    metrics.find((m) => m.type === "all" || m.type === "score")?.uiScore ??
    (metrics.length
      ? Math.round(
          metrics.reduce((sum, m) => sum + m.uiScore, 0) / metrics.length,
        )
      : null);

  const concernTypes = new Set([
    "acne",
    "wrinkle",
    "pore",
    "texture",
    "redness",
    "oiliness",
    "moisture",
    "dark_circle_v2",
    "age_spot",
    "radiance",
  ]);

  // Higher score = healthier → sort ascending so weakest scores surface first.
  const concerns = metrics
    .filter((m) => concernTypes.has(m.type) && (m.region === "whole" || !m.region))
    .map((m) => ({
      type: m.type,
      uiScore: m.uiScore,
      severity: severityFromScore(m.uiScore),
    }))
    .sort((a, b) => a.uiScore - b.uiScore);

  const result = {
    overallScore: overall,
    skinAge: null as number | null,
    skinType,
    metrics,
    concerns,
  };

  return analyzeSkinResultSchema.parse(result);
}

/**
 * analyzeSkin — Skin Analysis v2.1 async pipeline.
 * Docs: POST file → PUT upload → POST task (format=json) → GET poll.
 */
export async function analyzeSkin(input: {
  imageBase64: string;
  mimeType: string;
}): Promise<AnalyzeSkinResult> {
  const cacheKey = hashInput(["skin", input.mimeType, input.imageBase64.slice(0, 2000), String(input.imageBase64.length)]);
  const cached = getCached<AnalyzeSkinResult>(cacheKey);
  if (cached) return cached;

  const fileId = await uploadFile("skin-analysis", input.imageBase64, "person");

  // Docs: POST /s2s/v2.1/task/skin-analysis
  logUnitSpend("task:skin-analysis");
  const createRaw = await youcamFetch("/s2s/v2.1/task/skin-analysis", {
    method: "POST",
    body: JSON.stringify({
      src_file_id: fileId,
      dst_actions: [...DEFAULT_SKIN_ACTIONS],
      format: "json",
    }),
  });

  const created = taskCreateResponseSchema.safeParse(createRaw);
  if (!created.success) {
    throw new YouCamError(
      `Skin task create failed validation: ${created.error.message}`,
      "SCHEMA_ERROR",
    );
  }

  const results = await pollTask(
    `/s2s/v2.1/task/skin-analysis/${created.data.data.task_id}`,
    "Skin analysis",
  );

  const normalized = normalizeSkinOutput(results);
  setCached(cacheKey, normalized);
  return normalized;
}

/**
 * generateTryOn — AI Clothes cloth-v3 async pipeline.
 * Docs: POST file(s) → PUT upload → POST task → GET poll → results.url
 */
export async function generateTryOn(input: {
  personImageBase64: string;
  garmentImageBase64?: string;
  garmentImageUrl?: string;
  mimeType: string;
  garmentCategory: "full_body" | "upper_body" | "lower_body" | "auto" | "shoes";
  signal?: AbortSignal;
}): Promise<GenerateTryOnResult> {
  const garmentKey =
    input.garmentImageUrl ??
    (input.garmentImageBase64
      ? `${input.garmentImageBase64.slice(0, 500)}:${input.garmentImageBase64.length}`
      : "");
  const cacheKey = hashInput([
    "vto",
    input.garmentCategory,
    input.personImageBase64.slice(0, 2000),
    String(input.personImageBase64.length),
    garmentKey,
  ]);
  const cached = getCached<GenerateTryOnResult>(cacheKey);
  if (cached) return cached;

  // Same person bytes path as skin analysis — raw base64 only (cleaned in uploadFile).
  const srcFileId = await uploadFile(
    "cloth-v3",
    input.personImageBase64,
    "person",
    input.signal,
  );

  const taskBody: Record<string, string> = {
    src_file_id: srcFileId,
    garment_category: input.garmentCategory,
  };

  if (input.garmentImageUrl) {
    // Preferred: public HTTPS URL YouCam fetches itself (avoids re-encoding garments).
    if (process.env.NODE_ENV !== "production") {
      console.info(`[youcam-upload] garment → ref_file_url ${input.garmentImageUrl}`);
    }
    taskBody.ref_file_url = input.garmentImageUrl;
  } else if (input.garmentImageBase64) {
    const refFileId = await uploadFile(
      "cloth-v3",
      input.garmentImageBase64,
      "garment",
      input.signal,
    );
    taskBody.ref_file_id = refFileId;
  } else {
    throw new YouCamError("Garment image required", "INVALID_INPUT", 400);
  }

  // Docs: POST /s2s/v2.0/task/cloth-v3
  logUnitSpend("task:cloth-v3");
  const createRaw = await youcamFetch(
    "/s2s/v2.0/task/cloth-v3",
    {
      method: "POST",
      body: JSON.stringify(taskBody),
    },
    input.signal,
  );

  const created = taskCreateResponseSchema.safeParse(createRaw);
  if (!created.success) {
    throw new YouCamError(
      `VTO task create failed validation: ${created.error.message}`,
      "SCHEMA_ERROR",
    );
  }

  const results = await pollTask(
    `/s2s/v2.0/task/cloth-v3/${created.data.data.task_id}`,
    "Virtual try-on",
    input.signal,
  );

  const url =
    results &&
    typeof results === "object" &&
    "url" in results &&
    typeof (results as { url: unknown }).url === "string"
      ? (results as { url: string }).url
      : null;

  if (!url) {
    throw new YouCamError("VTO succeeded but no result URL returned", "EMPTY_RESULT");
  }

  const normalized = generateTryOnResultSchema.parse({ resultImageUrl: url });
  setCached(cacheKey, normalized);
  return normalized;
}
