"use client";

import { useMutation } from "@tanstack/react-query";
import { useMemo, useRef, useState } from "react";
import { ImageUpload, type ImagePayload } from "@/components/ImageUpload";
import { LoadingState } from "@/components/LoadingState";
import { SkinReport } from "@/components/SkinReport";
import { TryOnViewer } from "@/components/TryOnViewer";
import { postSkinAnalyze, postVtoGenerate } from "@/lib/api-client";
import { getCatalogByIds, type CatalogItem } from "@/lib/catalog";
import { recommendFromSkin, type Recommendation } from "@/lib/recommend";
import { tipForYouCamError } from "@/lib/youcam-errors";
import type { AnalyzeSkinResult } from "@/lib/youcam/types";
import { getVtoCached, setVtoCached, vtoCacheKey } from "@/lib/vto-session-cache";

function GarmentGrid({
  items,
  selectedId,
  pending,
  onPick,
}: {
  items: CatalogItem[];
  selectedId: string | null;
  pending: boolean;
  onPick: (g: CatalogItem) => void;
}) {
  return (
    <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3">
      {items.map((g) => (
        <button
          key={g.id}
          type="button"
          disabled={pending}
          onClick={() => onPick(g)}
          className={`overflow-hidden rounded-xl border-2 text-left transition disabled:opacity-50 ${
            selectedId === g.id
              ? "border-[var(--accent)]"
              : "border-transparent hover:border-[var(--line)]"
          }`}
        >
          <div
            className="flex aspect-[4/5] items-center justify-center bg-[var(--wash)]"
            style={{ backgroundColor: `${g.colorHex}18` }}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={g.imagePath}
              alt=""
              className="h-full w-full object-contain p-2"
            />
          </div>
          <span className="block px-2 py-1 text-xs font-medium text-[var(--ink)]">
            {g.name}
          </span>
          <span className="block px-2 pb-1 text-[10px] text-[var(--muted)]">
            {g.price}
          </span>
          <span className="block px-2 pb-2 text-[10px] text-[var(--accent)]">
            Try it on →
          </span>
        </button>
      ))}
    </div>
  );
}

export default function SkinToCartPage() {
  const [faceImage, setFaceImage] = useState<ImagePayload | null>(null);
  const [bodyImage, setBodyImage] = useState<ImagePayload | null>(null);
  const [analysis, setAnalysis] = useState<AnalyzeSkinResult | null>(null);
  const [recommendation, setRecommendation] = useState<Recommendation | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [renderedId, setRenderedId] = useState<string | null>(null);
  const [tryOnUrl, setTryOnUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [showBrowse, setShowBrowse] = useState(false);
  const step2Ready = Boolean(analysis);
  const requestIdRef = useRef(0);
  const abortRef = useRef<AbortController | null>(null);
  const renderedIdRef = useRef<string | null>(null);

  const analyzeMutation = useMutation({
    mutationFn: async (payload: ImagePayload) => {
      const result = await postSkinAnalyze({
        imageBase64: payload.base64,
        mimeType: payload.mimeType,
      });
      return { result, payload };
    },
    onSuccess: ({ result, payload }) => {
      setFaceImage(payload);
      setAnalysis(result);
      const rec = recommendFromSkin(result, payload.cheekRgb);
      setRecommendation(rec);
      setSelectedId(null);
      setRenderedId(null);
      setTryOnUrl(null);
      setShowBrowse(false);
      setError(null);
    },
    onError: (err: Error) => {
      setError(tipForYouCamError(undefined, err.message));
    },
  });

  const vtoMutation = useMutation({
    mutationFn: async ({
      garmentId,
      person,
      myRequestId,
      signal,
    }: {
      garmentId: string;
      person: ImagePayload;
      myRequestId: number;
      signal: AbortSignal;
    }) => {
      const item = getCatalogByIds([garmentId])[0];
      if (!item) throw new Error("Unknown garment");

      const cacheKey = vtoCacheKey(
        person.previewUrl,
        item.garmentImageUrl,
        item.category,
      );
      const cached = getVtoCached(cacheKey);
      if (cached) return { url: cached, item, myRequestId };

      const result = await postVtoGenerate(
        {
          personImageBase64: person.base64,
          garmentImageUrl: item.garmentImageUrl,
          mimeType: person.mimeType,
          garmentCategory: item.category,
        },
        signal,
      );
      setVtoCached(cacheKey, result.resultImageUrl);
      return { url: result.resultImageUrl, item, myRequestId };
    },
    onSuccess: (data) => {
      if (data.myRequestId !== requestIdRef.current) return;
      setTryOnUrl(data.url);
      setRenderedId(data.item.id);
      setError(null);
    },
    onError: (err: Error) => {
      if (err.name === "AbortError") return;
      setSelectedId(renderedIdRef.current);
      setError(tipForYouCamError(undefined, err.message));
    },
  });

  const featured = useMemo(
    () =>
      recommendation ? getCatalogByIds(recommendation.featuredGarmentIds) : [],
    [recommendation],
  );
  const browse = useMemo(
    () =>
      recommendation ? getCatalogByIds(recommendation.browseGarmentIds) : [],
    [recommendation],
  );
  const selectedGarment = useMemo(
    () => (selectedId ? getCatalogByIds([selectedId])[0] ?? null : null),
    [selectedId],
  );
  const renderedGarment = useMemo(
    () => (renderedId ? getCatalogByIds([renderedId])[0] ?? null : null),
    [renderedId],
  );
  renderedIdRef.current = renderedId;
  const loadingAfter = Boolean(selectedId) && selectedId !== renderedId;

  const pickGarment = (g: CatalogItem) => {
    if (!bodyImage) {
      setError(
        "Add a body photo in Step 2 first, then tap a piece to try it on.",
      );
      return;
    }
    if (g.id === selectedId && g.id === renderedId) return;

    setSelectedId(g.id);
    setError(null);

    const cacheKey = vtoCacheKey(
      bodyImage.previewUrl,
      g.garmentImageUrl,
      g.category,
    );
    const cached = getVtoCached(cacheKey);
    if (cached) {
      abortRef.current?.abort();
      abortRef.current = null;
      setTryOnUrl(cached);
      setRenderedId(g.id);
      return;
    }

    abortRef.current?.abort();
    const ac = new AbortController();
    abortRef.current = ac;
    const myRequestId = ++requestIdRef.current;

    vtoMutation.mutate({
      garmentId: g.id,
      person: bodyImage,
      myRequestId,
      signal: ac.signal,
    });
  };

  return (
    <main className="mx-auto max-w-5xl px-4 py-10">
      <h1 className="font-[family-name:var(--font-display)] text-4xl text-[var(--ink)] md:text-5xl">
        Skin-to-Cart
      </h1>
      <p className="mt-3 max-w-xl text-lg leading-relaxed text-[var(--muted)]">
        Two separate steps: a selfie for skin analysis, then a body photo when
        you want to try clothes on.
      </p>

      {/* ——— Skin analysis ——— */}
      <div className="mt-10 grid gap-8 lg:grid-cols-2">
        <section className="space-y-3">
          <p className="text-sm font-medium text-[var(--ink)]">
            Step 1 — Skin analysis
          </p>
          <div className="rounded-2xl bg-[var(--surface)] p-5 shadow-[0_1px_0_var(--line)]">
            <h2 className="font-[family-name:var(--font-display)] text-xl text-[var(--ink)]">
              Take a clear selfie
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-[var(--muted)]">
              Face only. Line up with the oval — we crop for the skin API. Even
              lighting works best.
            </p>
            <div className="mt-4">
              <ImageUpload
                mode="skin"
                cta="Upload from gallery"
                cameraCta="Take a selfie"
                cameraTitle="Your selfie"
                cameraTip="Line up with the oval, then tap Take photo when you’re ready"
                hint="Use the camera oval, or upload a photo — we’ll crop it for you"
                disabled={analyzeMutation.isPending || vtoMutation.isPending}
                  onImage={(payload) => {
                    abortRef.current?.abort();
                    setAnalysis(null);
                    setRecommendation(null);
                    setTryOnUrl(null);
                    setRenderedId(null);
                    setSelectedId(null);
                    setBodyImage(null);
                    analyzeMutation.mutate(payload);
                  }}
              />
            </div>
            {faceImage ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={faceImage.previewUrl}
                alt="Your selfie"
                className="mt-4 max-h-52 w-full rounded-xl object-cover"
              />
            ) : null}
            {analyzeMutation.isPending ? (
              <div className="mt-4">
                <LoadingState message="Analyzing your skin…" />
              </div>
            ) : null}
          </div>
        </section>

        <div className="space-y-4">
          {analysis ? <SkinReport analysis={analysis} /> : null}

          {recommendation ? (
            <section className="rounded-2xl bg-[var(--surface)] p-5">
              <h3 className="font-[family-name:var(--font-display)] text-xl">
                What to focus on
              </h3>
              <ul className="mt-3 space-y-3">
                {recommendation.focusAreas.map((f) => (
                  <li key={f.area} className="text-sm">
                    <p className="font-medium text-[var(--ink)]">{f.area}</p>
                    <p className="text-[var(--muted)]">
                      {f.reason} — {f.tip}
                    </p>
                  </li>
                ))}
              </ul>

              <h3 className="mt-6 font-[family-name:var(--font-display)] text-xl">
                Colors that often flatter you
              </h3>
              <p className="mt-1 text-sm text-[var(--muted)]">
                {recommendation.undertoneExplanation}
              </p>
              <p className="mt-1 text-xs leading-relaxed text-[var(--muted)]">
                {recommendation.undertoneMethodNote}
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                {recommendation.palette.map((swatch) => (
                  <div key={swatch.hex} className="w-24 text-center">
                    <div
                      className="mx-auto h-12 w-12 rounded-full border border-[var(--line)]"
                      style={{ backgroundColor: swatch.hex }}
                      title={swatch.why}
                    />
                    <p className="mt-1 text-xs text-[var(--muted)]">{swatch.name}</p>
                  </div>
                ))}
              </div>
            </section>
          ) : (
            <div className="rounded-2xl border border-dashed border-[var(--line)] bg-[var(--wash)]/40 p-6 text-sm text-[var(--muted)]">
              Skin scores and color suggestions appear here after Step 1.
            </div>
          )}
        </div>
      </div>

      {/* ——— Try-on (segregated) ——— */}
      <section
        className={`mt-12 border-t border-[var(--line)] pt-10 transition ${
          step2Ready ? "" : "pointer-events-none opacity-45"
        }`}
        aria-disabled={!step2Ready}
      >
        <p className="text-sm font-medium text-[var(--ink)]">
          Step 2 — Try clothes on
        </p>
        <p className="mt-1 max-w-2xl text-sm text-[var(--muted)]">
          {step2Ready
            ? "Separate from your selfie: add a head-and-shoulders body photo, then tap a piece. Featured looks are the cleanest demos."
            : "Finish skin analysis first — then this section unlocks."}
        </p>

        <div className="mt-6 grid gap-8 lg:grid-cols-2">
          <div className="rounded-2xl bg-[var(--surface)] p-5 shadow-[0_1px_0_var(--line)]">
            <h2 className="font-[family-name:var(--font-display)] text-xl text-[var(--ink)]">
              Body photo for try-on
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-[var(--muted)]">
              Stand back so head and shoulders are in frame. Face the camera,
              arms relaxed. Soft daylight beats overhead fluorescents for cleaner
              results.
            </p>
            {step2Ready ? (
              <div className="mt-4">
                <ImageUpload
                  mode="vto"
                  cta="Upload from gallery"
                  cameraCta="Take a body photo"
                  cameraTitle="Body photo for try-on"
                  cameraTip="Step back — head and shoulders in the shot, then tap Take photo."
                  facingMode="user"
                  hint="Head + shoulders · facing forward"
                  disabled={vtoMutation.isPending}
                onImage={(payload) => {
                    abortRef.current?.abort();
                    setBodyImage(payload);
                    setTryOnUrl(null);
                    setRenderedId(null);
                    setError(null);
                  }}
                />
              </div>
            ) : null}
            {bodyImage ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={bodyImage.previewUrl}
                alt="Your body photo"
                className="mt-4 max-h-52 w-full rounded-xl object-cover"
              />
            ) : null}
            {bodyImage ? (
              <p className="mt-2 text-xs text-emerald-700">
                Ready — tap a piece on the right to see it on you.
              </p>
            ) : null}
          </div>

          <div className="space-y-4">
            {recommendation ? (
              <div className="rounded-2xl bg-[var(--surface)] p-5">
                <h3 className="font-[family-name:var(--font-display)] text-xl">
                  Pieces for you
                </h3>
                <p className="mt-1 text-sm text-[var(--muted)]">
                  Tap a piece to try it on.
                </p>
                <GarmentGrid
                  items={featured}
                  selectedId={selectedId}
                  pending={false}
                  onPick={pickGarment}
                />

                {browse.length > 0 ? (
                  <div className="mt-5">
                    <button
                      type="button"
                      onClick={() => setShowBrowse((v) => !v)}
                      className="text-sm font-medium text-[var(--accent)] hover:underline"
                    >
                      {showBrowse
                        ? "Hide more looks"
                        : `Browse more (${browse.length})`}
                    </button>
                    {showBrowse ? (
                      <>
                        <p className="mt-2 text-xs text-[var(--muted)]">
                          Full outfits can look a bit synthetic on busy lighting.
                        </p>
                        <GarmentGrid
                          items={browse}
                          selectedId={selectedId}
                          pending={false}
                          onPick={pickGarment}
                        />
                      </>
                    ) : null}
                  </div>
                ) : null}
              </div>
            ) : null}

            {bodyImage || tryOnUrl || loadingAfter ? (
              <TryOnViewer
                beforeUrl={bodyImage?.previewUrl ?? faceImage?.previewUrl}
                afterUrl={tryOnUrl}
                selectedGarmentName={selectedGarment?.name}
                renderedGarmentName={renderedGarment?.name}
                loadingAfter={loadingAfter}
                confidenceNote={
                  renderedGarment
                    ? `Preview of ${renderedGarment.name} — a look check, not a sizing guarantee.`
                    : selectedGarment
                      ? "Generating your try-on…"
                      : "Tap a piece above to generate your before/after."
                }
              />
            ) : null}
          </div>
        </div>
      </section>

      {error ? (
        <p
          className="mt-6 rounded-xl bg-red-50 px-4 py-3 text-sm text-[var(--danger)]"
          role="alert"
        >
          {error}
        </p>
      ) : null}
    </main>
  );
}
