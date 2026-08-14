import { createHash } from "crypto";

/** In-memory result cache keyed by input hash — avoids re-spending API units. */
const cache = new Map<string, { value: unknown; expiresAt: number }>();

const DEFAULT_TTL_MS = 30 * 60 * 1000;

export function hashInput(parts: string[]): string {
  return createHash("sha256").update(parts.join("|")).digest("hex");
}

export function getCached<T>(key: string): T | null {
  const entry = cache.get(key);
  if (!entry) return null;
  if (Date.now() > entry.expiresAt) {
    cache.delete(key);
    return null;
  }
  return entry.value as T;
}

export function setCached<T>(key: string, value: T, ttlMs = DEFAULT_TTL_MS): void {
  cache.set(key, { value, expiresAt: Date.now() + ttlMs });
}
