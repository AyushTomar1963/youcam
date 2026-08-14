import { z } from "zod";

const envSchema = z.object({
  YOUCAM_API_KEY: z.string().min(1, "YOUCAM_API_KEY is required"),
  YOUCAM_API_BASE_URL: z
    .string()
    .url("YOUCAM_API_BASE_URL must be a valid URL")
    .min(1, "YOUCAM_API_BASE_URL is required"),
});

export type Env = z.infer<typeof envSchema>;

let cached: Env | null = null;

/**
 * Reads and validates required server env vars once.
 * Components must never import process.env directly.
 */
export function getEnv(): Env {
  if (cached) return cached;

  const parsed = envSchema.safeParse({
    YOUCAM_API_KEY: process.env.YOUCAM_API_KEY,
    YOUCAM_API_BASE_URL: process.env.YOUCAM_API_BASE_URL,
  });

  if (!parsed.success) {
    const details = parsed.error.issues
      .map((issue) => `${issue.path.join(".")}: ${issue.message}`)
      .join("; ");
    throw new Error(`Server misconfigured — missing or invalid env: ${details}`);
  }

  cached = parsed.data;
  return cached;
}

export function isEnvConfigured(): boolean {
  try {
    getEnv();
    return true;
  } catch {
    return false;
  }
}
