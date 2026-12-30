'use client';
import { PublicHeader } from '@/components/PublicHeader';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Heart, Loader2, UserRound, ArrowRight, MapPin } from 'lucide-react';
import { ProfileMenu } from '@/components/ProfileMenu';
import { useAuthStore } from '@/lib/store/authStore';
import { EventCard } from '@/components/EventCard';
import { getEventById } from '@/lib/api/events';
import { useSavedStore } from '@/lib/store/savedStore';
import type { Event } from '@/types';
import {favoriteHistory,type FavoritePeriod} from '../../../packages/event-ui/favorite-history';

export default function FavoritesPage() {
  const saved = useSavedStore((state) => state.saved);
  const { isAuthenticated, isLoading: authLoading } = useAuthStore();
  const hydrated = useSavedStore(s => s.ready);
  const syncStatus = useSavedStore(s => s.status);
  const recoveryCount = useSavedStore(s => s.recoveryCount);
  const pending = useSavedStore(s => s.pending);
  const scopeKey = useSavedStore(s => s.scopeKey);
  const [record, setRecord] = useState<{key:string|null;events:Event[]}>({key:null,events:[]});
  const [period,setPeriod]=useState<FavoritePeriod>('active');
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [retry, setRetry] = useState(0);


  useEffect(() => {
    if (!hydrated) return;
    if (saved.length === 0) {
      setRecord({key:scopeKey,events:[]});
      setFailed(false);
      setLoading(false);
      return;
    }
    let active = true;
    setLoading(true);
    setFailed(false);
    Promise.allSettled(saved.map((id) => getEventById(id))).then((results) => {
      if (!active) return;
      setRecord({key:scopeKey,events:results.flatMap((result) => result.status === 'fulfilled' ? [result.value] : [])});
      setFailed(results.some((result) => result.status === 'rejected'));
      setLoading(false);
    });
    return () => { active = false; };
  }, [hydrated, saved, retry, scopeKey]);

  const rows=favoriteHistory(saved,record.key===scopeKey?record.events:[],new Date().toISOString());
  const visibleRows=rows.filter(row=>row.period===period);

  return (
    <div className="fusion-page fusion-account bg-[var(--ux-paper)] text-ink flex flex-col">
      <PublicHeader />

      <main className="w-full max-w-7xl mx-auto flex-1 px-5 sm:px-8 py-12 sm:py-16">
        <div className="mb-10">
          <div className="flex items-center gap-3 mb-3">
            <Heart className="w-8 h-8 text-[var(--ux-brand)]" aria-hidden="true" />
            <h1 className="font-heading font-extrabold text-3xl sm:text-4xl tracking-tight">Mes <span className="text-[var(--ux-brand)]">favoris</span></h1>
          </div>
          <p className="text-ink-muted">Retrouve les événements que tu as enregistrés.</p>
        </div>

        {hydrated && recoveryCount > 0 && <section className="mb-6 rounded-xl border border-[var(--ux-line)] bg-white p-4 space-y-3"><h2 className="font-bold">Retrouve tes favoris</h2><p>{recoveryCount} événement(s) enregistré(s) sur cet appareil peuvent être récupérés dans ton espace actuel.</p><div className="flex flex-wrap gap-3"><button type="button" className="rounded-xl fusion-action px-4 py-2 font-bold text-ink" onClick={()=>useSavedStore.getState().recoverLocal()}>Récupérer mes favoris</button><button type="button" className="underline" onClick={()=>useSavedStore.getState().dismissRecovery()}>Non, merci</button></div></section>}
        {syncStatus === 'error' && <div role="alert" className="mb-4">Synchronisation indisponible. <button type="button" className="underline" onClick={()=>void useSavedStore.getState().sync()}>Réessayer</button></div>}
        {pending > 0 && <p role="status" className="mb-4 text-sm text-ink-muted">{pending} modification(s) en attente de synchronisation.</p>}
        <div className="mb-6 flex flex-wrap gap-2" aria-label="Filtrer les favoris">{([{id:'active',label:'À venir / En cours'},{id:'history',label:'Passés'},{id:'unavailable',label:'Indisponibles'}] as const).map(tab=><button type="button" key={tab.id} aria-pressed={period===tab.id} onClick={()=>setPeriod(tab.id)} className={`rounded-full border px-4 py-2 text-sm ${period===tab.id?'border-[var(--ux-line)] text-[var(--ux-brand)]':'border-[var(--ux-line)]'}`}>{tab.label} ({rows.filter(r=>r.period===tab.id).length})</button>)}</div>
        {(!hydrated || loading) ? (
          <div className="flex items-center gap-3 py-12 text-ink-muted" role="status"><Loader2 className="w-5 h-5 animate-spin" /> Chargement des favoris…</div>
        ) : (
          <>
            {failed && (
              <div role="alert" className="mb-6 rounded-xl border border-[var(--ux-line)] bg-white p-4">
                <p>Certains favoris n'ont pas pu être chargés. Ils restent enregistrés.</p>
                <button type="button" onClick={() => setRetry((value) => value + 1)} className="mt-2 text-[var(--ux-brand)] font-semibold underline">Réessayer</button>
              </div>
            )}
            {visibleRows.length > 0 ? (
              <div className="looga-card-grid">
                {visibleRows.map(row=>row.event&&row.period==='active'?<EventCard key={row.id} event={row.event}/>:<article key={row.id} className="rounded-xl border border-[var(--ux-line)] bg-white p-4"><h3 className="font-bold">{row.event?.name??'Événement indisponible'}</h3><p className="text-sm text-ink-muted">{row.event?row.event.status==='cancelled'?'Annulé':'Terminé':'Informations actuellement inaccessibles.'}</p><button type="button" className="mt-3 text-[var(--ux-brand)] underline" onClick={()=>{if(useSavedStore.getState().saved.includes(row.id))useSavedStore.getState().toggle(row.id)}}>Retirer des favoris</button></article>)}
              </div>
            ) : !failed ? (
              <div className="rounded-2xl border border-[var(--ux-line)] bg-white py-16 px-5 text-center">
                <Heart className="w-11 h-11 mx-auto mb-4 text-[var(--ux-brand)]" aria-hidden="true" />
                <h2 className="font-heading text-xl font-bold mb-2">Aucun favori dans cette rubrique</h2>
                <p className="text-ink-muted mb-6">Enregistre les événements qui te plaisent en cliquant sur le cœur.</p>
                <Link href="/search" className="inline-flex rounded-xl fusion-action px-6 py-3 font-bold text-ink">Explorer les événements</Link>
              </div>
            ) : null}
          </>
        )}
      </main>
    </div>
  );
}
