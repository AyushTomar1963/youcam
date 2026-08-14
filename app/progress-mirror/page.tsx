"use client";

import { useMutation } from "@tanstack/react-query";
import { useEffect, useMemo, useState } from "react";
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { ImageUpload, type ImagePayload } from "@/components/ImageUpload";
import { LoadingState } from "@/components/LoadingState";
import { SkinReport } from "@/components/SkinReport";
import { tipForYouCamError } from "@/lib/youcam-errors";
import { postSkinAnalyze } from "@/lib/api-client";
import {
  addEntry,
  clearEntries,
  loadEntries,
  type ProgressEntry,
} from "@/lib/progress-store";

const TRACKED = ["acne", "moisture", "oiliness", "redness", "texture", "wrinkle"] as const;

const LABELS: Record<(typeof TRACKED)[number], string> = {
  acne: "Breakouts",
  moisture: "Hydration",
  oiliness: "Oil",
  redness: "Redness",
  texture: "Texture",
  wrinkle: "Fine lines",
};

function metricScore(entry: ProgressEntry, type: string): number | null {
  const m = entry.analysis.metrics.find(
    (x) => x.type === type && (x.region === "whole" || !x.region),
  );
  return m ? Math.round(m.uiScore) : null;
}

export default function ProgressMirrorPage() {
  const [entries, setEntries] = useState<ProgressEntry[]>([]);
  const [note, setNote] = useState("");
  const [hydrated, setHydrated] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setEntries(loadEntries());
    setHydrated(true);
  }, []);

  const analyzeMutation = useMutation({
    mutationFn: async (payload: ImagePayload) => {
      const analysis = await postSkinAnalyze({
        imageBase64: payload.base64,
        mimeType: payload.mimeType,
      });
      return { analysis, payload };
    },
    onSuccess: ({ analysis, payload }) => {
      const next = addEntry({
        analysis,
        note: note.trim(),
        previewDataUrl: payload.previewUrl,
      });
      setEntries(next);
      setNote("");
      setError(null);
    },
    onError: (err: Error) => setError(tipForYouCamError(undefined, err.message)),
  });

  const chartData = useMemo(() => {
    return [...entries]
      .reverse()
      .map((e) => {
        const row: Record<string, string | number> = {
          date: new Date(e.createdAt).toLocaleDateString(undefined, {
            month: "short",
            day: "numeric",
          }),
        };
        for (const key of TRACKED) {
          const score = metricScore(e, key);
          if (score != null) row[LABELS[key]] = score;
        }
        return row;
      });
  }, [entries]);

  const latest = entries[0] ?? null;
  const previous = entries[1] ?? null;

  const changes = useMemo(() => {
    if (!latest || !previous) {
      return [] as Array<{
        type: (typeof TRACKED)[number];
        delta: number;
        now: number;
        before: number;
      }>;
    }
    const out: Array<{
      type: (typeof TRACKED)[number];
      delta: number;
      now: number;
      before: number;
    }> = [];
    for (const type of TRACKED) {
      const a = metricScore(latest, type);
      const b = metricScore(previous, type);
      if (a == null || b == null) continue;
      out.push({ type, delta: Math.round(a - b), now: a, before: b });
    }
    return out;
  }, [latest, previous]);

  if (!hydrated) {
    return (
      <main className="mx-auto max-w-5xl px-4 py-10">
        <LoadingState message="Loading your check-ins…" />
      </main>
    );
  }

  return (
    <main className="mx-auto max-w-5xl px-4 py-10">
      <h1 className="font-[family-name:var(--font-display)] text-4xl text-[var(--ink)] md:text-5xl">
        Progress Mirror
      </h1>
      <p className="mt-3 max-w-xl text-lg leading-relaxed text-[var(--muted)]">
        Check in with a selfie over time. Your history stays on this device — only you can see it.
      </p>

      <div className="mt-10 grid gap-8 lg:grid-cols-2">
        <div className="space-y-4">
          <div className="rounded-2xl bg-[var(--surface)] p-5 shadow-[0_1px_0_var(--line)]">
            <h2 className="font-[family-name:var(--font-display)] text-xl">New check-in</h2>
            <label className="mt-3 block text-sm text-[var(--muted)]">
              Optional note
              <input
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="e.g. started vitamin C in the morning"
                className="mt-1 w-full rounded-xl border border-[var(--line)] bg-[var(--bg)] px-3 py-2 text-[var(--ink)]"
              />
            </label>
            <div className="mt-4">
              <ImageUpload
                mode="skin"
                cta="Upload from gallery"
                cameraCta="Take a selfie"
                cameraTitle="Check-in selfie"
                cameraTip="Same lighting each time helps the trends make sense."
                hint="Same angle and light as last time works best"
                disabled={analyzeMutation.isPending}
                onImage={(payload) => analyzeMutation.mutate(payload)}
              />
            </div>
            {analyzeMutation.isPending ? (
              <div className="mt-4">
                <LoadingState message="Saving your check-in…" />
              </div>
            ) : null}
            {entries.length > 0 ? (
              <button
                type="button"
                onClick={() => {
                  clearEntries();
                  setEntries([]);
                }}
                className="mt-4 text-sm text-[var(--muted)] underline"
              >
                Clear my history
              </button>
            ) : null}
          </div>
        </div>

        <div className="space-y-4">
          {latest ? <SkinReport analysis={latest.analysis} /> : null}

          {changes.length > 0 ? (
            <section className="rounded-2xl bg-[var(--surface)] p-5">
              <h3 className="font-[family-name:var(--font-display)] text-xl">What changed</h3>
              <p className="mt-1 text-sm text-[var(--muted)]">Compared with your last check-in</p>
              <ul className="mt-3 space-y-2">
                {changes.map((c) => (
                  <li key={c.type} className="flex justify-between text-sm">
                    <span>{LABELS[c.type]}</span>
                    <span
                      className={
                        c.delta > 0
                          ? "text-emerald-700"
                          : c.delta < 0
                            ? "text-[var(--danger)]"
                            : "text-[var(--muted)]"
                      }
                    >
                      {c.delta > 0 ? "+" : ""}
                      {c.delta} ({c.before} → {c.now})
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}
        </div>
      </div>

      {chartData.length >= 2 ? (
        <section className="mt-8 rounded-2xl bg-[var(--surface)] p-5">
          <h3 className="font-[family-name:var(--font-display)] text-xl">Over time</h3>
          <div className="mt-4 h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e5e0d8" />
                <XAxis dataKey="date" tick={{ fontSize: 12 }} />
                <YAxis domain={[0, 100]} tick={{ fontSize: 12 }} />
                <Tooltip />
                <Legend />
                {TRACKED.map((key, i) => (
                  <Line
                    key={key}
                    type="monotone"
                    dataKey={LABELS[key]}
                    stroke={["#1f6f5b", "#c46b4a", "#6b8cae", "#7a5c7a", "#c4a06a", "#3d4f6a"][i]}
                    strokeWidth={2}
                    dot={false}
                    connectNulls
                  />
                ))}
              </LineChart>
            </ResponsiveContainer>
          </div>
        </section>
      ) : (
        <p className="mt-8 text-sm text-[var(--muted)]">
          Add at least two check-ins to see how things move over time.
        </p>
      )}

      {entries.length > 0 ? (
        <section className="mt-8">
          <h3 className="font-[family-name:var(--font-display)] text-xl">Past check-ins</h3>
          <ul className="mt-3 space-y-2">
            {entries.map((e) => (
              <li
                key={e.id}
                className="flex items-center justify-between gap-3 rounded-xl bg-[var(--surface)] px-4 py-3 text-sm"
              >
                <span>{new Date(e.createdAt).toLocaleString()}</span>
                <span className="truncate text-[var(--muted)]">{e.note || "—"}</span>
                <span className="tabular-nums">
                  {e.analysis.overallScore != null
                    ? `${Math.round(e.analysis.overallScore)}/100`
                    : "—"}
                </span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {error ? (
        <p className="mt-6 rounded-xl bg-red-50 px-4 py-3 text-sm text-[var(--danger)]" role="alert">
          {error}
        </p>
      ) : null}
    </main>
  );
}
