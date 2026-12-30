import { PageIntro } from './experience/PageIntro';
import type { ReactNode } from 'react';
import { PublicHeader } from '@/components/PublicHeader';
import { PublicFooter } from '@/components/PublicFooter';

export interface InfoSection {
  heading: string;
  body: ReactNode;
}

export interface InfoPageProps {
  title: string;
  intro?: ReactNode;
  sections?: InfoSection[];
  children?: ReactNode;
}

export function InfoPage({ title, intro, sections, children }: InfoPageProps) {
  return (
    <div className="fusion-page fusion-reading flex flex-col">
      <PublicHeader />

      <PageIntro title={title} intro={intro} />

      <main className="mx-auto w-full max-w-[54rem] flex-1 px-4 pb-16 md:px-8">
        {sections?.map((section) => (
          <section key={section.heading} className="mb-5 last:mb-0 rounded-[24px] border border-[var(--ux-line)] bg-white p-5 sm:p-8 [overflow-wrap:anywhere]">
            <h2 className="font-heading font-bold text-ink text-xl md:text-2xl mb-3">
              {section.heading}
            </h2>
            <div className="text-ink-muted text-sm md:text-base leading-relaxed space-y-3">
              {section.body}
            </div>
          </section>
        ))}
        {children}
      </main>

      <PublicFooter />
    </div>
  );
}
