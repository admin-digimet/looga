import type { Metadata } from 'next';
import { Mail, MessageSquare, Phone } from 'lucide-react';
import { PublicHeader } from '@/components/PublicHeader';
import { AboutFooter } from '@/components/AboutFooter';
import { ContactForm } from '@/components/ContactForm';

export const metadata: Metadata = {
  title: 'Contactez-nous — Looga',
  description: 'Une question, une suggestion ? L’équipe Looga est à votre écoute.',
};

const channels = [
  { icon: Mail, title: 'Email', value: 'contact@looga-ci.com', description: 'Réponse sous 24 à 48 h ouvrées.' },
  { icon: Phone, title: 'Téléphone', value: 'Non communiqué', description: 'Utilisez le formulaire ou notre adresse e-mail.' },
  { icon: MessageSquare, title: 'Réseaux sociaux', value: '@looga.exp', description: 'Instagram, Twitter / X, LinkedIn, TikTok.' },
];

export default function ContactPage() {
  return (
    <div className="fusion-page fusion-promo">
      <PublicHeader />
      <main className="flex-1">
        <section className="fusion-brand">
          <div className="relative max-w-5xl mx-auto px-5 md:px-8 py-10 md:py-16">
            <p className="text-xs md:text-sm font-bold uppercase tracking-[0.2em] text-orange-200 mb-6">CONTACTER LOOGA</p>
            <h1 className="font-heading font-extrabold text-4xl md:text-6xl tracking-tight leading-[1.1] mb-7 max-w-4xl">
              Une question, un partenariat ou une suggestion ?
            </h1>
            <p className="text-white/85 text-base md:text-lg leading-relaxed max-w-2xl">
              Notre équipe est disponible pour répondre à vos questions et vous accompagner sur Looga.
            </p>
          </div>
        </section>

        <div className="max-w-5xl mx-auto px-5 md:px-8 py-16 md:py-20">
          <section aria-label="Nos coordonnées" className="grid grid-cols-1 md:grid-cols-3 gap-5 mb-12">
            {channels.map((channel) => {
              const Icon = channel.icon;
              return (
                <div key={channel.title} className="rounded-3xl bg-white border border-[var(--ux-line)] p-7">
                  <div className="w-12 h-12 rounded-2xl bg-[var(--ux-soft)] flex items-center justify-center mb-5">
                    <Icon className="w-6 h-6 text-[var(--ux-brand)]" />
                  </div>
                  <h2 className="font-heading font-bold text-xl mb-2">{channel.title}</h2>
                  <p className="text-ink font-medium text-sm break-words">{channel.value}</p>
                  <p className="text-ink-muted text-sm mt-2 leading-relaxed">{channel.description}</p>
                </div>
              );
            })}
          </section>

          <section className="rounded-3xl bg-white border border-[var(--ux-line)] p-6 md:p-10 mb-8">
            <h2 className="font-heading font-bold text-2xl md:text-3xl mb-2">Écrivez-nous</h2>
            <p className="text-ink-muted text-sm md:text-base mb-8">
              Remplissez le formulaire ci-dessous et notre équipe reviendra vers vous sous 24 à 48 h ouvrées.
            </p>
            {/* Le formulaire d'origine est conservé : champs, validation et envoi inchangés. */}
            <div className="mx-auto max-w-[32rem]">
              <ContactForm />
            </div>
          </section>

          <section className="rounded-3xl bg-white border border-[var(--ux-line)] p-7 md:p-10">
            <h2 className="font-heading font-bold text-2xl mb-3">Vous êtes organisateur ?</h2>
            <p className="text-ink-muted text-sm md:text-base leading-relaxed mb-3">
              Pour toute demande commerciale, partenariat ou accompagnement organisateur, contactez directement notre équipe dédiée.
            </p>
            <p className="text-ink-muted text-sm md:text-base leading-relaxed">
              Contact : <span className="font-semibold text-ink">partenariat@looga-ci.com</span> — notre équipe reviendra rapidement vers vous afin d’échanger sur votre projet ou vos événements.
            </p>
          </section>
        </div>
      </main>
      <AboutFooter />
    </div>
  );
}
