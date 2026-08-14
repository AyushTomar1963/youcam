import { garmentsForUndertone } from "@/lib/catalog-recommend";
import type { AnalyzeSkinResult } from "@/lib/youcam/types";

/**
 * Pure recommendation mapper — no API calls.
 *
 * Skin Analysis (verified) returns concern scores (wrinkle, pore, acne, …)
 * and skin_type regions — it does NOT return undertone / Fitzpatrick tone.
 * Docs: https://docs.perfectcorp.com/reference/ai_skin_analysis/v2.1
 *
 * Undertone is a local heuristic from cheek RGB (R−B balance), not a YouCam field.
 * Copy stays hedged so judges know this is a color-suggestion layer, not API truth.
 */

export type Undertone = "cool" | "warm" | "neutral";

export type PaletteSwatch = {
  name: string;
  hex: string;
  why: string;
};

export type SkincareFocus = {
  area: string;
  reason: string;
  tip: string;
};

export type Recommendation = {
  undertone: Undertone;
  undertoneExplanation: string;
  /** One-line method note for judges / curious users */
  undertoneMethodNote: string;
  focusAreas: SkincareFocus[];
  palette: PaletteSwatch[];
  /** Best-working demo pieces first */
  featuredGarmentIds: string[];
  /** Extra / noisier looks */
  browseGarmentIds: string[];
  /** All ids (featured then browse) — backwards compatible */
  recommendedGarmentIds: string[];
};

const COOL_PALETTE: PaletteSwatch[] = [
  { name: "Icy Blue", hex: "#6B8CAE", why: "cool-leaning blues often lift pink/blue undertones" },
  { name: "Soft Plum", hex: "#7A5C7A", why: "purple-reds often flatter cool undertones" },
  { name: "Emerald", hex: "#2F6B5A", why: "clear greens with a blue bias" },
  { name: "Silver Grey", hex: "#8A9199", why: "cooler neutrals over warm beige" },
];

const WARM_PALETTE: PaletteSwatch[] = [
  { name: "Terracotta", hex: "#C46B4A", why: "earthy oranges often echo golden undertones" },
  { name: "Olive", hex: "#6B7A4A", why: "yellow-greens often harmonize with warm skin" },
  { name: "Camel", hex: "#C4A06A", why: "golden neutrals over ash grey" },
  { name: "Coral", hex: "#E07A5F", why: "warm reds often brighten golden/peach undertones" },
];

const NEUTRAL_PALETTE: PaletteSwatch[] = [
  { name: "Dusty Rose", hex: "#C9959A", why: "soft pink often works both ways" },
  { name: "Sage", hex: "#8A9A7A", why: "muted green stays balanced" },
  { name: "Soft Navy", hex: "#3D4F6A", why: "deep cool-neutral frames the face" },
  { name: "Stone", hex: "#B8AFA3", why: "true neutrals without strong yellow or pink cast" },
];

const TIPS: Record<string, { area: string; tip: string }> = {
  acne: { area: "Breakouts", tip: "Prioritize gentle cleansing + non-comedogenic moisturizer." },
  pore: { area: "Pores", tip: "Look for niacinamide or BHA to refine congested areas." },
  wrinkle: { area: "Fine lines", tip: "Add daily SPF and a peptide or retinoid evening step." },
  texture: { area: "Texture", tip: "Exfoliate 1–2× weekly; avoid over-scrubbing irritated skin." },
  redness: { area: "Redness", tip: "Choose fragrance-free calming actives (centella, azelaic)." },
  oiliness: { area: "Oil control", tip: "Use lightweight gel moisturizer; blot midday, don't strip." },
  moisture: { area: "Hydration", tip: "Layer humectants (HA) under a richer occlusive at night." },
  radiance: { area: "Dullness", tip: "Add vitamin C AM to boost glow under sunscreen." },
};

const METHOD_NOTE =
  "Color suggestions come from a simple cheek-tone heuristic on your selfie — not from YouCam Skin Analysis.";

function estimateUndertone(rgb?: { r: number; g: number; b: number }): {
  undertone: Undertone;
  explanation: string;
} {
  if (!rgb) {
    return {
      undertone: "neutral",
      explanation:
        "Based on a balanced default, soft neutrals often work well — try these.",
    };
  }

  const { r, g, b } = rgb;
  const diff = r - b;

  if (diff > 18) {
    return {
      undertone: "warm",
      explanation:
        "Based on your skin tone, warmer earthy shades often work well — try these.",
    };
  }
  if (diff < -12) {
    return {
      undertone: "cool",
      explanation:
        "Based on your skin tone, cooler blues and soft plums often work well — try these.",
    };
  }
  return {
    undertone: "neutral",
    explanation:
      "Based on your skin tone, soft neutrals and muted shades often work well — try these.",
  };
}

export function recommendFromSkin(
  analysis: AnalyzeSkinResult,
  cheekRgb?: { r: number; g: number; b: number },
): Recommendation {
  const { undertone, explanation } = estimateUndertone(cheekRgb);

  const focusAreas: SkincareFocus[] = analysis.concerns
    .filter((c) => c.severity === "high" || c.severity === "moderate")
    .slice(0, 4)
    .map((c) => {
      const meta = TIPS[c.type] ?? {
        area: c.type.replace(/_/g, " "),
        tip: "Address this area with products suited to your skin type.",
      };
      return {
        area: meta.area,
        reason: `Score ${Math.round(c.uiScore)}/100 (${c.severity} concern)`,
        tip: meta.tip,
      };
    });

  if (focusAreas.length === 0) {
    focusAreas.push({
      area: "Maintain",
      reason: analysis.overallScore
        ? `Overall score ${Math.round(analysis.overallScore)}/100 looks solid`
        : "No high-severity metrics flagged",
      tip: "Keep a simple cleanse → moisturize → SPF routine.",
    });
  }

  const palette =
    undertone === "cool"
      ? COOL_PALETTE
      : undertone === "warm"
        ? WARM_PALETTE
        : NEUTRAL_PALETTE;

  const { featured, browse } = garmentsForUndertone(undertone);
  const featuredGarmentIds = featured.map((g) => g.id);
  const browseGarmentIds = browse.map((g) => g.id);

  return {
    undertone,
    undertoneExplanation: explanation,
    undertoneMethodNote: METHOD_NOTE,
    focusAreas,
    palette,
    featuredGarmentIds,
    browseGarmentIds,
    recommendedGarmentIds: [...featuredGarmentIds, ...browseGarmentIds],
  };
}
