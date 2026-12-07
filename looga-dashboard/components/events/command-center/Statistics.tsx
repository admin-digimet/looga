'use client'
import {useState} from 'react'
import type {CommandMetrics} from '@/lib/events/command-center/contracts'
import type {Lifecycle} from '@/lib/events/types'
import type {Dataset,DemoEvent} from '@/lib/events/types'
import {statisticsModel,type StatsPeriod} from '@/lib/events/statistics-model'
import {AreaChart,Area,BarChart,Bar,CartesianGrid,XAxis,YAxis,Tooltip,ResponsiveContainer,Legend} from 'recharts'
const fmt=new Intl.NumberFormat('fr-FR',{maximumFractionDigits:1})
const money=(n:number)=>fmt.format(n)+' FCFA'
const pct=(n:number|null)=>n===null?'Indisponible':fmt.format(n)+' %'
const short=(v:string)=>v.slice(8,10)+'/'+v.slice(5,7)
export default function EventStatistics({data,event,canonical,stateOverride,compactOverview=false}:{data:Dataset;event:DemoEvent;canonical?:CommandMetrics;stateOverride?:Lifecycle;compactOverview?:boolean}){
 const [period,setPeriod]=useState<StatsPeriod>('all'),[mode,setMode]=useState<'net'|'gross'>('net')
 const s=statisticsModel(data,event,period),state=stateOverride??s.state
 const m=canonical?{gross:canonical.gross,net:canonical.organizerNetEstimate,fee:canonical.organizerCommissionEstimate,reserved:canonical.places,capacity:canonical.capacity,fill:canonical.fillPercent,entered:canonical.admissions.admitted,admissionRate:canonical.admissions.ratePercent,types:canonical.categories.map(t=>({...t,reserved:t.places,fill:t.fillPercent,entered:t.admitted,net:t.organizerNetEstimate}))}:s.metrics
 const periodLabels:Record<StatsPeriod,string>={'7d':'7 jours','30d':'30 jours',all:'Tout'}
 return <div className="ep-statistics">
 <p>Statistiques de démonstration · données locales, non temps réel connecté.</p>
 {state==='cancelled'&&<p className="ep-command-warning">Historique avant annulation et remboursements. Les montants ne sont pas des sommes à verser.</p>}
 {state==='draft'&&<p className="ep-command-warning">Brouillon : les ventes et entrées apparaîtront après publication et réservations confirmées.</p>}
 {state==='unknown'&&<p className="ep-command-warning">Dates à vérifier. Seules les données enregistrées sont présentées.</p>}
 <div className="ep-list-heading"><h3>{compactOverview?"Analyse des ventes et entrées":"Bilan global"}</h3><div className="ep-revenue-switch" role="group" aria-label="Revenus"><button aria-pressed={mode==='gross'} onClick={()=>setMode('gross')}>Brut</button><button aria-pressed={mode==='net'} onClick={()=>setMode('net')}>Net</button></div></div>
 {!compactOverview&&<div className="ep-command-kpis">{[[mode==='net'?'Revenus nets estimés':'Ventes brutes',money(m[mode])],['Commission Looga (8 %)',money(m.fee)],['Places réservées',m.reserved+' / '+(m.capacity??'Indisponible')],['Remplissage',pct(m.fill)],['Entrées validées',m.entered],['Taux d’admission',pct(m.admissionRate)]].map(([label,value])=><div key={label}><span>{label}</span><strong>{value}</strong></div>)}</div>}
 {state==='unknown'?<p>Graphiques temporels indisponibles : dates à vérifier.</p>:<><div className="ep-list-heading"><h3>Évolution sur la période</h3><div className="ep-revenue-switch" role="group" aria-label="Période">{(Object.keys(periodLabels) as StatsPeriod[]).map(p=><button key={p} aria-pressed={period===p} onClick={()=>setPeriod(p)}>{periodLabels[p]}</button>)}</div></div>
 {s.limited&&<p>Historique graphique limité aux 3 660 derniers jours.</p>}
 <div className="ep-command-kpis"><div><span>Revenus sur la période</span><strong>{money(s.totals[mode])}</strong></div><div><span>Places réservées sur la période</span><strong>{s.totals.reserved}</strong></div><div><span>Entrées sur la période</span><strong>{s.totals.entered}</strong></div></div>
 <section className="ep-stat-chart"><h3>Évolution des ventes</h3>{s.totals.reserved===0?<p>Aucune réservation confirmée sur cette période.</p>:<div className="ep-chart-frame" role="img" aria-label="Revenus journaliers"><ResponsiveContainer width="100%" height={220}><AreaChart data={s.days}><CartesianGrid strokeDasharray="3 3" vertical={false}/><XAxis dataKey="day" tickFormatter={short} minTickGap={24}/><YAxis width={62} tickFormatter={v=>fmt.format(v)}/><Tooltip labelFormatter={v=>String(v)} formatter={v=>money(Number(v))}/><Area type="monotone" dataKey={mode} name={mode==='net'?'Net':'Brut'} stroke="#FF5C1A" fill="#FF5C1A" fillOpacity={0.16}/></AreaChart></ResponsiveContainer></div>}<p className="ep-card-note">Montants journaliers des réservations confirmées, hors frais acheteur.</p></section>
 <section className="ep-stat-chart"><h3>Réservations et entrées journalières</h3>{s.totals.reserved===0&&s.totals.entered===0?<p>Aucun mouvement sur cette période.</p>:<div className="ep-chart-frame" role="img" aria-label="Comparaison des réservations et des admissions journalières"><ResponsiveContainer width="100%" height={220}><BarChart data={s.days}><CartesianGrid strokeDasharray="3 3" vertical={false}/><XAxis dataKey="day" tickFormatter={short} minTickGap={24}/><YAxis allowDecimals={false} width={36}/><Tooltip/><Legend/><Bar dataKey="reserved" name="Places réservées" fill="#FF5C1A"/><Bar dataKey="entered" name="Entrées validées" fill="#16836D"/></BarChart></ResponsiveContainer></div>}<p className="ep-card-note">Les réservations et les entrées peuvent intervenir à des dates différentes.</p></section>
 </>}<section className="ep-stat-chart"><h3>Performance par catégorie · bilan global</h3>{m.types.length===0?<p>Aucune catégorie configurée.</p>:<div className="ep-ticket-categories">{m.types.map(t=><article className="ep-ticket-category" key={t.id}><strong>{t.name}</strong><div className="ep-list-heading"><span>Réservées / capacité</span><strong>{t.reserved} / {t.capacity??'Indisponible'}</strong></div><div className="ep-progress-label"><span>Remplissage</span><strong>{pct(t.fill)}</strong></div>{t.fill!==null&&<div className="ep-progress" role="progressbar" aria-label={'Remplissage '+t.name} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.min(100,Math.max(0,t.fill))}><span style={{width:Math.min(100,Math.max(0,t.fill))+'%'}}/></div>}<span>{money(t[mode])} · {t.entered} entrée(s)</span></article>)}</div>}</section>
 </div>
}
