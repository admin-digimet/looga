'use client'

import { useRef, useState } from 'react'
import type { CreateTicketTypePayload } from '@/types'

type Mode = 'card' | 'mobile' | 'desktop'
export type LivePreviewProps = {
  title: string; category: string; image: string; date: string; time: string;
  location: string; description?: string; tickets: CreateTicketTypePayload[]
}
const modes: { id: Mode; label: string }[] = [{id:'card',label:'Carte'},{id:'mobile',label:'Mobile'},{id:'desktop',label:'Desktop'}]
const money = (value: number) => new Intl.NumberFormat('fr-FR').format(value) + ' FCFA'

function PreviewContent({ data, mode, expanded = false }: { data: LivePreviewProps; mode: Mode; expanded?: boolean }) {
  const { title, category, image, date, time, location, description, tickets } = data
  const parsed = /^\d{4}-\d{2}-\d{2}$/.test(date) ? new Date(date+'T12:00:00Z') : null
  const validDate = parsed !== null && Number.isFinite(parsed.getTime())
  const dateText = validDate && parsed ? new Intl.DateTimeFormat('fr-FR',{dateStyle:'long',timeZone:'UTC'}).format(parsed) : 'Date à renseigner'
  const dateBadge = validDate && parsed ? {day: new Intl.DateTimeFormat('fr-FR',{day:'2-digit',timeZone:'UTC'}).format(parsed),month: new Intl.DateTimeFormat('fr-FR',{month:'short',timeZone:'UTC'}).format(parsed).replace('.','').toUpperCase()} : null
  const dateLine = dateText + (time ? ' · '+time.slice(0,5).replace(':','h') : '')
  const available = tickets.filter(t => t.name.trim() && Number.isSafeInteger(t.price) && t.price >= 0 && Number.isSafeInteger(t.stock_total) && t.stock_total > 0)
  const price = available.length ? Math.min(...available.map(t=>t.price)) : null
  const priceLabel = price === null ? 'Tarif à renseigner' : price === 0 ? 'Gratuit' : 'Dès '+money(price)
  const eventTitle = title.trim() || 'Nouvel événement'
  const cover = (aspect: string) => <div className={'relative overflow-hidden rounded-xl bg-[#352140] '+aspect}>
    {image ? <img src={image} alt="Visuel de l’événement" className="absolute inset-0 h-full w-full object-cover" /> : <div className="absolute inset-0 grid place-items-center text-sm text-[#c6bcd0]">Image à ajouter</div>}
    {mode==='card' && dateBadge && <div className="absolute left-2 top-2 rounded-lg bg-white px-2 py-1 text-center"><p className="text-lg font-bold text-[#24122f] leading-tight">{dateBadge.day}</p><p className="text-[10px] font-bold text-[#B93808]">{dateBadge.month}</p></div>}
  </div>
  const booking = <div className="rounded-xl border border-white/10 bg-[#24152f] p-4 space-y-3">
    <h4 className="text-base font-bold">Billetterie</h4>
    <p className="text-lg font-bold text-[#FF9A70]">{priceLabel}</p>
    {available.map((t,i)=><div key={i} className="border-t border-white/10 pt-2 text-sm"><div className="flex justify-between gap-2"><span className="break-words min-w-0">{t.name}</span><strong className="shrink-0">{t.price===0?'Gratuit':money(t.price)}</strong></div>{t.description && <p className="text-xs text-[#c6bcd0] whitespace-pre-wrap">{t.description}</p>}{t.advantages && <p className="text-xs text-[#c6bcd0] whitespace-pre-wrap">{t.advantages}</p>}</div>)}
    <div className="rounded-lg bg-[#FF5C1A] text-[#191919] p-3 text-center font-semibold opacity-75" aria-disabled="true">Obtenir des billets · aperçu</div>
  </div>
  if (mode==='card') return <article className="mx-auto max-w-[380px] rounded-xl bg-[#130d1c] text-white p-3 overflow-hidden break-words">
    {cover('aspect-[16/10]')}
    <p className="mt-3 text-xs font-bold uppercase text-[#FF9A70]">{category}</p>
    <h3 className="my-1 text-lg font-bold line-clamp-2">{eventTitle}</h3>
    <p className="text-sm text-[#FF9A70]">{dateLine}</p>
    <p className="text-sm text-[#c6bcd0] line-clamp-1">{location || 'Lieu à renseigner'}</p>
    <p className="mt-2 text-sm font-semibold">{priceLabel}</p>
  </article>
  return <article className={'mx-auto rounded-xl bg-[#130d1c] text-white p-3 sm:p-4 break-words '+(mode==='mobile'?'max-w-[390px]':'max-w-[1100px]')}>
    <p className="mb-3 text-sm font-bold tracking-widest text-[#FF9A70]">LOOGA</p>
    {cover(mode==='mobile'?'aspect-[4/3]':'aspect-[21/9]')}
    <div className="mt-3"><p className="text-xs font-bold uppercase text-[#FF9A70]">{category}</p><h3 className="text-xl font-bold my-2">{eventTitle}</h3><p className="text-sm text-[#FF9A70]">{dateLine}</p><p className="text-sm text-[#c6bcd0]">{location || 'Lieu à renseigner'}</p></div>
    <div className={'mt-4 grid gap-4 '+(mode==='desktop'&&expanded?'grid-cols-[minmax(0,2fr)_minmax(0,1fr)]':'grid-cols-1')}>
      <div className="min-w-0 space-y-2"><h4 className="text-base font-bold">À propos de l’événement</h4><p className="text-sm whitespace-pre-wrap text-[#c6bcd0]">{description?.trim() || 'Description à renseigner'}</p></div>
      {booking}
    </div>
  </article>
}

export default function EventLivePreview(data: LivePreviewProps) {
  const [mode,setMode] = useState<Mode>('card')
  const dialog = useRef<HTMLDialogElement>(null)
  function openPreview(next: Mode = mode) {
    setMode(next)
    if (dialog.current && !dialog.current.open) dialog.current.showModal()
  }
  function controls(inDialog: boolean) {
    return <div className="flex flex-wrap gap-1" role="group" aria-label="Format de prévisualisation">{modes.map(m=><button key={m.id} type="button" aria-pressed={m.id===mode} className={'btn btn-sm '+(m.id===mode?'btn-primary':'btn-outline !text-white !border-white/30')} onClick={()=>{if(m.id==='desktop'&&!inDialog) openPreview(m.id);else setMode(m.id)}}>{m.label}</button>)}</div>
  }
  return <>
    <button id="studio-mobile-preview-trigger" type="button" hidden onClick={()=>openPreview('mobile')}>Ouvrir la fiche mobile</button>
    {controls(false)}
    <p className="my-2 text-xs text-[#D6D3D1]">Aperçu indicatif de la Webapp · achat désactivé</p>
    <PreviewContent data={data} mode={mode==='desktop'?'mobile':mode} />
    <button type="button" className="btn btn-outline !text-white !border-white/30 w-full mt-3" onClick={()=>openPreview()}>Agrandir l’aperçu</button>
    <dialog ref={dialog} aria-label="Prévisualisation de l’événement" className="studio-live-dialog fixed inset-0 m-auto w-[min(96vw,1200px)] max-w-none max-h-[94dvh] overflow-auto rounded-xl bg-[#202020] text-white p-4 backdrop:bg-black/75">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-4"><h2 className="text-lg font-bold">Live Studio</h2>{controls(true)}<button type="button" className="btn btn-outline !text-white !border-white/30" onClick={()=>dialog.current?.close()}>Fermer ×</button></div>
      <p className="mb-3 text-xs text-[#D6D3D1]">Aperçu indicatif · aucune transaction possible</p>
      <div className={mode==='desktop'?'overflow-x-auto':''}><div className={mode==='desktop'?'min-w-[760px]':''}><PreviewContent data={data} mode={mode} expanded /></div></div>
    </dialog>
  </>
}
