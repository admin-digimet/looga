'use client'

import '../../../packages/event-ui/styles/index.css'
import './event-live-preview.css'
import {createPortal} from 'react-dom'

import * as React from 'react'
import { useRef, useState, useEffect } from 'react'
import { createEventCard, createEventDetail, createEventAbout, createEventSchedule, createEventArtists, createEventProgram, createEventGallery, createEventTickets, createEventCheckout, galleryPhotos, canChooseTicket, type TicketPresentation, type GalleryPhoto, visibleProgram, type ProgramActivity, orderedArtists, type ArtistProfile, hasEventAbout, type ScheduleData, type EventAboutData, type EventDetailData } from '@looga/event-ui'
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

type Mode = 'card' | 'mobile' | 'tablet' | 'desktop'
export type LivePreviewProps = {
  title: string; category: string; organizerName?:string; image: string; photos?: GalleryPhoto[]; date: string; time: string; startAt?: string|null; endAt?: string|null; timezone?: string|null;
  location: string; description?: string; about?: EventAboutData; schedule?: ScheduleData; artists?: ArtistProfile[]; activities?: ProgramActivity[]; tickets: CreateTicketTypePayload[]
}
const modes: { id: Mode; label: string; width:number }[] = [{id:'card',label:'Carte',width:360},{id:'mobile',label:'Mobile',width:390},{id:'tablet',label:'Tablette',width:820},{id:'desktop',label:'Desktop',width:1440}]
const money = (value: number) => new Intl.NumberFormat('fr-FR').format(value) + ' FCFA'

function PreviewContent({ data, mode }: { data: LivePreviewProps; mode: Mode }) {
  const [artistOverlay,setArtistOverlay]=useState(false)
  const [programOverlay,setProgramOverlay]=useState(false)
  const [now,setNow]=useState<number|null>(null)
  useEffect(()=>{setNow(Date.now());const timer=window.setInterval(()=>setNow(Date.now()),60000);return()=>window.clearInterval(timer)},[])
  const [basket,setBasket]=useState<string|null>(null)
  const [activePhoto,setActivePhoto]=useState<string|null>(null)
  const { title, category, image, date, time, location, description, tickets } = data
  const available = tickets.filter(t => t.name.trim() && Number.isSafeInteger(t.price) && t.price >= 0 && Number.isSafeInteger(t.stock_total) && t.stock_total > 0)
  const previewTickets:TicketPresentation[]=available.map((t,i)=>({id:'ticket-'+i,name:t.name,price:t.price,stock:t.stock_total,stockTotal:t.stock_total,description:t.description,advantages:t.advantages,
    style:t.config?.style,benefits:t.config?.benefits,saleStart:t.config?.saleStart??undefined,saleEnd:t.config?.saleEnd??undefined,
    accessDays:t.config?.days,accessMode:t.config?.entry==='multiple'?'multi':'single',conditions:t.config?.conditions,
    accessType:t.config?.access,timezone:data.timezone??undefined,state:t.config?.suspended||(t.config&&(t.config.access!=='classic'||t.config.entry!=='single'))?'suspended':undefined}))
  const bookable=previewTickets.filter(t=>canChooseTicket(t))
  const artists=orderedArtists(data.artists||[])
  const headliner=artists.find(a=>a.headliner)
  const detail:EventDetailData={title,category,image,date,time,startAt:data.startAt,endAt:data.endAt,timezone:data.timezone,place:location,organizer:data.organizerName,tickets:bookable.map(t=>({price:t.price,stock:t.stock})),pricePublished:bookable.length>0,headliner:headliner?{name:headliner.name,image:headliner.image}:undefined}
  if(mode==='card') return <div className="mx-auto max-w-[380px]"><EventCardView preview data={detail}/></div>
  const about={...data.about,description}
  const activities=visibleProgram(data.activities||[])
  const gallery=galleryPhotos(image,data.photos||[])
  const sections=[...(hasEventAbout(about)?[{id:'a-propos',label:'À propos'}]:[]),...(date?[{id:'dates',label:'Dates'}]:[]),...(artists.length?[{id:'artistes',label:'Artistes'}]:[]),...(activities.length?[{id:'programme',label:'Programme'}]:[]),...(gallery.some(p=>p.src!==image)?[{id:'galerie',label:'Galerie'}]:[]),...(location?[{id:'lieu',label:'Lieu'}]:[]),...(available.length?[{id:'billetterie',label:'Billets'}]:[])]
  const book=()=>{if(bookable.length)setBasket(bookable[0].id)}
  return <div className="min-w-0">
    <EventDetailView preview header={<EventDetailHeader data={detail} preview now={now} onExpand={image?()=>setActivePhoto('hero'):undefined}/>} overlayOpen={activePhoto!==null||basket!==null||artistOverlay||programOverlay} sections={sections}
      desktopBooking={<EventBookingPanel data={detail} preview onBook={book}/>} mobileBooking={<EventBookingPanel data={detail} preview mobile onBook={book}/>}
      content={<div className="space-y-4">
        <EventAbout data={about}/>
        <EventSchedule title={title} date={date} time={time} startAt={data.startAt} endAt={data.endAt} timezone={data.timezone} place={location} extras={data.schedule} preview/>
        <EventArtists artists={artists} onOverlayChange={setArtistOverlay}/>
        <EventProgram activities={activities} artists={artists} recurring={data.schedule?.kind==='recurring'} onOverlayChange={setProgramOverlay}/>
        <EventGallery photos={gallery} main={image} onOpen={setActivePhoto}/>
        <EventLightbox photos={gallery} active={activePhoto} onChange={setActivePhoto} title={title}/>
        <EventLocation title={title} date={date} time={time} place={location} extras={data.schedule} preview/>
        <TicketList tickets={previewTickets} onChoose={setBasket}/>
        <TicketBasketPreview tickets={previewTickets} initialId={basket} onClose={()=>setBasket(null)} renderCheckout={(q,back)=><CheckoutPreview tickets={previewTickets} quantities={q} title={title} onBack={back}/>}/>
      </div>}/>
    </div>
}

export default function EventLivePreview(data: LivePreviewProps) {
 const [mode,setMode]=useState<Mode>('card')
 const [expanded,setExpanded]=useState(false)
 const [mounted,setMounted]=useState(false)
 useEffect(()=>{setMounted(true)},[])
 const dialog=useRef<HTMLDialogElement>(null)
 const trigger=useRef<HTMLElement|null>(null)
 const current=modes.find(m=>m.id===mode)!
 function openPreview(next:Mode=mode){trigger.current=document.activeElement as HTMLElement;setMode(next);setExpanded(true)}
 useEffect(()=>{if(expanded&&dialog.current&&!dialog.current.open)dialog.current.showModal()},[expanded,mounted])
 function closePreview(){setExpanded(false);trigger.current?.focus({preventScroll:true})}
 function choose(next:Mode){if(!expanded&&(next==='desktop'||next==='tablet'))openPreview(next);else setMode(next)}
 function controls(){return <div className="studio-device-controls" role="group" aria-label="Format de prévisualisation">{modes.map(m=><button key={m.id} type="button" aria-pressed={mode===m.id} className={'btn btn-sm '+(mode===m.id?'btn-primary':'btn-outline !text-white !border-white/30')} onClick={()=>choose(m.id)}>{m.label}</button>)}</div>}
 function frame(){return <div className="studio-device-scroll" tabIndex={0} aria-label={'Aperçu '+current.label+' '+current.width+' pixels'}><div className="studio-device-frame" style={{width:current.width}}><PreviewContent data={data} mode={mode}/></div></div>}
 return <>
 <button id="studio-mobile-preview-trigger" type="button" hidden onClick={()=>openPreview('mobile')}>Ouvrir la fiche mobile</button>
 {!expanded&&controls()}
 <p className="my-2 text-xs text-[#D6D3D1]">Aperçu local en direct · aucune transaction possible</p>
 {!expanded&&frame()}
 {!expanded&&<p className="my-2 text-xs text-[#D6D3D1]">{current.label} · {current.width} px · Fais défiler horizontalement si nécessaire.</p>}
 <button type="button" className="btn btn-outline !text-white !border-white/30 w-full mt-3" onClick={()=>openPreview()}>Agrandir l’aperçu</button>
 {mounted&&createPortal(<dialog ref={dialog} onClose={closePreview} aria-label="Prévisualisation de l’événement" className="studio-live-dialog studio-device-dialog">
 {expanded&&<><div className="studio-device-toolbar"><h2 className="text-lg font-bold">Live Studio</h2>{controls()}<button type="button" className="btn btn-outline !text-white !border-white/30" onClick={()=>dialog.current?.close()}>Fermer ×</button><p className="text-xs text-[#D6D3D1] w-full">{current.label} · {current.width} px · aperçu local, sans achat réel.</p></div>{frame()}</>}
 </dialog>,document.body)}
 </>
}
