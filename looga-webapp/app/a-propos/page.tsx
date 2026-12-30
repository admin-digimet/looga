import Link from 'next/link';
import type { Metadata } from 'next';
import { AboutInfoPage } from '@/components/AboutInfoPage';

export const metadata: Metadata = {
  title: 'À propos — Looga',
  description: 'Découvre, réserve et partage les meilleurs événements à Abidjan avec Looga.',
};

export default function AProposPage() {
  return (
    <AboutInfoPage
      pageKey="a-propos"
      fallbackTitle="Découvre ce qui se passe autour de toi"
      fallbackIntro="Looga est la plateforme qui te permet de découvrir, réserver et partager les meilleurs événements à Abidjan, en quelques secondes."
      fallbackSections={[
        {
          heading: 'Une nouvelle façon de sortir à Abidjan',
          body: (
            <>
              <p className="mb-3">
                Trouver une bonne sortie ne devrait pas être compliqué. Entre les événements dispersés, les informations difficiles à trouver et les réservations peu pratiques, sortir demande souvent plus d’effort que nécessaire.
              </p>
              <p className="mb-3">
                <span className="font-semibold text-ink">Looga simplifie tout.</span>
              </p>
              <p>
                Sur une seule plateforme, tu peux découvrir les événements autour de toi, réserver rapidement et partager avec tes amis.
              </p>
            </>
          ),
        },
        {
          heading: 'Notre vision : créer plus de moments à vivre',
          body: (
            <>
              <p className="mb-3">
                Looga ne se limite pas aux soirées. Notre objectif est de rassembler toutes les expériences qui permettent de passer un bon moment : concerts, festivals, sorties entre amis, activités et événements culturels.
              </p>
              <p>
                Nous voulons rendre la découverte simple, spontanée et accessible à tous.
              </p>
            </>
          ),
        },
        {
          heading: 'Comment ça marche',
          body: (
            <>
              <p className="mb-3">Simple, rapide, efficace :</p>
              <ol className="list-decimal pl-5 space-y-1.5">
                <li>Découvre les événements autour de toi</li>
                <li>Choisis celui qui te correspond</li>
                <li>Réserve en quelques secondes</li>
                <li>Invite tes amis et profite</li>
              </ol>
            </>
          ),
        },
        {
          heading: 'Pour les organisateurs',
          body: (
            <>
              <p className="mb-3">
                Looga aide les organisateurs à gagner en visibilité et à gérer leurs réservations simplement.
              </p>
              <p>
                Crée ton événement, partage-le facilement et accède aux informations de tes participants en temps réel — directement depuis ton <Link href="/organisateur" className="text-[var(--ux-brand)] font-semibold hover:underline">espace organisateur</Link>.
              </p>
            </>
          ),
        },
        {
          heading: 'Prêt à sortir ?',
          body: (
            <>
              <p className="mb-4">
                Découvre les événements autour de toi dès maintenant et ne rate plus rien.
              </p>
              <div className="flex flex-wrap gap-3">
                <Link
                  href="/"
                  className="inline-flex min-h-[48px] items-center justify-center rounded-xl fusion-action px-6 py-3 font-bold text-white hover:bg-[var(--ux-hover)] transition-colors"
                >
                  Voir les événements
                </Link>
                <Link
                  href="/mobile"
                  className="inline-block border border-[var(--ux-line)] text-ink font-semibold py-3 px-6 rounded-xl hover:bg-[var(--ux-soft)] transition-colors"
                >
                  Télécharger l’application
                </Link>
              </div>
            </>
          ),
        },
      ]}
    />
  );
}
