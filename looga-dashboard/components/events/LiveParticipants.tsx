'use client'
import {useCallback,useEffect,useRef,useState,type FormEvent} from 'react'

type Participant={id:string;reference:string;buyerName:string|null;category:string|null;quantity:number;amount:number;status:string;reservationId:string|null;bookedAt:string|null;admitted:null}
type Payload={rows:Participant[];page:number;pageSize:number;total:number|null;pages:number|null;stats:{buyers:number;reservations:number;places:number;admissions:null};ticketTypes:{id:string;name:string}[]}
const statuses=[['valid','Valide'],['used','Utilisé'],['pending','En attente'],['expired','Expiré'],['cancelled','Annulé']]
const fmt=new Intl.NumberFormat('fr-FR'),money=(v:number)=>Number.isSafeInteger(v)?fmt.format(v)+' FCFA':'—'
const date=(v:string|null)=>v&&Number.isFinite(Date.parse(v))?new Intl.DateTimeFormat('fr-FR',{dateStyle:'medium',timeStyle:'short',timeZone:'Africa/Abidjan'}).format(new Date(v)):'—'
export default function LiveParticipants({eventId}:{eventId:string}){
 const [q,setQ]=useState(''),[query,setQuery]=useState(''),[category,setCategory]=useState(''),[status,setStatus]=useState('all'),[page,setPage]=useState(1)
 const [data,setData]=useState<Payload|null>(null),[error,setError]=useState(''),[loading,setLoading]=useState(true),[exporting,setExporting]=useState(false),[exportError,setExportError]=useState(''),[selected,setSelected]=useState<Participant|null>(null)
 const dialog=useRef<HTMLDialogElement>(null),focusReturn=useRef<HTMLButtonElement|null>(null)
 const load=useCallback(async(signal:AbortSignal)=>{setLoading(true);setError('');const p=new URLSearchParams({page:String(page),q:query,category,status});try{const r=await fetch(`/api/events/${encodeURIComponent(eventId)}/participants?${p}`,{signal,cache:'no-store',headers:{Accept:'application/json'}});const body=await r.json();if(!r.ok)throw Error(body.error||'Chargement impossible.');if(!signal.aborted)setData(body)}catch(e){if(!signal.aborted){setData(null);setError(e instanceof Error?e.message:'Chargement impossible.')}}finally{if(!signal.aborted)setLoading(false)}},[eventId,page,query,category,status])
 useEffect(()=>{const c=new AbortController();void load(c.signal);return()=>c.abort()},[load])
 useEffect(()=>{if(selected&&!dialog.current?.open)dialog.current?.showModal();else if(!selected&&dialog.current?.open)dialog.current.close()},[selected])
 function submit(e:FormEvent){e.preventDefault();setPage(1);setQuery(q.trim().slice(0,100))}
 async function exportRows(){setExporting(true);setExportError('');try{const p=new URLSearchParams({export:'csv',q:query,category,status});const r=await fetch(`/api/events/${encodeURIComponent(eventId)}/participants?${p}`,{cache:'no-store'});if(!r.ok){const b=await r.json();throw Error(b.error||'Export impossible.')}const blob=await r.blob(),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='participants.csv';a.click();URL.revokeObjectURL(url)}catch(e){setExportError(e instanceof Error?e.message:'Export impossible.')}finally{setExporting(false)}}
 const counts=data?.stats
 const hasFilters=!!query||!!category||status!=='all'
 return <section className="lc-card lc-stack" aria-labelledby="participants-title">
  <div className="lc-between"><h3 id="participants-title">Participants et réservations</h3><button className="lc-primary" type="button" disabled={exporting||loading} onClick={()=>void exportRows()}>{exporting?'Export en cours…':'Exporter CSV'}</button></div>
  {counts&&<div className="lc-kpis">{[['Acheteurs uniques',counts.buyers],['Réservations confirmées',counts.reservations],['Places réservées',counts.places],['Admissions effectives','Indisponible']].map(([l,v])=><div className="lc-card lc-kpi" key={l}><span>{l}</span><strong>{v}</strong></div>)}</div>}
  <p>Une réservation peut contenir plusieurs places. Le statut « Utilisé » ne détermine pas le nombre de personnes admises.</p>
  <form className="lc-stack" onSubmit={submit}>
   <div className="lc-grid">
    <label>Nom ou référence<input className="input input-bordered w-full" value={q} maxLength={100} onChange={e=>setQ(e.target.value)} onKeyDown={e=>{if(e.key==='Enter'){e.preventDefault();setPage(1);setQuery(q.trim().slice(0,100))}}}/></label>
    <label>Catégorie<select className="select select-bordered w-full" value={category} onChange={e=>{setCategory(e.target.value);setPage(1)}}><option value="">Toutes les catégories</option>{data?.ticketTypes.map(t=><option key={t.id} value={t.id}>{t.name}</option>)}</select></label>
    <label>Statut du billet<select className="select select-bordered w-full" value={status} onChange={e=>{setStatus(e.target.value);setPage(1)}}><option value="all">Tous les statuts</option>{statuses.map(([v,l])=><option key={v} value={v}>{l}</option>)}</select></label>
    <button className="lc-button" type="submit">Rechercher</button>
   </div>
   <button className="lc-button" type="button" onClick={()=>{setQ('');setQuery('');setCategory('');setStatus('all');setPage(1)}}>Réinitialiser les filtres</button>
  </form>
  {exportError&&<p role="alert" className="lc-alert">{exportError}</p>}
  {loading?<p role="status">Chargement des réservations…</p>:error?<p role="alert" className="lc-alert">{error}</p>:!data?.rows.length?<p className="lc-empty">{data?.total===0&&!hasFilters?'Aucune réservation pour cet événement.':'Aucun résultat pour ces filtres.'}</p>:<>
   <p role="status">{data.total===null?'Nombre total indisponible':`${fmt.format(data.total)} résultat(s)`}</p>
   <div className="lc-table-wrap"><table><thead><tr>{['Référence','Acheteur','Catégorie','Date','Places','Montant','Statut','Détail'].map(x=><th key={x}>{x}</th>)}</tr></thead><tbody>{data.rows.map(r=><tr key={r.id}><td>{r.reference}</td><td>{r.buyerName||'—'}</td><td>{r.category||'—'}</td><td>{date(r.bookedAt)}</td><td>{r.quantity}</td><td>{money(r.amount)}</td><td>{statuses.find(([v])=>v===r.status)?.[1]??'Inconnu'}</td><td><button className="lc-button" type="button" aria-label={'Détail '+r.reference} onClick={e=>{focusReturn.current=e.currentTarget;setSelected(r)}}>Voir</button></td></tr>)}</tbody></table></div>
   {data.pages!==null&&<nav className="lc-tabs" aria-label="Pagination des réservations"><button className="lc-button" disabled={page<=1} onClick={()=>setPage(p=>p-1)}>Précédent</button><span>Page {page} / {data.pages}</span><button className="lc-button" disabled={page>=data.pages} onClick={()=>setPage(p=>p+1)}>Suivant</button></nav>}
  </>}
  <dialog ref={dialog} className="lc-card" aria-labelledby="participant-detail-title" onClose={()=>focusReturn.current?.focus()} onCancel={()=>setSelected(null)}>
   {selected&&<><h3 id="participant-detail-title">Détail de la réservation</h3><dl className="lc-grid">{[['Acheteur',selected.buyerName||'—'],['Référence',selected.reference],['Catégorie',selected.category||'—'],['Date de réservation',date(selected.bookedAt)],['Statut du billet',statuses.find(([v])=>v===selected.status)?.[1]??'Inconnu'],['Quantité réservée',selected.quantity],['Montant facial',money(selected.amount)],['Admissions effectives','Indisponible']].map(([k,v])=><div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl><button className="lc-button" autoFocus onClick={()=>setSelected(null)}>Fermer</button></>}
  </dialog>
 </section>
}
