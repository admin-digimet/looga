'use client';

import { PageIntro } from './experience/PageIntro';
import { numberedHeading } from '@/lib/ux09';
import type { ReactNode } from 'react';
import { PublicHeader } from '@/components/PublicHeader';
import { PublicFooter } from '@/components/PublicFooter';
import { usePageContent } from '@/hooks/usePageContent';
import type { InfoSection } from '@/components/InfoPage';

interface LegalInfoPageProps {
  pageKey: string;
  fallbackTitle: string;
  fallbackIntro?: string;
  fallbackSections?: InfoSection[];
  fallbackExtra?: ReactNode;
}

// Conserve le format texte existant du CMS : paragraphes et listes à tirets.
function renderBody(body: string): ReactNode {
  return body.split(/\n\s*\n/).map((block, index) => {
    const lines = block.split('\n');
    if (lines.every((line) => line.trim().startsWith('- '))) {
      return (
        <ul key={index} className="list-disc space-y-2 pl-5">
          {lines.map((line, i) => <li key={i}>{line.replace(/^-\s*/, '')}</li>)}
        </ul>
      );
    }
    return <p key={index}>{block}</p>;
  });
}

export function LegalInfoPage({
  pageKey,
  fallbackTitle,
  fallbackIntro,
  fallbackSections,
  fallbackExtra,
}: LegalInfoPageProps) {
  const { data, isLoading } = usePageContent(pageKey);
  const useFallback = isLoading || !data || (data.sections?.length ?? 0) === 0;
  const title = useFallback ? fallbackTitle : data.title;
  const intro = useFallback ? fallbackIntro : (data.intro ?? undefined);
  const sections: InfoSection[] = useFallback
    ? (fallbackSections ?? [])
    : data.sections.map((section) => ({
        heading: section.heading,
        body: renderBody(section.body),
      }));

  const numbered = sections.some(s=>numberedHeading(s.heading));
  return (
    <div className="fusion-page fusion-reading flex flex-col">
      <PublicHeader />
      <PageIntro eyebrow="Informations Looga" title={title} intro={intro} />
      <main className="mx-auto w-full max-w-[54rem] flex-1 px-4 pb-16 md:px-8">
        <div className="space-y-5 md:space-y-7">
          {sections.map((section, index) => (
            <section
              key={`${section.heading}-${index}`}
              className="fusion-panel p-5 sm:p-8"
            >
              <div className="mb-4 flex items-start gap-3">
                {!numbered && <span aria-hidden="true" className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[var(--ux-soft)] text-sm font-black text-[var(--ux-brand)]">
                  {String(index + 1).padStart(2, '0')}
                </span>}
                <h2 className="font-heading text-xl font-bold leading-snug text-ink sm:text-2xl">
                  {section.heading}
                </h2>
              </div>
              <div className="space-y-3 text-sm leading-7 text-ink-muted sm:text-base   [&_a]:text-[var(--ux-brand)]  [&_a]:underline-offset-4 [&_a:hover]:underline [&_strong]:text-ink [&_li]:mb-1">
                {section.body}
              </div>
            </section>
          ))}
          {fallbackExtra}
        </div>
      </main>
      <PublicFooter />
    </div>
  );
}
