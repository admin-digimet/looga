import { formatEventHours, eventHasEnded } from '../event-time';
import type * as React from "@looga/react-types";

export type CardTicket = { price: number; stock: number; active?: boolean; soldOut?: boolean; stockTotal?: number; earlyBird?: boolean };
export type EventCardData = {
  title: string; category: string; image?: string; date?: string; time?: string; startAt?:string|null; endAt?:string|null; timezone?:string|null;
  place?: string; city?: string; organizer?: string; status?: string; rescheduledDate?: string;
  tickets: CardTicket[]; minPrice?: number; pricePublished?: boolean; isSoldOut?: boolean;
  publishedAt?: string; sponsored?: boolean; dayCount?: number; recurring?: boolean;
  headliner?: { name: string; image?: string };
};
export function getEventCardState(data: EventCardData, now = Date.now()) {
  const cancelled = data.status === "cancelled";
  const ended = data.status === "past" || eventHasEnded({end_at:data.endAt},now);
  const postponed = data.status === "postponed";
  const available = data.tickets.filter(t => t.active !== false && !t.soldOut && t.stock > 0 && Number.isFinite(t.price) && t.price >= 0);
  const soldOut = !cancelled && !postponed && (!!data.isSoldOut || (data.tickets.length > 0 && !available.length));
  const prices = available.map(t => t.price);
  const fallback = data.minPrice;
  const price = data.pricePublished === false ? null : prices.length ? Math.min(...prices) : !data.tickets.length && typeof fallback === "number" && Number.isFinite(fallback) && fallback >= 0 ? fallback : null;
  const mixed = data.pricePublished !== false && prices.includes(0) && prices.some(p => p > 0);
  const published = data.publishedAt ? Date.parse(data.publishedAt) : NaN;
  const fresh = Number.isFinite(published) && now >= published && now - published < 72*60*60*1000;
  const low = available.length > 0 && available.every(t => typeof t.stockTotal === "number" && t.stockTotal > 0 && t.stock <= t.stockTotal * .1);
  const earlyBird = available.some(t => t.earlyBird === true);
  return { cancelled, postponed, ended, soldOut, price, mixed, fresh, low, earlyBird,
    action: ended ? "Terminé" : cancelled || postponed ? "Voir les détails" : soldOut ? "Épuisé" : "Réserver" };
}
const categoryLabels: Record<string,string> = { soirees:"Soirées & clubs", concerts:"Concerts", festival:"Festivals", culture:"Culture", sports:"Sports", workshops:"Ateliers", gastronomie:"Gastronomie", conferences:"Conférences", networking:"Networking", mode:"Mode", famille:"Famille", humour:"Humour", religieux:"Religieux", cinema:"Cinéma", caritatif:"Caritatif", enfants:"Enfants", gaming:"Gaming", tournee:"Tournées", salon:"Salons", theatre:"Théâtre", bien_etre:"Bien-être", auto_moto:"Auto & moto", autre:"Autre" };
function dateValue(value?: string) {
  if (!value || !/^\d{4}-\d{2}-\d{2}/.test(value)) return null;
  const day = value.slice(0,10);
  const d = new Date(day+"T12:00:00Z");
  return Number.isFinite(d.getTime()) && d.toISOString().slice(0,10) === day ? d : null;
}
export function cardDate(data: EventCardData) {
  const d = dateValue(data.status === "postponed" ? data.rescheduledDate : data.date);
  if (!d) return { day:"", month:"", label:data.status === "postponed" ? "Nouvelle date à confirmer" : "" };
  const format = (options: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat("fr-FR",{...options,timeZone:"UTC"}).format(d);
  const label = format({weekday:"short",day:"numeric",month:"short"});
  const hours = data.status !== "postponed" ? formatEventHours({start_at:data.startAt,end_at:data.endAt,timezone:data.timezone,event_date:data.date?.slice(0,10),event_time:data.time}) : "";
  const time = hours ? " · "+hours : "";
  return {day:format({day:"2-digit"}),month:format({month:"short"}).replace(".","").toUpperCase(),label:label.charAt(0).toUpperCase()+label.slice(1)+time};
}
type Runtime = Pick<typeof React,"createElement"|"useState">;
type LinkProps = React.AnchorHTMLAttributes<HTMLAnchorElement> & { href: string };
type Props = { data: EventCardData; href?: string; bookingHref?: string; saved?: boolean; onToggleSaved?: () => void; preview?: boolean; renderLink?: (props: LinkProps) => React.ReactNode };
export function createEventCard(runtime: Runtime) {
  const h = runtime.createElement;
  function EventCardView({data,href,bookingHref,saved,onToggleSaved,preview,renderLink}: Props) {
    const [failedImage,setFailedImage] = runtime.useState<string|null>(null);
    const s = getEventCardState(data);
    const d = cardDate(data);
    const title = data.title.trim() || (preview ? "Nouvel événement" : "Événement");
    const category = categoryLabels[data.category] || (data.category === "tout" ? "" : data.category.replace(/_/g," "));
    const place = [data.place?.trim(),data.city?.trim()].filter((v,i,a)=>v && a.indexOf(v)===i).join(" · ");
    const status = s.cancelled ? "Annulé" : s.postponed ? "Reporté" : s.ended ? "Terminé" : s.soldOut ? "Complet" : "";
    const link = (p: LinkProps) => renderLink ? renderLink(p) : h("a",p,p.children);
    const price = s.soldOut ? "Billets épuisés" : s.mixed ? "Gratuit et payant" : s.price === null ? (preview ? "Tarif à renseigner" : "Tarif à venir") : s.price === 0 ? "Gratuit" : new Intl.NumberFormat("fr-FR").format(s.price)+" FCFA";
    const paid = !s.soldOut && !s.mixed && s.price !== null && s.price > 0;
    return h("article",{className:"looga-event-theme looga-event-card","data-status":status || undefined},
      href && !preview ? link({href,className:"looga-card-cover-link","aria-label":"Voir "+title}) : null,
      h("div",{className:"looga-card-media looga-card-image"},
        data.image && failedImage !== data.image ? h("img",{src:data.image,alt:"",loading:"lazy",decoding:"async",onError:()=>setFailedImage(data.image || null)}) :
          h("div",{className:"looga-card-fallback","data-category":data.category},h("span",{"aria-hidden":true},data.category==="sports"?"⚽":data.category==="concerts"||data.category==="festival"?"♫":data.category==="cinema"?"▣":data.category==="gastronomie"?"◇":"✦"),h("span",null,preview?"Image à ajouter":category || "Visuel indisponible")),
        d.day ? h("div",{className:"looga-card-date"},h("strong",null,d.day),h("span",null,d.month)) : null,
        onToggleSaved && !preview ? h("button",{type:"button",className:"looga-card-heart","aria-label":saved?"Retirer "+title+" des favoris":"Ajouter "+title+" aux favoris","aria-pressed":!!saved,onClick:onToggleSaved},h("svg",{width:22,height:22,viewBox:"0 0 24 24",fill:saved?"currentColor":"none",stroke:"currentColor",strokeWidth:1.8,"aria-hidden":true},h("path",{d:"M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1.1-1.1a5.5 5.5 0 0 0-7.8 7.8L12 21l8.8-8.6a5.5 5.5 0 0 0 0-7.8Z"}))) : null,
        status ? h("span",{className:"looga-card-badge looga-card-status"},status) : data.recurring || (data.dayCount ?? 0)>1 ? h("span",{className:"looga-card-badge looga-card-status"},data.recurring?"Récurrent":"Sur "+data.dayCount+" jours") : null,
        !status && s.low ? h("span",{className:"looga-card-badge looga-card-promo"},"Dernières places") : !status && data.sponsored ? h("span",{className:"looga-card-badge looga-card-promo"},"Sponsorisé") : null),
      h("div",{className:"looga-card-body"},
        category || s.fresh ? h("div",{className:"looga-card-category"},category,s.fresh&&!status?h("span",{className:"looga-card-new"},"Nouveau"):null):null,
        h("h3",{className:"looga-card-title"},title),
        data.organizer?.trim()?h("p",{className:"looga-card-organizer"},"Par "+data.organizer.trim()):null,
        d.label?h("p",{className:"looga-card-date-line"},d.label):null,
        place?h("p",{className:"looga-card-place",title:place},place):null,
        data.headliner?.name?h("div",{className:"looga-card-headliner"},h("span",{className:"looga-card-avatar","aria-hidden":true},data.headliner.name.split(/\s+/).slice(0,2).map(n=>n[0]).join("")),h("span",null,data.headliner.name)):null,
        h("div",{className:"looga-card-footer"},
          h("div",{className:"looga-card-price"},paid?h("span",null,"Dès"):null,h("strong",null,price),!status && s.earlyBird?h("span",{className:"looga-card-early"},"Early Bird"):null),
          preview || s.ended || s.soldOut || !href ? h("button",{type:"button",className:"looga-card-cta",disabled:true},s.action) : link({href:s.cancelled||s.postponed?href:bookingHref||href,className:"looga-card-cta","aria-label":s.action+" — "+title,children:s.action})
        )));
  }
  function EventCardSkeletonView() {
    return h("div",{className:"looga-event-theme looga-event-card","aria-hidden":true},
      h("div",{className:"looga-card-media looga-ui-skeleton"}),
      h("div",{className:"looga-card-body"},...["35%","90%","60%","75%"].map((width,i)=>h("div",{key:i,className:"looga-ui-skeleton",style:{width,height:i===1?22:12}})),h("div",{className:"looga-card-footer"},h("div",{className:"looga-ui-skeleton",style:{width:"35%",height:32}}),h("div",{className:"looga-ui-skeleton",style:{width:"45%",height:48}}))));
  }
  return { EventCardView, EventCardSkeletonView };
}
