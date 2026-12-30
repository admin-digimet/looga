'use client';

import * as React from 'react';
import { useEffect, useState, Suspense } from 'react';
import { createEventCheckout } from '@looga/event-ui';
const { CheckoutConfirmation } = createEventCheckout(React);
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useAuthStore } from '@/lib/store/authStore';
import { paymentReference, sessionReference } from '@/lib/ux09';
import { useQuery } from '@tanstack/react-query';
import { Check, Loader2, Clock3, Ticket, Compass, AlertCircle, RefreshCw } from 'lucide-react';
import { PublicHeader } from '@/components/PublicHeader';
import { PublicFooter } from '@/components/PublicFooter';
import { getTicketByReference } from '@/lib/api/payment';

const POLL_INTERVAL_MS = 2_000;
const LONG_WAIT_MS = 30_000;

const primaryButton = 'inline-flex w-full items-center justify-center gap-2 rounded-xl fusion-action px-5 py-3.5 text-sm font-bold text-ink transition hover:bg-[var(--ux-hover)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FF5C1A]';
const secondaryButton = 'inline-flex w-full items-center justify-center gap-2 rounded-xl border border-[var(--ux-line)] px-5 py-3.5 text-sm font-semibold text-ink transition hover:bg-[var(--ux-soft)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FF5C1A]';

function PageFrame({ children }: { children: React.ReactNode }) {
  return (
    <div className="fusion-page fusion-payment flex flex-col">
      <PublicHeader />
      <main className="flex w-full flex-1 items-center justify-center px-5 py-12 md:px-8 md:py-20">
        <section className="fusion-panel w-full max-w-[30rem] p-6 text-center sm:p-9" aria-live="polite">
          {children}
        </section>
      </main>
      <PublicFooter />
    </div>
  );
}

function TicketLink() {
  return <Link href="/tickets" className={primaryButton}><Ticket className="h-4 w-4" aria-hidden="true" />Voir mes billets</Link>;
}

function PaymentSuccessContent() {
  const owner=useAuthStore(s=>s.user?.id);
  const router = useRouter();
  const searchParams = useSearchParams();
  const queryReference = paymentReference(searchParams);
  const [reference, setReference] = useState(queryReference);
  const [elapsed, setElapsed] = useState(false);

  // Le prestataire peut revenir sans référence dans l'URL.
  // On conserve le mécanisme de secours existant, stocké avant le checkout.
  useEffect(() => {
    if (queryReference) {
      setReference(queryReference);
      return;
    }
    const stored = sessionReference();
    setReference(stored ?? '');
  }, [queryReference]);

  useEffect(() => {
    setElapsed(false);
    if (!reference) return;
    const timer = window.setTimeout(() => setElapsed(true), LONG_WAIT_MS);
    return () => window.clearTimeout(timer);
  }, [reference]);

  const { data: ticket, error, refetch, isFetching } = useQuery({
    queryKey: ['ticket-by-ref', reference, owner],
    queryFn: () => getTicketByReference(reference),
    enabled: Boolean(reference),
    retry: 1,
    // Le message change après 30 secondes, mais la vérification continue.
    refetchInterval: (query) => {
      const status = query.state.data?.status;
      if (status === 'valid' || status === 'used' || status === 'cancelled' || status === 'expired') return false;
      return POLL_INTERVAL_MS;
    },
    refetchOnWindowFocus: false,
  });

  useEffect(() => {
    if (ticket?.status === 'cancelled' && reference) {
      router.replace(`/payment/error?reference=${encodeURIComponent(reference)}`);
    }
  }, [ticket?.status, reference, router]);

  const confirmed = ticket?.status === 'valid' || ticket?.status === 'used';
  const expired = ticket?.status === 'expired';

  if (!reference) {
    return <>
      <Clock3 className="mx-auto mb-5 h-14 w-14 text-[var(--ux-brand)]" aria-hidden="true" />
      <h1 className="font-heading text-2xl font-extrabold">Référence manquante</h1>
      <p className="mb-7 mt-3 text-sm leading-relaxed text-ink-muted">Impossible de retrouver la référence de ton paiement. Vérifie tes billets dans ton espace.</p>
      <TicketLink />
    </>;
  }

  if (confirmed && ticket) {
    return <div className="looga-event-theme"><CheckoutConfirmation title={ticket.eventName} reference={reference} ticketsHref="/tickets" discoverHref="/"/></div>;
  }

  if (expired) {
    return <>
      <AlertCircle className="mx-auto mb-5 h-14 w-14 text-[var(--ux-brand)]" aria-hidden="true" />
      <h1 className="font-heading text-xl font-extrabold">Billet expiré</h1>
      <p className="mb-7 mt-3 text-sm leading-relaxed text-ink-muted">Le billet associé à cette référence est expiré. Consulte « Mes billets » pour vérifier son statut.</p>
      <TicketLink />
    </>;
  }

  if (ticket?.status === 'cancelled') {
    return <>
      <Loader2 className="mx-auto mb-4 h-11 w-11 animate-spin text-[var(--ux-brand)]" aria-hidden="true" />
      <p className="text-sm text-ink-muted">Redirection vers le suivi de ton paiement…</p>
    </>;
  }

  if (elapsed) {
    return <>
      <Clock3 className="mx-auto mb-5 h-14 w-14 text-[var(--ux-brand)]" aria-hidden="true" />
      <h1 className="font-heading text-xl font-extrabold leading-snug">La confirmation prend un peu plus de temps…</h1>
      <p className="mt-4 text-sm leading-relaxed text-ink-muted">Nous vérifions toujours ton paiement. Tu peux consulter « Mes billets » pour suivre sa confirmation. Évite de recommencer le paiement tant que son statut n&apos;est pas clarifié.</p>
      <div className="mt-6"><TicketLink /></div>
      <p className="mt-4 flex items-center justify-center gap-2 text-xs text-ink-muted"><Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />Vérification toujours en cours</p>
      <p className="mt-3 break-all text-xs text-ink-muted">Référence : {reference}</p>
    </>;
  }

  return <>
    {error && !isFetching ? <AlertCircle className="mx-auto mb-5 h-12 w-12 text-[var(--ux-brand)]" aria-hidden="true" /> : <Loader2 className="mx-auto mb-5 h-12 w-12 animate-spin text-[var(--ux-brand)]" aria-hidden="true" />}
    <h1 className="font-heading text-xl font-extrabold">Vérification du paiement…</h1>
    <p className="mt-3 text-sm leading-relaxed text-ink-muted">Nous attendons la confirmation de ton paiement avant de rendre ton billet disponible.</p>
    {error && <button type="button" onClick={() => void refetch()} className={`${secondaryButton} mt-5`}><RefreshCw className="h-4 w-4" aria-hidden="true" />Réessayer la vérification</button>}
    <p className="mt-5 break-all text-xs text-ink-muted">Référence : {reference}</p>
  </>;
}

export default function PaymentSuccessPage() {
  return (
    <Suspense fallback={<PageFrame><Loader2 className="mx-auto h-12 w-12 animate-spin text-[var(--ux-brand)]" aria-label="Chargement" /></PageFrame>}>
      <PageFrame><PaymentSuccessContent /></PageFrame>
    </Suspense>
  );
}
