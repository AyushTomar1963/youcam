"use client";

import type { AnalyzeSkinResult } from "@/lib/youcam/types";
import { ResultCard } from "./ResultCard";

type Props = {
  analysis: AnalyzeSkinResult;
};

const HIDDEN_BAR_TYPES = new Set(["skin_type", "all", "score"]);

export function SkinReport({ analysis }: Props) {
  const overall =
    analysis.overallScore != null ? Math.round(analysis.overallScore) : null;

  const barMetrics = analysis.metrics
    .filter(
      (m) =>
        (m.region === "whole" || m.region === "") &&
        !HIDDEN_BAR_TYPES.has(m.type),
    )
    .slice(0, 10);

  // Docs: higher = healthier → only flag moderate/high (weaker scores)
  const attention = analysis.concerns
    .filter((c) => c.severity === "high" || c.severity === "moderate")
    .slice(0, 5);

  return (
    <ResultCard title="Your skin today">
      <div className="mb-4 flex flex-wrap items-center gap-3 text-sm">
        {overall != null ? (
          <p>
            <span className="text-[var(--muted)]">Overall </span>
            <span className="font-semibold text-[var(--ink)]">{overall}/100</span>
          </p>
        ) : null}
        {analysis.skinAge != null ? (
          <p>
            <span className="text-[var(--muted)]">Estimated skin age </span>
            <span className="font-semibold text-[var(--ink)]">
              {Math.round(analysis.skinAge)}
            </span>
          </p>
        ) : null}
        {analysis.skinType ? (
          <span className="rounded-full bg-[var(--accent-soft)] px-3 py-1 text-xs font-medium text-[var(--ink)]">
            Skin type: {analysis.skinType}
          </span>
        ) : null}
      </div>

      <ul className="space-y-2">
        {barMetrics.map((m) => {
          const score = Math.round(m.uiScore);
          return (
            <li key={`${m.type}-${m.region}`} className="flex items-center gap-3">
              <span className="w-28 shrink-0 capitalize text-sm text-[var(--muted)]">
                {m.type.replace(/_/g, " ")}
              </span>
              <div className="h-2 flex-1 overflow-hidden rounded-full bg-[var(--line)]">
                <div
                  className="h-full rounded-full bg-[var(--accent)]"
                  style={{ width: `${Math.min(100, Math.max(0, score))}%` }}
                />
              </div>
              <span className="w-10 text-right text-sm font-medium tabular-nums">
                {score}
              </span>
            </li>
          );
        })}
      </ul>

      <p className="mt-3 text-xs text-[var(--muted)]">
        Higher = healthier skin
      </p>

      {attention.length > 0 ? (
        <div className="mt-5 border-t border-[var(--line)] pt-4">
          <p className="mb-2 text-sm font-medium text-[var(--ink)]">
            Worth paying attention to
          </p>
          <ul className="flex flex-wrap gap-2">
            {attention.map((c) => (
              <li
                key={c.type}
                className="rounded-full bg-[var(--accent-soft)] px-3 py-1 text-xs capitalize text-[var(--ink)]"
              >
                {c.type.replace(/_/g, " ")}
              </li>
            ))}
          </ul>
        </div>
      ) : (
        <div className="mt-5 border-t border-[var(--line)] pt-4">
          <p className="text-sm text-[var(--muted)]">
            Nothing urgent — scores look solid today.
          </p>
        </div>
      )}
    </ResultCard>
  );
}
