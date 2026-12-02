'use client'
import { useState, useMemo } from 'react'
import { ResponsiveContainer, ComposedChart, Bar, Line, XAxis, YAxis, CartesianGrid, Tooltip } from 'recharts'
import type { DashboardPeriod, DashboardSnapshot } from '@/lib/dashboard/model'
import { dashboardSeries, type ChartMetric } from '@/lib/dashboard/series'
import { DashboardPanel } from './DashboardUI'
const choices: {id:ChartMetric;label:string}[]=[{id:'net',label:'Revenus nets'},{id:'gross',label:'Chiffre d’affaires'},{id:'paidTickets',label:'Billets payants'}]
const date=new Intl.DateTimeFormat('fr-FR',{day:'numeric',month:'short',year:'2-digit',timeZone:'Africa/Abidjan'})
const number=new Intl.NumberFormat('fr-FR')
const compact=new Intl.NumberFormat('fr-FR',{notation:'compact',maximumFractionDigits:1})
function range(a:number,z:number){return date.format(a)+' – '+date.format(z-1)}
export default function DashboardPerformanceChart({snapshot,period}:{snapshot:DashboardSnapshot;period:DashboardPeriod}){
 const [metric,setMetric]=useState<ChartMetric>('net')
 const [showPrevious,setShowPrevious]=useState(true)
 const series=useMemo(()=>dashboardSeries(snapshot,period,metric),[snapshot,period,metric])
 const comparison=series.hasComparison&&showPrevious
 const label=choices.find(m=>m.id===metric)?.label??''
 const format=(v:number)=>number.format(v)+(metric==='paidTickets'?' billets':' FCFA')
 const rows=series.points.map(p=>({...p,label:date.format(p.start),range:range(p.start,p.end),previousRange:p.previousStart!==null&&p.previousEnd!==null?range(p.previousStart,p.previousEnd):''}))
 const visible=rows.some(p=>p.current!==0||(comparison&&p.previous!==null&&p.previous!==0))
 return <DashboardPanel>
  <h2>Performance des ventes</h2>
  <div className="dash-period-controls dash-chart-segmented" role="group" aria-label="Indicateur du graphique">{choices.map(m=><button type="button" key={m.id} className="dash-period-button" aria-label={m.label} aria-pressed={metric===m.id} onClick={()=>setMetric(m.id)}>{m.id==='net'?'Net':m.id==='gross'?'Brut':'Billets'}</button>)}</div>
  {series.hasComparison&&<label className="dash-chart-toggle"><input type="checkbox" checked={showPrevious} onChange={e=>setShowPrevious(e.target.checked)}/> Comparer à la période précédente</label>}
  <p className="dash-muted dash-kpi-caption">{series.bucketDays<=1.01?'Par jour':series.bucketDays<=8?'Par intervalle proche d’une semaine':'Intervalles de '+Math.max(1,Math.round(series.bucketDays))+' jours'} · {label}</p>
  {!visible?<div className="dash-chart-space" role="status"><p className="dash-muted">Aucune valeur pour cet indicateur sur les périodes affichées.</p></div>:<div className="dash-performance-chart">
   <ResponsiveContainer width="100%" height="100%" minWidth={0}>
    <ComposedChart data={rows} margin={{top:12,right:8,left:0,bottom:8}} accessibilityLayer>
     <CartesianGrid stroke="#E4E1DC" strokeDasharray="3 3" vertical={false}/>
     <XAxis dataKey="label" tick={{fontSize:10,fill:'#57534E'}} tickLine={false} axisLine={false} minTickGap={18}/>
     <YAxis tickFormatter={v=>compact.format(Number(v))} tick={{fontSize:11,fill:'#57534E'}} width={48} allowDecimals={false} axisLine={false} tickLine={false}/>
     <Tooltip content={({active,payload})=>{const p=payload?.[0]?.payload as typeof rows[number]|undefined;return active&&p?<div className="dash-chart-tooltip"><strong>{p.range}</strong><p>Période actuelle : {format(p.current)}</p>{comparison&&p.previous!==null&&<p>{p.previousRange} : {format(p.previous)}</p>}</div>:null}}/>
     <Bar dataKey="current" name="Période actuelle" fill="#FF5C1A" radius={[4,4,0,0]} maxBarSize={34} isAnimationActive={false}/>
     {comparison&&<Line dataKey="previous" name="Période précédente" stroke="#78716C" strokeWidth={2} strokeDasharray="5 4" dot={false} activeDot={{r:4}} isAnimationActive={false}/>}
    </ComposedChart>
   </ResponsiveContainer>
  </div>}
  <div className="dash-chart-legend"><span><i/> Période actuelle</span>{comparison&&<span><i className="dash-chart-previous"/> Période précédente</span>}</div>
  <details className="dash-chart-details"><summary>Voir les valeurs détaillées</summary><div className="dash-chart-table"><table><thead><tr><th>Période</th><th>Actuelle</th>{comparison&&<th>Précédente</th>}</tr></thead><tbody>{rows.map(p=><tr key={p.start}><td>{p.range}</td><td>{format(p.current)}</td>{comparison&&<td>{p.previousRange}<br/>{p.previous===null?'—':format(p.previous)}</td>}</tr>)}</tbody></table></div></details>
  <p className="dash-muted dash-kpi-caption">Ventes par date de confirmation, nettes des remboursements connus à la date de référence.</p>
 </DashboardPanel>
}
