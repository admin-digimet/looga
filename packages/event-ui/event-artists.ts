import type * as React from "@looga/react-types";
export type ArtistProfile={id:string;name:string;role?:string;bio?:string;social?:string;links?:{label:string;url:string}[];image?:string;headliner?:boolean;kind?:"artist"|"speaker"};
export function orderedArtists(items:ArtistProfile[]){return items.filter(a=>a.name.trim()).sort((a,b)=>Number(!!b.headliner)-Number(!!a.headliner));}
function safe(url:string){try{const u=new URL(url);return u.protocol==="https:"&&!u.username&&!u.password}catch{return false}}
type Runtime=Pick<typeof React,"createElement"|"useState"|"useRef"|"useEffect"|"useId">;
export function createEventArtists(r:Runtime){
 const h=r.createElement;
 function ArtistPortrait({artist}:{artist:ArtistProfile}){const [failed,setFailed]=r.useState("");return h("div",{className:"looga-artist-portrait"},artist.image&&failed!==artist.image?h("img",{src:artist.image,alt:"",loading:"lazy",onError:()=>setFailed(artist.image||"")}):h("span",{"aria-hidden":true},artist.name.trim().split(/\s+/).slice(0,2).map(v=>v[0]).join("").toUpperCase()));}
 function ArtistBiography({artist}:{artist:ArtistProfile}){const links=[...(artist.links||[]),...(artist.social?[{label:"Lien social",url:artist.social}]:[])].filter(l=>safe(l.url));return h("div",{className:"looga-artist-bio"},h(ArtistPortrait,{artist}),artist.role?h("p",null,artist.role):null,artist.bio?h("p",null,artist.bio):null,...links.map((l,i)=>h("a",{key:i,href:l.url,target:"_blank",rel:"noopener noreferrer",className:"looga-artist-more"},l.label)));}
 function EventArtists({artists,onOverlayChange}:{artists:ArtistProfile[];onOverlayChange?:(open:boolean)=>void}){
 const list=orderedArtists(artists),[profile,setProfile]=r.useState<string|null>(null),[all,setAll]=r.useState(false),ref=r.useRef<HTMLDialogElement>(null),rail=r.useRef<HTMLDivElement>(null),id=r.useId();
 const current=list.find(a=>a.id===profile),open=!!current||all;
 r.useEffect(()=>{const d=ref.current;if(d){if(open&&!d.open)d.showModal();if(!open&&d.open)d.close();}onOverlayChange?.(open);},[open,onOverlayChange]);
 const links=(a:ArtistProfile)=>[...(a.links||[]),...(a.social?[{label:"Lien social",url:a.social}]:[])].filter(l=>safe(l.url));
 const close=()=>{setProfile(null);setAll(false)};
 const back=()=>{setProfile(null);if(!all)close()};
 const title=list.every(a=>a.kind==="speaker")?"Les intervenants":list.every(a=>a.kind==="artist")?"Les artistes":"Artistes et intervenants";
 const card=(a:ArtistProfile)=>h("article",{key:a.id,className:"looga-artist-card","data-headliner":!!a.headliner},h(ArtistPortrait,{artist:a}),h("div",{className:"looga-artist-info"},a.headliner?h("span",{className:"looga-artist-star"},a.kind==="speaker"?"★ INTERVENANT PRINCIPAL":"★ TÊTE D’AFFICHE"):null,h("h3",null,a.name),a.role?.trim()?h("p",null,a.role):null,a.bio?.trim()||links(a).length?h("button",{type:"button",className:"looga-artist-more",onClick:()=>setProfile(a.id)},"En savoir plus"):null));
 if(!list.length)return null;
 return h("section",{id:"artistes",className:"looga-artists"},h("div",{className:"looga-artists-heading"},h("h2",null,title),h("div",{className:"looga-artists-arrows"},...[-1,1].map(n=>h("button",{key:n,type:"button",className:"looga-detail-icon-button","aria-label":n<0?"Profils précédents":"Profils suivants",onClick:()=>rail.current?.scrollBy({left:n*(rail.current.clientWidth*.8),behavior:window.matchMedia("(prefers-reduced-motion: reduce)").matches?"auto":"smooth"})},n<0?"‹":"›")))),h("div",{ref:rail,className:"looga-artists-rail"},...list.slice(0,6).map(card)),list.length>6?h("button",{type:"button",className:"looga-artist-more",onClick:()=>setAll(true)},"Voir les "+list.length+" profils"):null,
 h("dialog",{ref,className:"looga-artists-dialog","aria-labelledby":id,onCancel:(e:React.SyntheticEvent)=>{e.preventDefault();close()},onClose:close},h("div",{className:"looga-artists-heading"},h("h2",{id},current?current.name:title),h("button",{type:"button",className:"looga-detail-icon-button","aria-label":"Fermer",onClick:close},"×")),current?h("div",{className:"looga-artist-bio"},all?h("button",{type:"button",className:"looga-artist-more",onClick:back},"← Tous les profils"):null,h(ArtistPortrait,{artist:current}),current.role?h("p",null,current.role):null,current.bio?h("p",null,current.bio):null,...links(current).map((l,i)=>h("a",{key:i,href:l.url,target:"_blank",rel:"noopener noreferrer",className:"looga-artist-more"},l.label))):h("div",{className:"looga-artists-list"},...list.map(card))));
 }
 return {EventArtists,ArtistPortrait,ArtistBiography};
}
