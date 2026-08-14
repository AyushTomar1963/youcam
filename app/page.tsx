import Link from "next/link";

const EXPERIENCES = [
  {
    href: "/skin-to-cart",
    title: "Skin-to-Cart",
    line: "A selfie for your skin, colors that suit you, then try a piece on.",
  },
  {
    href: "/progress-mirror",
    title: "Progress Mirror",
    line: "Check in over time and see what’s actually changing.",
  },
  {
    href: "/try-on",
    title: "Try On",
    line: "See yourself in the clothes before you decide.",
  },
];

export default function HomePage() {
  return (
    <main className="relative min-h-[calc(100vh-4rem)] overflow-hidden">
      <div
        className="pointer-events-none absolute inset-0 -z-10"
        style={{
          background:
            "radial-gradient(ellipse 80% 55% at 20% 10%, #d9e8df 0%, transparent 55%), radial-gradient(ellipse 70% 50% at 90% 20%, #e8d9c8 0%, transparent 50%), linear-gradient(180deg, #f7f3ec 0%, #ebe4d8 100%)",
        }}
      />

      <div className="mx-auto max-w-5xl px-4 pb-20 pt-16 md:pt-24">
        <p className="font-[family-name:var(--font-display)] text-5xl leading-none tracking-tight text-[var(--ink)] md:text-7xl">
          MirrorCart
        </p>
        <h1 className="mt-6 max-w-xl text-xl text-[var(--ink)] md:text-2xl">
          Know your skin. Find your colors. See the outfit on you.
        </h1>
        <p className="mt-3 max-w-lg text-[var(--muted)]">
          Three simple tools — pick the one that fits what you need right now.
        </p>

        <div className="mt-14 grid gap-8 md:grid-cols-3">
          {EXPERIENCES.map((c) => (
            <Link
              key={c.href}
              href={c.href}
              className="group block border-t border-[var(--ink)]/20 pt-5 transition hover:border-[var(--accent)]"
            >
              <h2 className="mt-1 font-[family-name:var(--font-display)] text-2xl text-[var(--ink)] group-hover:text-[var(--accent)]">
                {c.title}
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-[var(--muted)]">{c.line}</p>
              <span className="mt-4 inline-block text-sm font-medium text-[var(--accent)]">
                Get started →
              </span>
            </Link>
          ))}
        </div>
      </div>
    </main>
  );
}
