'use client';
import { PublicHeader } from '@/components/PublicHeader';
import { PublicFooter } from '@/components/PublicFooter';
import { TicketList } from '@/components/tickets/TicketList';
import { useAuthStore } from '@/lib/store/authStore';

export default function TicketsPage() {
  const authenticated = useAuthStore((s) => s.isAuthenticated && !s.isLoading);
  if (!authenticated) return <TicketList />;
  return (
    <div className="fusion-page fusion-account bg-[var(--ux-paper)] text-ink flex flex-col">
      <PublicHeader />
      <main className="flex-1 max-w-[820px] w-full mx-auto px-4 md:px-8 py-10">
        <h1 className="font-heading text-3xl md:text-4xl font-extrabold text-ink mb-2">
          Mes billets
        </h1>
        <p className="text-sm text-ink-muted mb-8">
          Retrouve tes réservations et présente tes billets à l’entrée.
        </p>

        <TicketList />
      </main>
      <PublicFooter />
    </div>
  );
}
