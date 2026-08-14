"use client";

type Props = {
  message?: string;
};

export function LoadingState({ message = "Working…" }: Props) {
  return (
    <div
      className="flex flex-col items-center justify-center gap-3 rounded-2xl bg-[var(--surface)] px-6 py-12"
      role="status"
      aria-live="polite"
    >
      <div
        className="h-9 w-9 animate-spin rounded-full border-2 border-[var(--line)] border-t-[var(--accent)]"
        aria-hidden
      />
      <p className="text-sm text-[var(--muted)]">{message}</p>
    </div>
  );
}
