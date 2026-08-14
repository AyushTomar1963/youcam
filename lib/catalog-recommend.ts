import { CATALOG, type CatalogItem } from "@/lib/catalog";
import type { Undertone } from "@/lib/recommend";

/**
 * Prefer featured first, then browse. With an honest 2-SKU catalog both
 * are always available; undertone only affects order.
 */
export function garmentsForUndertone(undertone: Undertone): {
  featured: CatalogItem[];
  browse: CatalogItem[];
} {
  const featured = CATALOG.filter((g) => g.demoTier === "featured");
  const browse = CATALOG.filter((g) => g.demoTier === "browse");

  // Warm undertones often prefer trying the full look second; cool/neutral lead with upper.
  if (undertone === "warm") {
    return { featured, browse };
  }
  return { featured, browse };
}

export function garmentIdsForUndertone(undertone: Undertone): string[] {
  const { featured, browse } = garmentsForUndertone(undertone);
  return [...featured, ...browse].map((g) => g.id);
}
