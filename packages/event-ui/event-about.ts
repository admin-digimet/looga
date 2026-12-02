import type * as React from "@looga/react-types";
export const PRACTICAL_FIELDS = [["age","Âge minimum"],["dress","Dress code"],["identity","Pièce d’identité"],["accessibility","Accessibilité PMR"],["parking","Parking"],["food","Restauration"],["environment","Environnement"],["restrictions","Restrictions"]] as const;
export type PracticalInfo=Partial<Record<typeof PRACTICAL_FIELDS[number][0],string>>;
export type EventAboutData={description?:string;tags?:string[];highlights?:string[];practical?:PracticalInfo};
export function hasEventAbout(d:EventAboutData){return !!(d.description?.trim()||d.tags?.some(v=>v.trim())||d.highlights?.some(v=>v.trim())||PRACTICAL_FIELDS.some(([k])=>d.practical?.[k]?.trim()));}
type Runtime=Pick<typeof React,"createElement"|"useState"|"useEffect"|"useRef"|"useId">;
export function createEventAbout(r:Runtime){
 const h=r.createElement;
 function EventAbout({data,onTag}:{data:EventAboutData;onTag?:(tag:string)=>void}){
 const [expanded,setExpanded]=r.useState(false),[long,setLong]=r.useState(false);
 const ref=r.useRef<HTMLParagraphElement>(null),id=r.useId(),description=data.description?.trim()||"";
 r.useEffect(()=>{const n=ref.current;if(!n)return;const measure=()=>setLong(n.scrollHeight>parseFloat(getComputedStyle(n).lineHeight)*6+2);measure();if(typeof ResizeObserver==="undefined")return;const o=new ResizeObserver(measure);o.observe(n);return()=>o.disconnect();},[description,expanded]);
 const tags=(data.tags||[]).map(v=>v.trim()).filter(Boolean).slice(0,8),highlights=(data.highlights||[]).map(v=>v.trim()).filter(Boolean).slice(0,5),practical=PRACTICAL_FIELDS.filter(([k])=>data.practical?.[k]?.trim());
 if(!hasEventAbout(data))return null;
 return h("section",{id:"a-propos",className:"looga-about"},
 description?h("div",{className:"looga-about-block"},h("h2",null,"À propos de l’événement"),h("p",{id,ref,className:"looga-about-description","data-expanded":expanded},description),long?h("button",{type:"button",className:"looga-about-more","aria-expanded":expanded,"aria-controls":id,onClick:()=>setExpanded(v=>!v)},expanded?"Voir moins":"Lire la suite"):null):null,
 tags.length?h("div",{className:"looga-about-tags","aria-label":"Thèmes"},...tags.map((v,i)=>onTag?h("button",{key:i,type:"button",className:"looga-about-tag",onClick:()=>onTag(v)},v):h("span",{key:i,className:"looga-about-tag"},v))):null,
 highlights.length?h("div",{className:"looga-about-block"},h("h2",null,"CE QUI T’ATTEND"),h("ul",{className:"looga-about-highlights"},...highlights.map((v,i)=>h("li",{key:i},h("span",{"aria-hidden":true},"✓"),h("span",null,v))))):null,
 practical.length?h("div",{className:"looga-about-block"},h("h2",null,"Infos pratiques"),h("dl",{className:"looga-about-practical"},...practical.map(([k,label])=>h("div",{key:k},h("dt",null,label),h("dd",null,data.practical?.[k]))))):null);
 }
 return {EventAbout};
}
