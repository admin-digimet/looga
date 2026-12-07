'use client'
import {useEffect,useRef,useState} from 'react'
import type {CommandMetrics} from '@/lib/events/command-center/contracts'
import type {Dataset,DemoEvent,Reservation} from '@/lib/events/types'
import {participantModel,emptyParticipantFilters,type ParticipantFilters,type EntryStatus} from '@/lib/events/participants-model'
const labels:Record<Reservation['status'],string>={confirmed:'Confirmée',pending:'En attente',cancelled:'Annulée'}
const entries:Record<EntryStatus,string>={none:'Non utilisé',partial:'Partiel',complete:'Utilisé',unavailable:'Non applicable'}
const fmt=new Intl.NumberFormat('fr-FR')
const date=(v:string)=>new Intl.DateTimeFormat('fr-FR',{dateStyle:'medium',timeStyle:'short',timeZone:'Africa/Abidjan'}).format(new Date(v))
type Row=ReturnType<typeof participantModel>['rows'][number]
export default function EventParticipants({data,event,initialCategory,onBack,canonical}:{data:Dataset;event:DemoEvent;initialCategory:string|null;onBack:()=>void;canonical?:CommandMetrics}){
 const [filters,setFilters]=useState<ParticipantFilters>({...emptyParticipantFilters,category:initialCategory??'',status:initialCategory?'confirmed':'all'})
 const [page,setPage]=useState(1),[selected,setSelected]=useState<Row|null>(null)
 const dialog=useRef<HTMLDialogElement>(null),returnFocus=useRef<HTMLButtonElement|null>(null)
 useEffect(()=>{const d=dialog.current;if(selected&&d&&!d.open)d.showModal();else if(!selected&&d?.open)d.close()},[selected])
 function change(patch:Partial<ParticipantFilters>){setFilters(f=>({...f,...patch}));setPage(1)}
 function close(){setSelected(null)}
 const m=participantModel(data,event.id,filters,page)
 const types=data.ticketTypes.filter(t=>t.eventId===event.id)
 const pagination=(position:string)=>m.pages>1&&<nav className="ep-pagination" aria-label={'Pagination des réservations · '+position}><button className="ep-secondary" disabled={m.page===1} onClick={()=>setPage(m.page-1)}>Précédent</button><span>Page {m.page} / {m.pages}</span><button className="ep-secondary" disabled={m.page===m.pages} onClick={()=>setPage(m.page+1)}>Suivant</button></nav>
 return <div className="ep-participants">
 <p>Liste de démonstration · réservations individuelles et multiplaces.</p>
 <div className="ep-command-kpis">{[['Acheteurs uniques',canonical?.buyers??m.buyers],['Réservations confirmées',canonical?.reservations??m.confirmed],['Places réservées',canonical?.places??m.places],['Entrées validées',canonical?.admissions.admitted??m.entered]].map(([label,value])=><div key={label}><span>{label}</span><strong>{value}</strong></div>)}</div>
 {initialCategory&&<button className="ep-secondary ep-command-back" onClick={onBack}>← Retour à la billetterie</button>}
 <div className="ep-participant-filters">
 <label className="cc-participant-search">Recherche<input value={filters.query} placeholder="Nom ou référence" onChange={e=>change({query:e.target.value})}/></label>
 <label>Catégorie<select aria-label="Catégorie" value={filters.category} onChange={e=>change({category:e.target.value})}><option value="">Toutes</option>{types.map(t=><option key={t.id} value={t.id}>{t.name}</option>)}</select></label>
 <label>Réservation<select aria-label="Réservation" value={filters.status} onChange={e=>change({status:e.target.value as ParticipantFilters['status']})}><option value="all">Toutes</option>{Object.entries(labels).map(([id,label])=><option key={id} value={id}>{label}</option>)}</select></label>
 <label>Entrée<select aria-label="Entrée" value={filters.entry} onChange={e=>change({entry:e.target.value as ParticipantFilters['entry']})}><option value="all">Toutes</option>{Object.entries(entries).map(([id,label])=><option key={id} value={id}>{label}</option>)}</select></label>
 </div>
 <div className="ep-list-heading"><p role="status">{m.matched} réservation{m.matched===1?"":"s"} sur {m.total}</p><button className="ep-secondary" onClick={()=>{setFilters(emptyParticipantFilters);setPage(1)}}>Réinitialiser</button></div>
 {canonical&&pagination("haut")}
 {m.matched===0?<p className="ep-card-note">{m.total===0?'Aucune réservation pour cet événement.':'Aucun résultat. Modifie les filtres.'}</p>:<div className="ep-participant-table" tabIndex={0} role="table" aria-label="Réservations"><div role="row" className="ep-participant-header">{['Acheteur','Catégorie','Places','Réservation','Entrées','Détail'].map(x=><span role="columnheader" key={x}>{x}</span>)}</div>{m.rows.map(r=><div role="row" className="ep-participant-row" key={r.id}><span role="cell"><strong>{r.buyerName}</strong><small>{r.id}</small></span><span role="cell" data-label="Catégorie">{r.category}</span><span role="cell" data-label="Places">{r.quantity} place{r.quantity===1?"":"s"}</span><span role="cell" data-label="Réservation"><span className="cc-status-tag" data-status={r.status}>{labels[r.status]}</span></span><span role="cell" data-label="Entrées"><span className="cc-status-tag" data-status={r.entry}>{r.entered}/{r.quantity} · {entries[r.entry]}</span></span><span role="cell"><button className="ep-secondary" aria-label={'Détail '+r.id} onClick={e=>{returnFocus.current=e.currentTarget;setSelected(r)}}>Voir</button></span></div>)}</div>}
 {pagination("bas")}
 <dialog ref={dialog} className="ep-confirm" aria-labelledby="ep-reservation-title" onCancel={e=>{e.preventDefault();close()}} onClose={()=>returnFocus.current?.focus()}>{selected&&<><h3 id="ep-reservation-title">Détail de la réservation</h3><strong>{selected.buyerName}</strong><dl className="ep-participant-detail">{[['Référence',selected.id],['Catégorie',selected.category],['Date enregistrée',date(selected.confirmedAt)],['Statut',labels[selected.status]],['Places',selected.quantity],['Entrées validées',selected.entered],['Utilisation',entries[selected.entry]],['Montant de la réservation',fmt.format(selected.gross)+' FCFA']].map(([label,value])=><div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl><p>Consultation uniquement. Aucune donnée réelle.</p><button className="ep-primary" autoFocus onClick={close}>Fermer</button></>}</dialog>
 </div>
}
