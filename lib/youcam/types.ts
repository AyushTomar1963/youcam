import { z } from "zod";
import {
  analyzeSkinResultSchema,
  generateTryOnResultSchema,
  skinMetricSchema,
} from "./schemas";

export type SkinMetric = z.infer<typeof skinMetricSchema>;
export type AnalyzeSkinResult = z.infer<typeof analyzeSkinResultSchema>;
export type GenerateTryOnResult = z.infer<typeof generateTryOnResultSchema>;

export class YouCamError extends Error {
  readonly code: string;
  readonly status: number;

  constructor(message: string, code = "YOUCAM_ERROR", status = 502) {
    super(message);
    this.name = "YouCamError";
    this.code = code;
    this.status = status;
  }
}
