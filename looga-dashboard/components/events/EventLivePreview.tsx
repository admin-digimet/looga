'use client'

import * as React from 'react'
import { useRef, useState } from 'react'
import { createEventCard, createEventDetail, createEventAbout, createEventSchedule, createEventArtists, createEventProgram, createEventGallery, createEventTickets, createEventCheckout, galleryPhotos, type TicketPresentation, type GalleryPhoto, visibleProgram, type ProgramActivity, orderedArtists, type ArtistProfile, hasEventAbout, type ScheduleData, type EventAboutData, type EventDetailData } from '@looga/event-ui'
const { CheckoutPreview } = createEventCheckout(React)
const { TicketList, TicketBasketPreview } = createEventTickets(React)
const { EventGallery, EventLightbox } = createEventGallery(React)
const { EventProgram } = createEventProgram(React)
const { EventArtists } = createEventArtists(React)
const { EventAbout } = createEventAbout(React)
const { EventSchedule, EventLocation } = createEventSchedule(React)
const { EventCardView } = createEventCard(React)
const { EventDetailHeader, EventBookingPanel, EventDetailView } = createEventDetail(React)
import type { CreateTicketTypePayload } from '@/types'

type Mode = 'card' | 'mobile' | 'desktop'
export type LivePreviewProps = {
  title: string; category: string; image: string; photos?: GalleryPhoto[]; date: string; time: string;
  location: string; description?: string; about?: EventAboutData; schedule?: ScheduleData; artists?: ArtistProfile[]; activities?: ProgramActivity[]; tickets: CreateTicketTypePayload[]
}
const modes: { id: Mode; label: string }[] = [{id:'card',label:'Carte'},{id:'mobile',label:'Mobile'},{id:'desktop',label:'Desktop'}]
const money = (value: number) => new Intl.NumberFormat('fr-FR').format(value) + ' FCFA'

function PreviewContent({ data, mode, expanded = false }: { data: LivePreviewProps; mode: Mode; expanded?: boolean }) {
  const [basket,setBasket]=useState<string|null>(null)
  const [activePhoto,setActivePhoto]=useState<string|null>(null)
  const { title, category, image, date, time, location, description, tickets } = data
  const available = tickets.filter(t => t.name.trim() && Number.isSafeInteger(t.price) && t.price >= 0 && Number.isSafeInteger(t.stock_total) && t.stock_total > 0)
  const previewTickets:TicketPresentation[]=available.map((t,i)=>({id:'ticket-'+i,name:t.name,price:t.price,stock:t.stock_total,stockTotal:t.stock_total,description:t.description,advantages:t.advantages}))
  const artists=orderedArtists(data.artists||[])
  const headliner=artists.find(a=>a.headliner)
  const detail:EventDetailData={title,category,image,date,time,place:location,tickets:available.map(t=>({price:t.price,stock:t.stock_total})),pricePublished:available.length>0,headliner:headliner?{name:headliner.name,image:headliner.image}:undefined}
  if(mode==='card') return <div className="mx-auto max-w-[380px]"><EventCardView preview data={detail}/></div>
  const about={...data.about,description}
  const activities=visibleProgram(data.activities||[])
  const gallery=galleryPhotos(image,data.photos||[])
  const sections=[...(hasEventAbout(about)?[{id:'a-propos',label:'À propos'}]:[]),...(date?[{id:'dates',label:'Dates'}]:[]),...(artists.length?[{id:'artistes',label:'Artistes'}]:[]),...(activities.length?[{id:'programme',label:'Programme'}]:[]),...(gallery.some(p=>p.src!==image)?[{id:'galerie',label:'Galerie'}]:[]),...(location?[{id:'lieu',label:'Lieu'}]:[]),...(available.length?[{id:'billetterie',label:'Billets'}]:[])]
  return <div className={expanded&&mode==='desktop'?'w-[1440px]':'mx-auto max-w-[390px]'}>
    <EventDetailView preview header={<EventDetailHeader data={detail} preview onExpand={image?()=>setActivePhoto('hero'):undefined}/>} overlayOpen={activePhoto!==null||basket!==null} sections={sections}
      desktopBooking={<EventBookingPanel data={detail} preview/>} mobileBooking={<EventBookingPanel data={detail} preview mobile/>}
      content={<div className="space-y-4">
        <EventAbout data={about}/>
        <EventSchedule title={title} date={date} time={time} place={location} extras={data.schedule} preview/>
        <EventArtists artists={artists}/>
        <EventProgram activities={activities} artists={artists} recurring={data.schedule?.kind==='recurring'}/>
        <EventGallery photos={gallery} main={image} onOpen={setActivePhoto}/>
        <EventLightbox photos={gallery} active={activePhoto} onChange={setActivePhoto} title={title}/>
        <EventLocation title={title} date={date} time={time} place={location} extras={data.schedule} preview/>
        <TicketList tickets={previewTickets} onChoose={setBasket}/>
        <TicketBasketPreview tickets={previewTickets} initialId={basket} onClose={()=>setBasket(null)} renderCheckout={(q,back)=><CheckoutPreview tickets={previewTickets} quantities={q} title={title} onBack={back}/>}/>
      </div>}/>
    </div>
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
    <p className="my-2 text-xs text-[#D6D3D1]">Aperçu de la Webapp · achat désactivé</p>
    <PreviewContent data={data} mode={mode==='desktop'?'mobile':mode} />
    <button type="button" className="btn btn-outline !text-white !border-white/30 w-full mt-3" onClick={()=>openPreview()}>Agrandir l’aperçu</button>
    <dialog ref={dialog} aria-label="Prévisualisation de l’événement" className="studio-live-dialog fixed inset-0 m-auto w-[min(96vw,1200px)] max-w-none max-h-[94dvh] overflow-auto rounded-xl bg-[#202020] text-white p-4 backdrop:bg-black/75">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-4"><h2 className="text-lg font-bold">Live Studio</h2>{controls(true)}<button type="button" className="btn btn-outline !text-white !border-white/30" onClick={()=>dialog.current?.close()}>Fermer ×</button></div>
      <p className="mb-3 text-xs text-[#D6D3D1]">Aperçu indicatif · aucune transaction possible</p>
      <div className={mode==='desktop'?'overflow-x-auto':''}><div className={mode==='desktop'?'min-w-[1440px]':''}><PreviewContent data={data} mode={mode} expanded /></div></div>
    </dialog>
  </>
}
