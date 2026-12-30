'use client';

import * as React from 'react';
import { useEffect, useState, useRef } from 'react';
import { createEventTickets, canChooseTicket } from '@looga/event-ui';
const { TicketCard, TicketSummary } = createEventTickets(React);
import { getEventById } from '@/lib/api/events';
import { readChoice, saveChoice } from '@/lib/experience/selection';
import { eventCardState } from './EventCard';
import { useRouter } from 'next/navigation';
import {
  X,
  ChevronRight,
  ChevronLeft,
  ChevronDown,
  Minus,
  Plus,
  Loader2,
  Info,
  LockKeyhole,
  Check,
} from 'lucide-react';
import { useAuthStore } from '@/lib/store/authStore';
import { useInitPayment, useInitFreeTicket } from '@/hooks/usePurchase';
import { formatPrice } from '@/lib/utils';
import type { Event, TicketType } from '@/types';
import type { AxiosError } from 'axios';

interface Props {
  event: Event;
  onClose: () => void;
  initialTicketId?: string | null;
}
type Step = 'select' | 'payment' | 'redirecting';

export function TicketModal({ event, onClose, initialTicketId }: Props) {
  const router = useRouter();
  const { isAuthenticated, logout, user } = useAuthStore();
  const initPaymentMutation = useInitPayment();
  const initFreeTicketMutation = useInitFreeTicket();
  const availableTypes = event.ticketTypes.filter((type) =>
    canChooseTicket(type),
  );
  const owner = user?.id ?? null;
  const [restored] = useState(() => readChoice(event.id, owner));
  const dialog = useRef<HTMLDialogElement>(null);
  const locked = useRef(false);
  const [checking, setChecking] = useState(false);
  const [notice, setNotice] = useState('');
  const [step, setStep] = useState<Step>('select');
  const [selectedTypeId, setSelectedTypeId] = useState<string | null>(
    availableTypes.find((t) => t.id === (initialTicketId ?? restored?.ticket))
      ?.id ??
      availableTypes[0]?.id ??
      null,
  );
  const [quantities, setQuantities] = useState<Record<string, number>>(
    restored?.ticket === selectedTypeId && restored
      ? { [restored.ticket]: restored.quantity }
      : {},
  );
  const [expanded, setExpanded] = useState(false);
  const selectedType: TicketType | null =
    event.ticketTypes.find(
      (type) => type.id === selectedTypeId && canChooseTicket(type),
    ) ?? null;
  const quantity = selectedType
    ? Math.min(selectedType.stock, 10, quantities[selectedType.id] ?? 1)
    : 0;
  const total = selectedType ? selectedType.price * quantity : 0;
  // This mirrors the existing payment initiation calculation; the provider/server remains authoritative.
  const serviceFee = total > 0 ? Math.round(total * 0.02) : 0;
  const grandTotal = total + serviceFee;
  const isFree = selectedType?.price === 0;
  const isPending =
    checking ||
    step === 'redirecting' ||
    initPaymentMutation.isPending ||
    initFreeTicketMutation.isPending;
  const error = initPaymentMutation.error ?? initFreeTicketMutation.error;

  function persist(resume = false) {
    saveChoice(
      event.id,
      selectedType && quantity
        ? { ticket: selectedType.id, quantity, owner, at: Date.now(), resume }
        : null,
    );
  }
  function close() {
    if (locked.current || isPending) return;
    persist();
    onClose();
  }
  useEffect(() => {
    const el = dialog.current!;
    const previous = document.activeElement;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    el.showModal();
    return () => {
      el.close();
      document.body.style.overflow = overflow;
      if (previous instanceof HTMLElement) previous.focus();
    };
  }, []);
  useEffect(() => {
    dialog.current?.querySelector<HTMLElement>('h2')?.focus();
  }, [step]);
  function login() {
    persist(true);
    router.push(
      '/auth/login?redirect=' + encodeURIComponent('/events/' + event.id),
    );
  }

  function setActiveQuantity(type: TicketType, next: number) {
    if (!canChooseTicket(type) || isPending) return;
    if (next <= 0) {
      setSelectedTypeId(null);
      setQuantities((previous) => ({ ...previous, [type.id]: 0 }));
      return;
    }
    setSelectedTypeId(type.id);
    setQuantities((previous) => ({
      ...previous,
      [type.id]: Math.max(1, Math.min(10, type.stock, next)),
    }));
  }

  const handleSessionMaybeExpired = (err: unknown): boolean => {
    if ((err as AxiosError)?.response?.status !== 401) return false;
    void logout();
    login();
    return true;
  };

  const getErrorMessage = (err: unknown): string => {
    const e = err as AxiosError<{
      message?: string;
      error?: string | { message?: string };
      reservationId?: string;
    }>;
    const status = e?.response?.status;
    if (status === 401) return 'Session expirée. Reconnecte-toi puis réessaie.';
    if (status === 410)
      return 'Réservation expirée. Vérifie les disponibilités avant de reprendre.';
    if (status === 422)
      return e.response?.data?.message ?? 'Données invalides.';
    if (status === 409 && e.response?.data?.reservationId)
      return 'Paiement en cours de vérification. Ne recommence pas un nouvel achat.';
    const detail = e?.response?.data?.error;
    if (typeof detail === 'string') return detail;
    if (detail?.message) return detail.message;
    if (status === 409) return 'Réservation indisponible.';
    if (e?.response?.data?.message) return e.response.data.message;
    if (!e?.response)
      return 'Impossible de se connecter. Vérifie ta connexion internet.';
    return 'Une erreur est survenue. Réessaie.';
  };

  async function proceed() {
    if (!selectedType || quantity < 1 || isPending || locked.current) return;
    if (!isAuthenticated) {
      login();
      return;
    }
    locked.current = true;
    setChecking(true);
    setNotice('');
    let submitted = false;
    try {
      const fresh = await getEventById(event.id);
      const ticket = fresh.ticketTypes.find((t) => t.id === selectedType.id);
      const state = eventCardState(fresh);
      if (
        fresh.id !== event.id ||
        fresh.status !== 'published' ||
        state.soldOut ||
        state.ended ||
        !ticket ||
        !canChooseTicket(ticket) ||
        ticket.stock < quantity ||
        ticket.price !== selectedType.price
      ) {
        setNotice(
          'Disponibilité ou tarif modifié. Recharge la fiche pour revoir les billets.',
        );
        setStep('select');
        return;
      }
      const session = useAuthStore.getState();
      if (!owner || !session.isAuthenticated || session.user?.id !== owner) {
        setNotice('Session modifiée. Reviens à la fiche.');
        return;
      }
      if (!isFree && step === 'select') {
        setStep('payment');
        return;
      }
      submitted = true;
      handleSubmit(selectedType);
    } catch {
      setNotice('Impossible de vérifier les disponibilités. Réessaie.');
    } finally {
      setChecking(false);
      if (!submitted) locked.current = false;
    }
  }
  function handleSubmit(selectedType: TicketType) {
    const payload = {
      eventId: event.id,
      ticketTypeId: selectedType.id,
      quantity,
    };
    setStep('redirecting');
    if (isFree) {
      initFreeTicketMutation.mutate(payload, {
        onSuccess: () => {
          saveChoice(event.id, null);
          onClose();
          router.push('/tickets');
        },
        onError: (err) => {
          locked.current = false;
          setStep('select');
          handleSessionMaybeExpired(err);
        },
      });
    } else {
      initPaymentMutation.mutate(payload, {
        onSuccess: ({ checkoutUrl, reference }) => {
          saveChoice(event.id, null);
          if (reference)
            sessionStorage.setItem('looga_last_payment_ref', reference);
          window.location.href = checkoutUrl;
        },
        onError: (err) => {
          locked.current = false;
          setStep('payment');
          handleSessionMaybeExpired(err);
        },
      });
    }
  }

  const recap =
    isFree && selectedType ? (
      <div className="looga-ticket-summary">
        <p>
          {selectedType.name} × {quantity}
        </p>
        <p>Gratuit · Aucun frais</p>
        <strong>Total · 0 FCFA</strong>
      </div>
    ) : (
      <TicketSummary
        tickets={selectedType ? [selectedType] : []}
        quantities={selectedType ? { [selectedType.id]: quantity } : {}}
        perTicket={false}
      />
    );

  return (
    <dialog
      ref={dialog}
      onKeyDown={(event) => {
        if (event.key !== 'Tab') return;
        const controls = Array.from(
          event.currentTarget.querySelectorAll<HTMLElement>(
            'button:enabled,a[href],input:enabled,select:enabled,[tabindex="0"]',
          ),
        ).filter((el) => el.getClientRects().length);
        const first = controls[0],
          last = controls.at(-1);
        if (!first || !last) {
          event.preventDefault();
          return;
        }
        if (
          event.shiftKey &&
          (document.activeElement === first ||
            !controls.includes(document.activeElement as HTMLElement))
        ) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first.focus();
        }
      }}
      aria-label="Choix des billets"
      className="booking looga-event-theme text-white"
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) close();
      }}
    >
      <div className="flex h-full min-h-0 flex-col">
        <div className="flex shrink-0 items-center justify-between border-b border-[#3F2C4C] px-5 py-4 sm:px-6">
          <div>
            <h2 tabIndex={-1} className="font-heading text-xl font-extrabold">
              Obtenir des billets
            </h2>
            <p className="mt-1 text-xs text-[#BDAFC8]">
              Billets {!selectedType || isFree ? null : '→ Paiement'}{' '}
              <span className="mx-1 text-[#FF5C1A]">→</span> Confirmation
            </p>
          </div>
          <button
            type="button"
            onClick={close}
            disabled={isPending}
            className="rounded-full p-2 text-[#D0C4D8] hover:bg-[#30203D] disabled:opacity-50"
            aria-label="Fermer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto px-5 py-5 sm:px-6">
          {step === 'redirecting' ? (
            <div className="flex flex-col items-center py-14 text-center">
              <Loader2 className="mb-5 h-12 w-12 animate-spin text-[#FF5C1A]" />
              <h3 className="text-lg font-bold">
                {isFree ? 'Création du billet…' : 'Préparation du paiement…'}
              </h3>
              <p className="mt-2 text-sm text-[#BDAFC8]">
                {isFree
                  ? 'Ton billet est en cours de génération.'
                  : 'Tu vas être redirigé vers le paiement proposé par notre prestataire.'}
              </p>
            </div>
          ) : (
            <div className="space-y-5">
              {step === 'payment' && (
                <button
                  type="button"
                  disabled={isPending}
                  onClick={() => setStep('select')}
                  className="flex items-center gap-2 text-sm text-[#FF5C1A]"
                >
                  <ChevronLeft className="h-4 w-4" />
                  Modifier mes billets
                </button>
              )}
              <div className="flex items-center gap-3 rounded-2xl border border-[#483451] bg-[#24152F] p-3">
                {event.image && (
                  <img
                    src={event.image}
                    alt=""
                    className="h-14 w-14 shrink-0 rounded-xl object-cover"
                  />
                )}
                <div className="min-w-0">
                  <p className="truncate font-bold">{event.name}</p>
                  <p className="mt-1 truncate text-xs text-[#BDAFC8]">
                    {event.location}
                  </p>
                </div>
              </div>
              {step === 'select' ? (
                <>
                  <div>
                    <h3 className="mb-3 font-heading text-base font-bold">
                      Choisis tes billets
                    </h3>
                    <div className="space-y-3">
                      {event.ticketTypes
                        .filter((t) => Number.isFinite(t.price))
                        .map((type) => (
                          <TicketCard
                            key={type.id}
                            ticket={type}
                            quantity={selectedTypeId === type.id ? quantity : 0}
                            disabled={isPending}
                            onQuantity={(n) => setActiveQuantity(type, n)}
                          />
                        ))}
                    </div>
                    {availableTypes.length > 1 && (
                      <p className="mt-3 text-xs leading-relaxed text-[#BAABCA]">
                        Une seule catégorie par réservation.
                      </p>
                    )}
                    {isFree && (
                      <p className="sm:hidden">Gratuit · Aucun frais</p>
                    )}
                  </div>
                  {availableTypes.length === 0 && (
                    <p className="rounded-xl bg-[#2F2038] p-4 text-sm">
                      Tous les billets sont épuisés.
                    </p>
                  )}
                  {selectedType && (
                    <div className="hidden rounded-2xl border border-[#493752] bg-[#251731] p-4 sm:block">
                      <h3 className="mb-3 font-bold">Récapitulatif</h3>
                      {recap}
                    </div>
                  )}
                </>
              ) : (
                <>
                  <div className="rounded-2xl border border-[#493752] bg-[#251731] p-4">
                    <h3 className="mb-3 font-heading font-bold">
                      Récapitulatif de ta réservation
                    </h3>
                    {recap}
                  </div>
                  <div className="rounded-2xl border border-[#493752] bg-[#251731] p-4">
                    <h3 className="mb-2 font-heading font-bold">Paiement</h3>
                    <div className="flex items-center justify-between gap-3 rounded-xl border border-[#FF5C1A] bg-[#35213D] p-3">
                      <div>
                        <p className="font-semibold">
                          Paiements en ligne actuellement indisponibles
                        </p>
                        <p className="mt-1 text-xs text-[#BDAFC8]">
                          Consulte l’assistance pour toute question.
                        </p>
                      </div>
                      <Check className="h-5 w-5 shrink-0 text-[#FF5C1A]" />
                    </div>
                  </div>
                  <p className="text-xs leading-relaxed text-[#BDAFC8]">
                    Le récapitulatif inclut les frais de service.
                  </p>
                </>
              )}
              {!isAuthenticated && (
                <p className="rounded-xl border border-[#FF5C1A]/40 bg-[#FF5C1A]/10 p-3 text-sm text-[#FFB08E]">
                  Tu dois être connecté pour finaliser la réservation.
                </p>
              )}
              {error && (
                <p
                  role="alert"
                  className="rounded-xl border border-red-400/30 bg-red-950/30 p-3 text-sm text-red-200"
                >
                  {getErrorMessage(error)}
                </p>
              )}
            </div>
          )}
        </div>
        {notice && (
          <p role="alert" className="p-3 text-sm">
            {notice}
          </p>
        )}
        {step !== 'redirecting' && (
          <div className="shrink-0 border-t border-[#493752] bg-[#1D1128] px-5 pb-[max(16px,env(safe-area-inset-bottom))] pt-3 sm:px-6">
            {step === 'select' && selectedType && (
              <button
                type="button"
                onClick={() => setExpanded(!expanded)}
                className="mb-3 flex w-full items-center justify-between text-left text-sm"
                aria-expanded={expanded}
              >
                <span className="font-medium">
                  {quantity} billet{quantity > 1 ? 's' : ''} ·{' '}
                  <span className="text-[#FF5C1A] font-bold">
                    {formatPrice(grandTotal)}
                  </span>
                </span>
                <span className="flex items-center gap-1 text-[#BDAFC8]">
                  Détails{' '}
                  <ChevronDown
                    className={`h-4 w-4 transition-transform ${expanded ? 'rotate-180' : ''}`}
                  />
                </span>
              </button>
            )}
            {step === 'select' && expanded && selectedType && (
              <div className="mb-3 rounded-xl bg-[#2C1B37] p-3">{recap}</div>
            )}
            <button
              type="button"
              onClick={() => void proceed()}
              disabled={!selectedType || quantity < 1 || isPending}
              className="book-action flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#FF5C1A] px-4 py-3 font-bold text-white hover:bg-[#F15313] disabled:cursor-not-allowed disabled:opacity-45"
            >
              {checking ? (
                'Vérification…'
              ) : !isAuthenticated ? (
                'Se connecter pour continuer'
              ) : step === 'payment' ? (
                <>
                  {' '}
                  <LockKeyhole className="h-4 w-4" /> Payer{' '}
                  {formatPrice(grandTotal)}
                </>
              ) : isFree ? (
                'Obtenir le billet gratuit'
              ) : (
                'Réserver'
              )}
              {step === 'select' && <ChevronRight className="h-4 w-4" />}
            </button>
          </div>
        )}
      </div>
    </dialog>
  );
}
