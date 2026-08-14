"use client";

import { useEffect, useState } from "react";
import { ResultCard } from "./ResultCard";

type Props = {
  beforeUrl?: string | null;
  afterUrl?: string | null;
  confidenceNote?: string;
  /** What the user tapped */
  selectedGarmentName?: string | null;
  /** What the after image actually shows (null while loading a switch) */
  renderedGarmentName?: string | null;
  /** True when selected ≠ rendered / in-flight */
  loadingAfter?: boolean;
};

export function TryOnViewer({
  beforeUrl,
  afterUrl,
  confidenceNote,
  selectedGarmentName,
  renderedGarmentName,
  loadingAfter = false,
}: Props) {
  const [afterBroken, setAfterBroken] = useState(false);

  useEffect(() => {
    setAfterBroken(false);
  }, [afterUrl]);

  const showAfter = Boolean(afterUrl) && !loadingAfter && !afterBroken;
  const labelName = loadingAfter
    ? selectedGarmentName
    : renderedGarmentName ?? selectedGarmentName;

  return (
    <ResultCard title="Before & after">
      {labelName ? (
        <p className="mb-3 text-sm text-[var(--muted)]">
          {loadingAfter ? "Trying on" : "Showing"}:{" "}
          <span className="font-medium text-[var(--ink)]">{labelName}</span>
        </p>
      ) : null}
      <div className="grid grid-cols-2 gap-3">
        <figure>
          <div className="aspect-[3/4] overflow-hidden rounded-xl bg-[var(--wash)]">
            {beforeUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={beforeUrl} alt="You" className="h-full w-full object-cover" />
            ) : (
              <div className="flex h-full items-center justify-center text-sm text-[var(--muted)]">
                Before
              </div>
            )}
          </div>
          <figcaption className="mt-2 text-center text-xs text-[var(--muted)]">You</figcaption>
        </figure>
        <figure>
          <div className="relative aspect-[3/4] overflow-hidden rounded-xl bg-[var(--wash)]">
            {showAfter ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                key={afterUrl}
                src={afterUrl!}
                alt={
                  renderedGarmentName
                    ? `Wearing ${renderedGarmentName}`
                    : "Wearing it"
                }
                className="h-full w-full object-cover"
                onError={() => setAfterBroken(true)}
                onLoad={() => setAfterBroken(false)}
              />
            ) : (
              <div className="flex h-full flex-col items-center justify-center gap-2 px-3 text-center text-sm text-[var(--muted)]">
                {loadingAfter ? (
                  <>
                    <span
                      className="inline-block h-5 w-5 animate-spin rounded-full border-2 border-[var(--line)] border-t-[var(--accent)]"
                      aria-hidden
                    />
                    <span>
                      {selectedGarmentName
                        ? `Putting on ${selectedGarmentName}…`
                        : "Putting it on you…"}
                    </span>
                  </>
                ) : afterBroken ? (
                  <>
                    <span>Couldn’t load the preview</span>
                    {afterUrl ? (
                      <a
                        href={afterUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="text-xs text-[var(--accent)] underline"
                      >
                        Open preview
                      </a>
                    ) : null}
                  </>
                ) : (
                  <span>Tap a garment to try it on</span>
                )}
              </div>
            )}
          </div>
          <figcaption className="mt-2 text-center text-xs text-[var(--muted)]">
            Wearing it
          </figcaption>
        </figure>
      </div>
      {confidenceNote ? (
        <p className="mt-4 rounded-xl bg-[var(--wash)] px-3 py-2 text-sm text-[var(--muted)]">
          {confidenceNote}
        </p>
      ) : null}
    </ResultCard>
  );
}
