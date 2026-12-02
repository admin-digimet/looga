'use client'
import { useRef,useState } from 'react'
import type { DashboardSnapshot } from '@/lib/dashboard/model'
import type { DashboardAlert } from '@/lib/dashboard/alerts'
import { contextualActions,type ContextAction,type ActionKind } from '@/lib/dashboard/actions'
import { DashboardPanel,DashboardButton } from './DashboardUI'
const paths:Record<ActionKind,string>={create:'M12 5v14M5 12h14',edit:'m16 3 5 5-12 12-6 1 1-6z M13 6l5 5',tickets:'M3 7h18v4a2 2 0 0 0 0 4v3H3v-3a2 2 0 0 0 0-4z',sales:'M3 3v18h18 M7 15l4-5 4 3 5-7',payout:'M3 6h18v14H3z M16 12h5v4h-5z',team:'M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2 M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8 M19 8v6 M16 11h6',scan:'M3 8V3h5 M16 3h5v5 M21 16v5h-5 M8 21H3v-5 M3 12h18',stats:'M3 3v18h18 M8 17v-5 M12 17V8 M16 17V5'}
export default function DashboardContextActions({snapshot,alerts,onSales,onPayout}:{snapshot:DashboardSnapshot;alerts:readonly DashboardAlert[];onSales:()=>void;onPayout:()=>void}){
 const actions=contextualActions(snapshot,alerts)
 const dialog=useRef<HTMLDialogElement>(null)
 const [selected,setSelected]=useState<ContextAction|null>(null)
 function open(a:ContextAction){
  if(a.kind==='sales'){onSales();return}
  if(a.kind==='payout'){onPayout();return}
  setSelected(a);dialog.current?.showModal()
 }
 if(!actions.length)return null
 return <DashboardPanel><h2>Actions rapides</h2><div className="dash-context-list">{actions.map(a=><button key={a.kind} className="dash-context-row" type="button" onClick={()=>open(a)}><span className="dash-context-icon"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={paths[a.kind]}/></svg></span><span className="dash-context-copy"><strong>{a.title}</strong><span className="dash-muted">{a.detail}</span></span><span aria-hidden="true">›</span></button>)}</div><dialog ref={dialog} className="dash-header-dialog" aria-labelledby="dash-context-title"><div className="dash-stack"><h2 id="dash-context-title">{selected?.title}</h2><p>{selected?.detail}</p><p className="dash-muted">Action de démonstration uniquement. Aucun accès aux données réelles ni modification.</p><DashboardButton onClick={()=>dialog.current?.close()}>Fermer</DashboardButton></div></dialog></DashboardPanel>
}
