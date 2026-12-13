import { categoryLabel } from "./category-catalog";
import type * as React from "@looga/react-types";
import { cardDate, getEventCardState, type EventCardData } from "./event-card";
type Runtime = Pick<typeof React,"createElement"|"useState"|"useEffect"|"useRef">;
export type EventDetailData = EventCardData & { organizerLogo?: string; organizerDescription?: string; organizerWebsite?: string; tagline?: string };
export type DetailSection = { id:string; label:string };
type HeaderProps = { data:EventDetailData; preview?:boolean; saved?:boolean; onBack?:()=>void; onSave?:()=>void; onShare?:()=>void; onExpand?:()=>void; now?:number|null; shareMessage?:string|null };
type BookingProps = { data:EventDetailData; preview?:boolean; onBook?:()=>void; mobile?:boolean };
export function detailCountdown(data:EventDetailData, now:number|null|undefined) {
  if (now == null || ["cancelled","postponed","past"].includes(data.status || "") || !data.date || !data.time) return null;
  const date=data.date.slice(0,10), time=data.time.match(/^(\d{1,2}):(\d{2})/);
  if(!/^\d{4}-\d{2}-\d{2}$/.test(date)||!time||+time[1]>23||+time[2]>59) return null;
  const target=Date.parse(date+"T"+time[1].padStart(2,"0")+":"+time[2]+":00Z");
  const delta=target-now;
  if (!Number.isFinite(delta)||delta<=0||delta>7*86400000) return null;
  if(new Date(now).toISOString().slice(0,10)===date) return "C’est aujourd’hui !";
  return delta<2*86400000 ? "Plus que "+Math.ceil(delta/3600000)+" h" : "Plus que "+Math.ceil(delta/86400000)+" jours";
}
const paths:Record<string,string>={back:"M15 18l-6-6 6-6",heart:"M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1.1-1.1a5.5 5.5 0 0 0-7.8 7.8L12 21l8.8-8.6a5.5 5.5 0 0 0 0-7.8Z",share:"M12 16V3m-5 5 5-5 5 5M5 13v7h14v-7",expand:"M8 3H3v5m13-5h5v5M3 16v5h5m13-5v5h-5",calendar:"M3 6h18v15H3zM7 3v6m10-6v6M3 11h18",pin:"M20 10c0 6-8 11-8 11S4 16 4 10a8 8 0 0 1 16 0ZM12 7a3 3 0 1 0 0 6 3 3 0 0 0 0-6Z"};
export function createEventDetail(runtime:Runtime) {
  const h=runtime.createElement;
  const icon=(name:string,filled=false)=>h("svg",{width:22,height:22,viewBox:"0 0 24 24",fill:filled?"currentColor":"none",stroke:"currentColor",strokeWidth:1.8,strokeLinecap:"round",strokeLinejoin:"round","aria-hidden":true},h("path",{d:paths[name]}));
  function EventDetailHeader({data,preview,saved,onBack,onSave,onShare,onExpand,now,shareMessage}:HeaderProps) {
    const [failed,setFailed]=runtime.useState<string|null>(null);
    const [logoFailed,setLogoFailed]=runtime.useState<string|null>(null);
    const state=getEventCardState(data);
    const date=cardDate(data);
    const countdown=detailCountdown(data,now);
    const title=data.title.trim()||(preview?"Nouvel événement":"Événement");
    const organizer=data.organizer?.trim();
    const place=[data.place?.trim(),data.city?.trim()].filter((v,i,a)=>v&&a.indexOf(v)===i).join(" · ");
    const hasImage=!!data.image&&failed!==data.image;
    const status=state.cancelled?"Événement annulé":state.postponed?"Événement reporté":state.ended?"Événement terminé":state.soldOut?"Événement complet":"";
    const action=(name:string,label:string,callback?:()=>void,pressed?:boolean)=>h("button",{type:"button",className:"looga-detail-icon-button","aria-label":label,"aria-pressed":pressed,disabled:!!preview||!callback,onClick:callback},icon(name,pressed));
    return h("header",{className:"looga-detail-header"},
      h("div",{className:"looga-detail-actions"},
        h("button",{type:"button",className:"looga-detail-back",disabled:!!preview||!onBack,onClick:onBack},icon("back"),"Retour"),
        h("div",{className:"looga-detail-actions-right"},action("heart",saved?"Retirer des favoris":"Ajouter aux favoris",onSave,!!saved),action("share","Partager l’événement",onShare))),
      h("div",{className:"looga-hero-media looga-detail-hero"},
        hasImage?h("img",{src:data.image,alt:title,onError:()=>setFailed(data.image||null)}):h("div",{className:"looga-detail-image-fallback"},preview?"Image à ajouter":"Visuel indisponible"),
        hasImage&&onExpand?h("button",{type:"button",className:"looga-detail-expand looga-detail-icon-button",onClick:onExpand,"aria-label":"Agrandir le visuel"},icon("expand")):null),
      status?h("div",{className:"looga-detail-status","data-tone":state.cancelled?"error":state.postponed?"warning":"info"},h("strong",null,status),state.postponed?h("p",null,date.label||"Nouvelle date à confirmer"):null):null,
      h("div",{className:"looga-detail-heading"},
        data.category&&data.category!=="tout"?h("p",{className:"looga-detail-category"},categoryLabel(data.category)):null,
        h("h1",null,title),data.tagline?h("p",{className:"looga-detail-tagline"},data.tagline):null,
        organizer?h("div",{className:"looga-detail-organizer"},data.organizerLogo&&logoFailed!==data.organizerLogo?h("img",{src:data.organizerLogo,alt:"",onError:()=>setLogoFailed(data.organizerLogo||null)}):h("span",{className:"looga-detail-organizer-avatar","aria-hidden":true},organizer.split(/\s+/).slice(0,2).map(n=>n[0]).join("").toUpperCase()),h("div",{className:"looga-detail-organizer-text"},h("p",null,"Organisé par"),h("strong",null,organizer),data.organizerDescription?h("p",null,data.organizerDescription):null,data.organizerWebsite&&/^https?:\/\//i.test(data.organizerWebsite)?h("a",{href:data.organizerWebsite,target:"_blank",rel:"noopener noreferrer"},"Site web"):null)):null,
        h("div",{className:"looga-detail-meta"},
          date.label?h("a",{href:"#dates",className:"looga-detail-meta-item"},icon("calendar"),h("span",null,h("small",null,"Date et heure"),h("strong",null,date.label))):null,
          place?h("a",{href:"#lieu",className:"looga-detail-meta-item"},icon("pin"),h("span",null,h("small",null,"Lieu"),h("strong",null,place))):null),
        countdown?h("p",{className:"looga-detail-countdown"},countdown):null,
        shareMessage?h("p",{role:"status",className:"looga-detail-tagline"},shareMessage):null));
  }
  function EventSectionNav({sections}: {sections:DetailSection[]}) {
    const [active,setActive]=runtime.useState(sections[0]?.id||"");
    const ref=runtime.useRef<HTMLElement>(null);
    const keys=sections.map(s=>s.id).join("|");
    runtime.useEffect(()=>{
      if(typeof IntersectionObserver==="undefined")return;
      const root=ref.current?.closest(".looga-layout-root");
      if(!root)return;
      const nodes=keys.split("|").filter(Boolean).map(id=>Array.from(root.querySelectorAll<HTMLElement>("[id]")).find(el=>el.id===id)).filter((el):el is HTMLElement=>!!el);
      const observer=new IntersectionObserver(entries=>{
        const visible=entries.filter(e=>e.isIntersecting).sort((a,b)=>a.boundingClientRect.top-b.boundingClientRect.top);
        if(visible[0])setActive(visible[0].target.id);
      },{rootMargin:"-145px 0px -50% 0px"});
      nodes.forEach(el=>observer.observe(el));
      return ()=>observer.disconnect();
    },[keys]);
    if(sections.length<2)return null;
    return h("nav",{ref,className:"looga-section-nav looga-detail-nav","aria-label":"Sections de l’événement"},...sections.map(s=>h("a",{key:s.id,href:"#"+s.id,"aria-current":active===s.id?"location":undefined,onClick:(e:React.MouseEvent<HTMLAnchorElement>)=>{setActive(s.id);const root=ref.current?.closest(".looga-layout-root");const target=Array.from(root?.querySelectorAll<HTMLElement>("[id]")||[]).find(el=>el.id===s.id);if(root?.getAttribute("data-preview")==="true"&&target){e.preventDefault();target.scrollIntoView({block:"start",inline:"nearest"});}}},s.label)));
  }
  function EventBookingPanel({data,preview,onBook,mobile}:BookingProps) {
    const s=getEventCardState(data);
    const unavailable=s.cancelled||s.postponed||s.ended||s.soldOut||!data.tickets.some(t=>t.active!==false&&!t.soldOut&&t.stock>0);
    const price=s.soldOut?"Billets épuisés":s.mixed?"Gratuit et payant":s.price===null?(preview?"Tarif à renseigner":"Tarif à venir"):s.price===0?"Gratuit":new Intl.NumberFormat("fr-FR").format(s.price)+" FCFA";
    const action=s.cancelled?"Annulé":s.postponed?"Reporté":s.ended?"Terminé":s.soldOut?"Épuisé":unavailable?"Indisponible":"Réserver";
    return h(mobile?"div":"aside",{className:mobile?"looga-booking-mobile looga-detail-booking":"looga-booking-desktop looga-detail-booking looga-ui-card"},
      h("div",{className:"looga-detail-booking-price"},!s.mixed&&!s.soldOut&&s.price!==null&&s.price>0?h("small",null,"Dès"):null,h("strong",null,price)),
      !mobile?h("p",{className:"looga-detail-booking-meta"},cardDate(data).label,data.place?" · "+data.place:""):null,
      h("button",{type:"button",className:"looga-ui-button","data-variant":"primary",disabled:unavailable||!onBook,onClick:onBook},preview?action+" · aperçu":action));
  }
  function EventDetailView({header,sections,content,desktopBooking,mobileBooking,preview,overlayOpen}: {header:React.ReactNode;sections:DetailSection[];content:React.ReactNode;desktopBooking:React.ReactNode;mobileBooking:React.ReactNode;preview?:boolean;overlayOpen?:boolean}) {
    return h("div",{className:"looga-event-theme"},
      h("div",{className:"looga-layout-root looga-detail-root","data-preview":preview?"true":undefined},
        h("div",{className:"looga-detail-page","data-overlay-open":!!overlayOpen},
          h("div",{className:"looga-layout-shell looga-detail-shell"},header,h(EventSectionNav,{sections}),h("div",{className:"looga-detail-layout"},h("div",{className:"looga-detail-content"},content),desktopBooking)),mobileBooking)));
  }
  return {EventDetailHeader,EventSectionNav,EventBookingPanel,EventDetailView};
}
