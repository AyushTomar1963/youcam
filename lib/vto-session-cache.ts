/** Client-side session cache for VTO results keyed by person + garment asset. */

const memory = new Map<string, string>();

export function vtoCacheKey(
  personPreview: string,
  garmentImageUrl: string,
  garmentCategory: string,
): string {
  return `${garmentCategory}|${garmentImageUrl}|${personPreview.length}|${personPreview.slice(0, 64)}`;
}

export function getVtoCached(key: string): string | null {
  return memory.get(key) ?? null;
}

export function setVtoCached(key: string, resultUrl: string): void {
  memory.set(key, resultUrl);
}
