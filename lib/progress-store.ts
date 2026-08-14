/**
 * Progress Mirror — localStorage history.
 * No backend DB in this prototype; entries stay on-device only.
 */

import type { AnalyzeSkinResult } from "@/lib/youcam/types";

const STORAGE_KEY = "progress-mirror-entries-v1";

export type ProgressEntry = {
  id: string;
  createdAt: string;
  note: string;
  analysis: AnalyzeSkinResult;
  previewDataUrl?: string;
};

export function loadEntries(): ProgressEntry[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as ProgressEntry[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveEntries(entries: ProgressEntry[]): void {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(entries));
}

export function addEntry(entry: Omit<ProgressEntry, "id" | "createdAt">): ProgressEntry[] {
  const next: ProgressEntry = {
    ...entry,
    id: crypto.randomUUID(),
    createdAt: new Date().toISOString(),
  };
  const all = [next, ...loadEntries()];
  saveEntries(all);
  return all;
}

export function clearEntries(): void {
  localStorage.removeItem(STORAGE_KEY);
}
