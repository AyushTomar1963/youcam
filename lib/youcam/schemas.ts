import { z } from "zod";

/**
 * Schemas modeled from Perfect Corp YouCam API docs:
 * - Skin Analysis v2.1: https://docs.perfectcorp.com/reference/ai_skin_analysis/v2.1
 * - AI Clothes (cloth-v3): https://docs.perfectcorp.com/reference/ai_clothes/v3.0
 * Field names verified against official request/response samples in those docs.
 */

export const fileUploadRequestSchema = z.object({
  content_type: z.enum(["image/jpg", "image/jpeg", "image/png"]),
  file_name: z.string().min(1),
  file_size: z.number().int().positive().max(10 * 1024 * 1024),
});

export const fileApiResponseSchema = z.object({
  status: z.number().optional(),
  data: z
    .object({
      files: z.array(
        z.object({
          content_type: z.string(),
          file_name: z.string(),
          file_id: z.string().min(1),
          requests: z.array(
            z.object({
              method: z.string(),
              url: z.string().url(),
              headers: z.record(z.string()).optional(),
            }),
          ),
        }),
      ),
    })
    .optional(),
  // Some responses nest files at top level (docs show both shapes)
  files: z
    .array(
      z.object({
        content_type: z.string(),
        file_name: z.string(),
        file_id: z.string().min(1),
        requests: z.array(
          z.object({
            method: z.string(),
            url: z.string().url(),
            headers: z.record(z.string()).optional(),
          }),
        ),
      }),
    )
    .optional(),
});

export const taskCreateResponseSchema = z.object({
  status: z.number(),
  data: z.object({
    task_id: z.string().min(1),
  }),
});

export const skinMetricEntrySchema = z.object({
  type: z.string(),
  region: z.string().optional(),
  raw_score: z.number().optional(),
  ui_score: z.number().optional(),
  score: z.number().optional(),
  /** Categorical skin_type may arrive as a string label */
  skin_type: z.string().optional(),
  label: z.string().optional(),
  value: z.union([z.string(), z.number()]).optional(),
  mask_urls: z.array(z.string()).optional(),
});

/**
 * format=json success payload — docs:
 * GET /s2s/v2.1/task/skin-analysis/{task_id} → data.results.output[]
 */
export const skinAnalysisJsonResultsSchema = z.object({
  output: z.array(skinMetricEntrySchema),
});

export const clothResultsSchema = z.object({
  url: z.string().url(),
});

export const taskStatusResponseSchema = z.object({
  status: z.number(),
  data: z.object({
    task_status: z.enum(["running", "success", "error"]),
    error: z.string().nullable().optional(),
    error_message: z.string().optional(),
    results: z.union([skinAnalysisJsonResultsSchema, clothResultsSchema, z.null()]).optional(),
  }),
});

/** Normalized skin metric returned to our UI (never raw upstream blob). */
export const skinMetricSchema = z.object({
  type: z.string(),
  region: z.string().default("whole"),
  uiScore: z.number(),
  rawScore: z.number().optional(),
});

export const analyzeSkinResultSchema = z.object({
  overallScore: z.number().nullable(),
  skinAge: z.number().nullable(),
  /** Categorical label from skin_type action (Normal / Oily / …) */
  skinType: z.string().nullable(),
  metrics: z.array(skinMetricSchema),
  concerns: z.array(
    z.object({
      type: z.string(),
      uiScore: z.number(),
      severity: z.enum(["low", "moderate", "high"]),
    }),
  ),
});

export const generateTryOnResultSchema = z.object({
  resultImageUrl: z.string().url(),
});

export const skinAnalyzeBodySchema = z.object({
  imageBase64: z.string().min(1),
  mimeType: z.enum(["image/jpeg", "image/jpg", "image/png"]).default("image/jpeg"),
});

export const vtoGenerateBodySchema = z.object({
  personImageBase64: z.string().min(1),
  garmentImageBase64: z.string().min(1).optional(),
  garmentImageUrl: z.string().url().optional(),
  mimeType: z.enum(["image/jpeg", "image/jpg", "image/png"]).default("image/jpeg"),
  garmentCategory: z
    .enum(["full_body", "upper_body", "lower_body", "auto", "shoes"])
    .default("upper_body"),
}).refine(
  (body) => Boolean(body.garmentImageBase64 || body.garmentImageUrl),
  { message: "Provide garmentImageBase64 or garmentImageUrl" },
);
