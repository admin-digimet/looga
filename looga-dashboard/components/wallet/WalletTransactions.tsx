'use client'
import { useState } from 'react'
import type { WalletDataState } from '../../lib/wallet/types'
import { presentTransactions, journalAmount, transactionLabels, transactionStatuses, transactionTime } from '../../lib/wallet/transactions'
import type { JournalRow, JournalView } from '../../lib/wallet/transactions'
import { formatXof, formatWalletDate } from '../../lib/wallet/formatters'
import { TRANSACTION_TYPES, TRANSACTION_STATUSES } from '../../lib/wallet/transactions'
import { defaultJournalFilters, filterJournal, activeJournalFilters, journalPageNumbers } from '../../lib/wallet/transaction-filters'
import type { JournalFilters, JournalPeriod, JournalPage } from '../../lib/wallet/transaction-filters'

const defaultState: WalletDataState = {state:'unavailable',message:'Les transactions sont indisponibles.'}
const states = {
  loading:['Chargement des transactions','Les informations financières sont en cours de chargement.'],
  empty:['Aucune transaction fournie','Aucun mouvement ne figure dans les données fournies.'],
  unavailable:['Les transactions sont indisponibles','Aucune donnée de transaction n’est chargée dans cet espace.'],
  restricted:['Accès restreint','Tu ne disposes pas des autorisations nécessaires.'],
  invalid:['Données de transaction incohérentes','Les mouvements ne peuvent pas être présentés en toute sécurité.'],
} as const

function TransactionDetails({ row }: {row: JournalRow}) {
  return <dl className="wallet-journal-detail">
    <div><dt>Montant</dt><dd>{formatXof(row.amount)}</dd></div>
    <div><dt>Sens</dt><dd>{row.direction==='in'?'Entrée':'Sortie'}</dd></div>
    <div><dt>Date et heure</dt><dd>{formatWalletDate(row.occurredAt)} · {transactionTime(row.occurredAt)}</dd></div>
    <div><dt>Statut</dt><dd>{transactionStatuses[row.status]}</dd></div>
    <div><dt>Nature</dt><dd>{transactionLabels[row.type]}</dd></div>
    <div><dt>Confirmation</dt><dd>{row.status==='completed'?'Mouvement confirmé':'Opération non confirmée'}</dd></div>
  </dl>
}
function TransactionRow({row,showDate=false}: {row: JournalRow;showDate?:boolean}) {
  const incoming = row.direction === 'in'
  const confirmed = row.status === 'completed'
  return <li className="wallet-journal-row">
    <details>
      <summary className="wallet-journal-summary">
        <span className={'wallet-journal-icon '+(incoming&&confirmed?'wallet-journal-icon-in':'')} aria-hidden="true">
          {row.status==='failed'?'!':row.status==='pending'?'…':row.status==='cancelled'?'×':incoming?'↙':'↗'}
        </span>
        <span className="wallet-journal-label"><strong>{transactionLabels[row.type]}</strong><span>{showDate?formatWalletDate(row.occurredAt)+' · ':''}{transactionTime(row.occurredAt)}</span></span>
        <span className="wallet-journal-value">
          <strong className={incoming&&confirmed?'wallet-journal-in':confirmed?'':'wallet-journal-unconfirmed'}>{journalAmount(row)}</strong>
          <span className={'wallet-journal-status wallet-journal-status-'+row.status}>{transactionStatuses[row.status]}</span>
          {!confirmed&&<span>{incoming?'Entrée prévue':'Sortie prévue'} · non confirmée</span>}
        </span>
        <span className="wallet-journal-chevron" aria-hidden="true">⌄</span>
      </summary>
      <TransactionDetails row={row}/>
    </details>
  </li>
}
const periods: {value:JournalPeriod;label:string}[] = [
  {value:'all',label:'Toutes'},{value:'7',label:'7 jours'},{value:'30',label:'30 jours'},
  {value:'month',label:'Ce mois-ci'},{value:'custom',label:'Personnalisée'},
]
type Change = <K extends keyof JournalFilters>(key:K,value:JournalFilters[K])=>void
function TransactionSearch({filters,change}: {filters:JournalFilters;change:Change}){
  return <div className="wallet-filter-search">
    <label htmlFor="wallet-tx-search">Rechercher une transaction</label>
    <div className="wallet-filter-inline">
      <input id="wallet-tx-search" type="search" autoComplete="off" maxLength={160} placeholder="Rechercher une transaction…" value={filters.search} onChange={e=>change('search',e.target.value)}/>
      {filters.search&&<button type="button" onClick={()=>change('search','')}>Effacer la recherche</button>}
    </div>
  </div>
}
function TransactionFilters({filters,change,reset,fetchedAt,invalid}: {filters:JournalFilters;change:Change;reset:()=>void;fetchedAt:string;invalid:boolean}){
  const [open,setOpen]=useState(false)
  const count=activeJournalFilters(filters)
  const chips: {key:'type'|'status'|'direction'|'period'|'search';label:string;clear:()=>void}[]=[]
  if(filters.search.trim())chips.push({key:'search',label:'Recherche',clear:()=>change('search','')})
  if(filters.type!=='all')chips.push({key:'type',label:transactionLabels[filters.type],clear:()=>change('type','all')})
  if(filters.status!=='all')chips.push({key:'status',label:transactionStatuses[filters.status],clear:()=>change('status','all')})
  if(filters.direction!=='all')chips.push({key:'direction',label:filters.direction==='in'?'Entrées':'Sorties',clear:()=>change('direction','all')})
  if(filters.period!=='all')chips.push({key:'period',label:periods.find(p=>p.value===filters.period)!.label,clear:()=>change('period','all')})
  return <div className="wallet-filter-panel">
    <div className="wallet-filter-top">
      <TransactionSearch filters={filters} change={change}/>
      <button type="button" aria-expanded={open} aria-controls="wallet-tx-filter-fields" onClick={()=>setOpen(v=>!v)}>Filtres ({count})</button>
    </div>
    <div role="group" aria-label="Période" className="wallet-filter-inline">
      {periods.map(p=><button type="button" key={p.value} aria-pressed={filters.period===p.value} onClick={()=>change('period',p.value)}>{p.label}</button>)}
    </div>
    <div id="wallet-tx-filter-fields" hidden={!open}>
      <div className="wallet-filter-fields">
        <label>Type de transaction<select aria-label="Type de transaction" value={filters.type} onChange={e=>change('type',e.target.value as JournalFilters['type'])}><option value="all">Tous les types</option>{TRANSACTION_TYPES.map(t=><option key={t} value={t}>{transactionLabels[t]}</option>)}</select></label>
        <label>Statut<select aria-label="Statut" value={filters.status} onChange={e=>change('status',e.target.value as JournalFilters['status'])}><option value="all">Tous les statuts</option>{TRANSACTION_STATUSES.map(t=><option key={t} value={t}>{transactionStatuses[t]}</option>)}</select></label>
        <label>Sens du mouvement<select aria-label="Sens du mouvement" value={filters.direction} onChange={e=>change('direction',e.target.value as JournalFilters['direction'])}><option value="all">Tous les sens</option><option value="in">Entrées</option><option value="out">Sorties</option></select></label>
      </div>
    </div>
    {filters.period==='custom'&&<div className="wallet-filter-fields">
      <label>Date de début<input type="date" aria-label="Date de début" value={filters.from} max={new Date(fetchedAt).toISOString().slice(0,10)} aria-invalid={invalid} aria-describedby={invalid?'wallet-tx-date-error':undefined} onChange={e=>change('from',e.target.value)}/></label>
      <label>Date de fin<input type="date" aria-label="Date de fin" value={filters.to} max={new Date(fetchedAt).toISOString().slice(0,10)} aria-invalid={invalid} aria-describedby={invalid?'wallet-tx-date-error':undefined} onChange={e=>change('to',e.target.value)}/></label>
      {invalid&&<p id="wallet-tx-date-error" role="alert">Période invalide. Vérifie les dates et la date du dernier relevé.</p>}
    </div>}
    {chips.length>0&&<div className="wallet-filter-inline" aria-label="Filtres actifs">
      {chips.map(c=><button type="button" key={c.key} aria-label={'Retirer le filtre '+c.label} onClick={c.clear}>{c.label} ×</button>)}
    </div>}
    <button type="button" onClick={reset}>Réinitialiser les filtres</button>
  </div>
}
function TransactionPagination({result,filters,change,setPage}: {result:JournalPage;filters:JournalFilters;change:Change;setPage:(page:number)=>void}){
  return <div className="wallet-filter-panel wallet-filter-pagination">
    <div className="wallet-filter-top">
      <p>{result.first}–{result.last} sur {result.matched}</p>
      <label>Transactions par page<select aria-label="Transactions par page" value={filters.size} onChange={e=>change('size',Number(e.target.value) as JournalFilters['size'])}>{[10,20,50].map(n=><option key={n} value={n}>{n}</option>)}</select></label>
    </div>
    <div role="group" aria-label="Pagination des transactions" className="wallet-filter-inline">
      <button type="button" disabled={result.page===1} onClick={()=>setPage(result.page-1)}>Précédente</button>
      {journalPageNumbers(result.page,result.pages).map(n=><button type="button" key={n} aria-label={'Page '+n} aria-current={n===result.page?'page':undefined} onClick={()=>setPage(n)}>{n}</button>)}
      <button type="button" disabled={result.page===result.pages} onClick={()=>setPage(result.page+1)}>Suivante</button>
    </div>
    <p>Page {result.page} sur {result.pages}</p>
  </div>
}
function TransactionList({view,fetchedAt}: {view:Extract<JournalView,{days:unknown}>;fetchedAt:string}){
  const [filters,setFilters]=useState(defaultJournalFilters)
  const [page,setPage]=useState(1)
  const [revision,setRevision]=useState(0)
  const change:Change=(key,value)=>{
    setFilters(current=>({...current,[key]:value,...(key==='period'?{from:'',to:''}:{})}))
    setPage(1);setRevision(n=>n+1)
  }
  const reset=()=>{setFilters(defaultJournalFilters());setPage(1);setRevision(n=>n+1)}
  const move=(next:number)=>{setPage(next);setRevision(n=>n+1)}
  const result=filterJournal(view,filters,fetchedAt,page)
  return <>
    {view.state==='refreshing'&&<p role="status">Actualisation des transactions disponibles…</p>}
    <TransactionFilters filters={filters} change={change} reset={reset} fetchedAt={fetchedAt} invalid={result.state==='invalid-period'}/>
    <div className="wallet-filter-top">
      <p role="status" data-testid="wallet-journal-results">{result.state==='ready'?result.matched+' résultat'+(result.matched===1?'':'s')+' sur '+result.total+' opérations fournies':'Recherche indisponible pour cette période.'}</p>
      <label>Trier par<select aria-label="Trier par" value={filters.sort} onChange={e=>change('sort',e.target.value as JournalFilters['sort'])}>
        <option value="recent">Plus récentes</option><option value="old">Plus anciennes</option><option value="high">Montant décroissant</option><option value="low">Montant croissant</option>
      </select></label>
    </div>
    {result.state==='ready'&&result.rows.length>0?<div key={revision+':'+result.page} className="wallet-journal-results">
      {result.chronological?result.days.map(day=><section key={day.date} className="wallet-journal-day">
        <h3><time dateTime={day.date}>{formatWalletDate(day.date+'T00:00:00Z')}</time></h3>
        <ul className="wallet-journal-list">{day.rows.map(row=><TransactionRow key={row.key} row={row}/>)}</ul>
      </section>):<ul className="wallet-journal-list">{result.rows.map(row=><TransactionRow key={row.key} row={row} showDate/>)}</ul>}
      <p>Montants en FCFA · Heure d’Abidjan. Seules les opérations confirmées sont signées.</p>
    </div>:<div className="wallet-overview-empty" role="status"><div className="wallet-overview-copy">
      <h3>{result.state==='ready'?'Aucun résultat':'Période ou filtres invalides'}</h3>
      <p>{result.state==='ready'?'Aucune transaction ne correspond à tes critères de recherche.':'Corrige les critères sélectionnés.'}</p>
    </div></div>}
    {result.state==='ready'&&result.matched>0&&<TransactionPagination result={result} filters={filters} change={change} setPage={move}/>}
  </>
}
function TransactionEmptyState({state}: {state:keyof typeof states}) {
  const [title,description]=states[state]
  return <div className="wallet-overview-empty" role="status"><div className="wallet-overview-copy"><h3>{title}</h3><p>{description}</p></div></div>
}
export default function WalletTransactions({state=defaultState,scopeKey=''}: {state?:WalletDataState;scopeKey?:string}={}) {
  const view=presentTransactions(state)
  const fetchedAt=state.state==='ready'?state.data.fetchedAt:state.state==='refreshing'?state.previous.fetchedAt:''
  return <section className="wallet-journal" aria-labelledby="wallet-transactions-title" data-testid="wallet-journal" data-state={view.state}>
    <h2 id="wallet-transactions-title">Transactions</h2>
    <p>L’historique de tes mouvements financiers.</p>
    {'days' in view?<TransactionList key={scopeKey} view={view} fetchedAt={fetchedAt}/>:<TransactionEmptyState state={view.state}/>}
  </section>
}
