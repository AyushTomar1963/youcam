"use client";

import { useMutation } from "@tanstack/react-query";
import { useRef, useState } from "react";
import { ImageUpload, type ImagePayload } from "@/components/ImageUpload";
import { TryOnViewer } from "@/components/TryOnViewer";
import { tipForYouCamError } from "@/lib/youcam-errors";
import { postVtoGenerate } from "@/lib/api-client";
import { CATALOG, type CatalogItem } from "@/lib/catalog";
import { getVtoCached, setVtoCached, vtoCacheKey } from "@/lib/vto-session-cache";

export default function TryOnPage() {
  const [image, setImage] = useState<ImagePayload | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [renderedId, setRenderedId] = useState<string | null>(null);
  const [tryOnUrl, setTryOnUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const requestIdRef = useRef(0);
  const abortRef = useRef<AbortController | null>(null);
  const renderedIdRef = useRef<string | null>(null);
  renderedIdRef.current = renderedId;

  const selected = CATALOG.find((g) => g.id === selectedId) ?? null;
  const rendered = CATALOG.find((g) => g.id === renderedId) ?? null;
  const loadingAfter = Boolean(selectedId) && selectedId !== renderedId;

  const vtoMutation = useMutation({
    mutationFn: async ({
      item,
      person,
      myRequestId,
      signal,
    }: {
      item: CatalogItem;
      person: ImagePayload;
      myRequestId: number;
      signal: AbortSignal;
    }) => {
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
      // Revert selection to whatever the after image still shows
      setSelectedId(renderedIdRef.current);
      setError(tipForYouCamError(undefined, err.message));
    },
  });

  const pickItem = (item: CatalogItem) => {
    if (!image) return;
    if (item.id === selectedId && item.id === renderedId) return;

    setSelectedId(item.id);
    setError(null);

    const cacheKey = vtoCacheKey(
      image.previewUrl,
      item.garmentImageUrl,
      item.category,
    );
    const cached = getVtoCached(cacheKey);
    if (cached) {
      abortRef.current?.abort();
      abortRef.current = null;
      setTryOnUrl(cached);
      setRenderedId(item.id);
      return;
    }

    abortRef.current?.abort();
    const ac = new AbortController();
    abortRef.current = ac;
    const myRequestId = ++requestIdRef.current;

    vtoMutation.mutate({
      item,
      person: image,
      myRequestId,
      signal: ac.signal,
    });
  };

  return (
    <main className="mx-auto max-w-5xl px-4 py-10">
      <h1 className="font-[family-name:var(--font-display)] text-4xl text-[var(--ink)] md:text-5xl">
        Try On
      </h1>
      <p className="mt-3 max-w-xl text-lg leading-relaxed text-[var(--muted)]">
        One photo of you — then tap a piece to see how it looks.
      </p>

      <div className="mt-10 grid gap-8 lg:grid-cols-[300px_1fr]">
        <div className="space-y-4">
          <div className="rounded-2xl bg-[var(--surface)] p-5 shadow-[0_1px_0_var(--line)]">
            <h2 className="font-[family-name:var(--font-display)] text-xl">Your photo</h2>
            <p className="mt-2 text-sm text-[var(--muted)]">
              Stand so your head and shoulders are in the shot. We&apos;ll reuse
              this shot for every try-on.
            </p>
            <div className="mt-4">
              <ImageUpload
                mode="vto"
                cta="Upload from gallery"
                cameraCta="Use camera"
                cameraTitle="Your photo"
                cameraTip="Step back so shoulders are visible."
                hint="Head and shoulders · facing the camera"
                onImage={(payload) => {
                  abortRef.current?.abort();
                  setImage(payload);
                  setTryOnUrl(null);
                  setSelectedId(null);
                  setRenderedId(null);
                  setError(null);
                }}
              />
            </div>
            {image ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={image.previewUrl}
                alt="Your photo"
                className="mt-4 max-h-48 w-full rounded-xl object-cover"
              />
            ) : null}
          </div>
        </div>

        <div>
          <h2 className="font-[family-name:var(--font-display)] text-2xl">Shop the look</h2>
          <p className="mt-1 text-sm text-[var(--muted)]">
            Tap either to try it on.
          </p>
          <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
            {CATALOG.map((item) => (
              <button
                key={item.id}
                type="button"
                disabled={!image}
                onClick={() => pickItem(item)}
                className={`overflow-hidden rounded-2xl bg-[var(--surface)] text-left transition disabled:opacity-40 ${
                  selectedId === item.id ? "ring-2 ring-[var(--accent)]" : ""
                }`}
              >
                <div
                  className="aspect-[4/5] bg-[var(--wash)]"
                  style={{ backgroundColor: `${item.colorHex}18` }}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={item.imagePath}
                    alt={item.name}
                    className="h-full w-full object-contain p-3"
                  />
                </div>
                <div className="p-3">
                  <p className="text-sm font-medium text-[var(--ink)]">{item.name}</p>
                  <p className="text-xs text-[var(--muted)]">{item.price}</p>
                </div>
              </button>
            ))}
          </div>

          <div className="mt-8 max-w-xl">
            {image ? (
              <TryOnViewer
                beforeUrl={image.previewUrl}
                afterUrl={tryOnUrl}
                selectedGarmentName={selected?.name}
                renderedGarmentName={rendered?.name}
                loadingAfter={loadingAfter}
                confidenceNote={
                  rendered
                    ? `Preview of ${rendered.name} — a look check, not a sizing guarantee.`
                    : selected
                      ? "Generating your try-on…"
                      : "Pick a piece above to see the after shot."
                }
              />
            ) : null}
          </div>
        </div>
      </div>

      {error ? (
        <p className="mt-6 rounded-xl bg-red-50 px-4 py-3 text-sm text-[var(--danger)]" role="alert">
          {error}
        </p>
      ) : null}
    </main>
  );
}
