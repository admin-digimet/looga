'use client'
import { useRef,useState } from 'react'
import type { DashboardAlert } from '@/lib/dashboard/alerts'
import { alertCopy } from './DashboardEditorial'
import { DashboardPanel,DashboardButton } from './DashboardUI'
const labels={urgent:'Urgent',warning:'Attention',suggestion:'Suggestion'} as const
export function AlertList({alerts,onAction}:{alerts:readonly DashboardAlert[];onAction:(a:DashboardAlert)=>void}){
 return <div className="dash-alert-list">{alerts.map(a=>{const copy=alertCopy(a);return <div key={a.id} className="dash-alert-item" data-priority={a.priority}><span className="dash-alert-level">{labels[a.priority]}</span><strong>{copy.title}</strong><p>{copy.detail}</p><DashboardButton variant="ghost" onClick={()=>onAction(a)}>{copy.action} <span aria-hidden="true">→</span></DashboardButton></div>})}</div>
}
export function DashboardAlerts({alerts}:{alerts:readonly DashboardAlert[]}){
 const dialog=useRef<HTMLDialogElement>(null)
 const [selected,setSelected]=useState<DashboardAlert|null>(null)
 if(!alerts.length)return null
 return <DashboardPanel><h2>Actions prioritaires</h2><AlertList alerts={alerts} onAction={a=>{setSelected(a);dialog.current?.showModal()}}/><dialog ref={dialog} className="dash-header-dialog" aria-labelledby="dash-alert-action-title"><div className="dash-stack"><h2 id="dash-alert-action-title">{selected?alertCopy(selected).action:''}</h2><p>{selected?alertCopy(selected).detail:''}</p><p className="dash-muted">Aperçu uniquement. Aucune donnée réelle n’est modifiée.</p><DashboardButton onClick={()=>dialog.current?.close()}>Fermer</DashboardButton></div></dialog></DashboardPanel>
}
