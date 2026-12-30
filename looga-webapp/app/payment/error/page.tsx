'use client';

import { Suspense, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useAuthStore } from '@/lib/store/authStore';
import { useQuery } from '@tanstack/react-query';
import {
  AlertCircle,
  Clock3,
  Loader2,
  ShieldAlert,
  Ticket,
  Compass,
} from 'lucide-react';
import { PublicHeader } from '@/components/PublicHeader';
import { PublicFooter } from '@/components/PublicFooter';
import { getTicketByReference } from '@/lib/api/payment';

import { paymentReference, sessionReference } from '@/lib/ux09';

const primaryButton =
  'inline-flex w-full items-center justify-center gap-2 rounded-xl fusion-action px-5 py-3.5 text-sm font-bold text-ink transition hover:bg-[var(--ux-hover)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FF5C1A]';
const secondaryButton =
  'inline-flex w-full items-center justify-center gap-2 rounded-xl border border-[var(--ux-line)] px-5 py-3.5 text-sm font-semibold text-ink transition hover:bg-[var(--ux-soft)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FF5C1A]';

function PageFrame({ children }: { children: React.ReactNode }) {
  return (
    <div className="fusion-page fusion-payment flex flex-col">
      <PublicHeader />
      <main className="flex w-full flex-1 items-center justify-center px-5 py-12 md:px-8 md:py-20">
        <section
          className="w-full max-w-[460px] rounded-[24px] border border-[var(--ux-line)] bg-white px-6 py-9 text-center shadow-xl shadow-black/10 sm:px-9 sm:py-11"
          aria-live="polite"
        >
          {children}
        </section>
      </main>
      <PublicFooter />
    </div>
  );
}

function PaymentErrorContent() {
  const params = useSearchParams();
  return (
    <PaymentCheck key={params.toString()} initial={paymentReference(params)} />
  );
}

function PaymentCheck({ initial }: { initial: string }) {
  const owner=useAuthStore(s=>s.user?.id);
  const router = useRouter();
  const [resolved, setResolved] = useState<string | null>(initial || null);
  useEffect(() => {
    if (!initial) setResolved(sessionReference());
  }, [initial]);
  const reference = resolved ?? '';

  const {
    data: ticket,
    isFetching,
    isError,
  } = useQuery({
    queryKey: ['ticket-by-ref', reference, owner],
    queryFn: () => getTicketByReference(reference),
    enabled: Boolean(reference),
    retry: 1,
    refetchInterval: (query) => {
      const status = query.state.data?.status;
      // Un billet confirmé suffit à empêcher d'annoncer un échec.
      if (status === 'valid' || status === 'used') return false;
      // Une annulation / expiration de billet ne suffit PAS à prouver
      // l'échec de la transaction financière : continuer à vérifier.
      return 5_000;
    },
    refetchOnWindowFocus: false,
  });

  useEffect(() => {
    if (
      (ticket?.status === 'valid' || ticket?.status === 'used') &&
      reference
    ) {
      router.replace(
        `/payment/success?reference=${encodeURIComponent(reference)}`,
      );
    }
  }, [ticket?.status, reference, router]);

  // IMPORTANT : getTicketByReference renvoie un statut de BILLET, pas
  // une preuve définitive de paiement échoué. Sans API de statut de
  // transaction vérifié côté serveur, on NE propose PAS de réessayer.
  const confirmed = ticket?.status === 'valid' || ticket?.status === 'used';

  if (resolved === null)
    return (
      <PageFrame>
        <p role="status">Lecture de la référence…</p>
      </PageFrame>
    );
  if (!reference)
    return (
      <PageFrame>
        <h1 className="font-heading text-2xl font-bold">Référence manquante</h1>
        <p className="my-5">
          Impossible de vérifier ce paiement sans référence. Consulte tes
          billets ou contacte l’assistance.
        </p>
        <Link href="/tickets" className={primaryButton}>
          Mes billets
        </Link>
        <Link href="/contact" className={secondaryButton}>
          Contacter l’assistance
        </Link>
      </PageFrame>
    );
  return (
    <PageFrame>
      <div className="mx-auto mb-5 flex h-16 w-16 items-center justify-center rounded-full bg-[var(--ux-soft)]">
        {confirmed || (reference && isFetching && !ticket) ? (
          <Loader2
            className="h-9 w-9 animate-spin text-[var(--ux-brand)]"
            aria-hidden="true"
          />
        ) : (
          <Clock3 className="h-9 w-9 text-[var(--ux-brand)]" aria-hidden="true" />
        )}
      </div>
      <h1 className="font-heading text-2xl font-extrabold tracking-tight sm:text-3xl">
        {confirmed
          ? 'Paiement confirmé'
          : isFetching
            ? 'Nous vérifions ton paiement'
            : isError
              ? 'Vérification indisponible'
              : 'Paiement non confirmé'}
      </h1>
      <p className="mt-3 text-sm leading-relaxed text-ink-muted">
        {confirmed
          ? 'Ton billet est confirmé. Tu vas être redirigé vers la confirmation.'
          : 'Nous ne pouvons pas encore confirmer le statut de ton paiement. Si ton compte a été débité, évite de recommencer le paiement.'}
      </p>

      {!confirmed && (
        <div className="mt-6 rounded-xl border border-[var(--ux-line)] bg-[var(--ux-soft)] p-4 text-left">
          <div className="flex items-center gap-2 text-sm font-semibold text-ink">
            <ShieldAlert
              className="h-5 w-5 shrink-0 text-[var(--ux-brand)]"
              aria-hidden="true"
            />
            Vérifie tes billets
          </div>
          <p className="mt-2 text-xs leading-relaxed text-ink-muted">
            Consulte d'abord « Mes billets » pour vérifier ta réservation. Le
            retour du prestataire ne suffit pas à confirmer un échec définitif.
          </p>
          {isError && (
            <p className="mt-2 flex items-start gap-2 text-xs text-[var(--ux-error)]">
              <AlertCircle
                className="mt-0.5 h-4 w-4 shrink-0"
                aria-hidden="true"
              />
              La vérification est momentanément indisponible.
            </p>
          )}
        </div>
      )}

      {reference && (
        <p className="mt-5 break-all text-xs text-ink-muted">
          Référence : {reference}
        </p>
      )}
      <div className="mt-7 space-y-3">
        <Link href="/tickets" className={primaryButton}>
          <Ticket className="h-4 w-4" aria-hidden="true" /> Voir mes billets
        </Link>
        <Link href="/" className={secondaryButton}>
          <Compass className="h-4 w-4" aria-hidden="true" /> Découvrir d'autres
          événements
        </Link>
      </div>
    </PageFrame>
  );
}

export default function PaymentErrorPage() {
  return (
    <Suspense
      fallback={
        <PageFrame>
          <Loader2
            className="mx-auto h-10 w-10 animate-spin text-[var(--ux-brand)]"
            aria-label="Chargement"
          />
        </PageFrame>
      }
    >
      <PaymentErrorContent />
    </Suspense>
  );
}
