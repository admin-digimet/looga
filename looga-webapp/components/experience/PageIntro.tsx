import type { ReactNode } from 'react';

export function PageIntro({ eyebrow, title, intro }: {
  eyebrow?: string; title: ReactNode; intro?: ReactNode
}) {
  return (
    <div className="fusion-intro">
      {eyebrow && <p className="mb-4 text-xs font-bold uppercase tracking-[.14em] text-[var(--ux-brand)]">{eyebrow}</p>}
      <h1>{title}</h1>
      {intro && <div className="mt-5 max-w-[65ch] leading-relaxed text-[var(--ux-secondary)] md:text-lg">{intro}</div>}
    </div>
  );
}
