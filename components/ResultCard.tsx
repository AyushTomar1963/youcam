"use client";

type Props = {
  title: string;
  children: React.ReactNode;
  className?: string;
};

export function ResultCard({ title, children, className = "" }: Props) {
  return (
    <section
      className={`rounded-2xl bg-[var(--surface)] p-5 shadow-[0_1px_0_var(--line)] ${className}`}
    >
      <h3 className="font-[family-name:var(--font-display)] text-xl text-[var(--ink)]">
        {title}
      </h3>
      <div className="mt-4">{children}</div>
    </section>
  );
}
