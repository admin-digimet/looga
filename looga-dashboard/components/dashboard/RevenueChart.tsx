'use client'

import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from 'recharts'
import type { RevenueByEvent } from '@/types'
import {eventDateLabel} from '@/lib/dashboard/revenue-date'

export type DatedRevenue = RevenueByEvent & {event_date?:string;previous?:number;unit?:string}
interface RevenueChartProps {
  data: DatedRevenue[]
}

function formatPrice(value: number) {
  return new Intl.NumberFormat('fr-FR',{maximumFractionDigits:20}).format(value)
}

export default function RevenueChart({ data }: RevenueChartProps) {
  if (!data || data.length === 0) {
    return (
      <div className="flex items-center justify-center h-48 text-base-content/40 text-sm">
        Aucune donnée de revenus disponible
      </div>
    )
  }

  const chartData = data.map((d) => ({
    eventId: d.event_id,
    name: d.title.length > 12 ? d.title.slice(0, 12) + '…' : d.title,
    fullName: d.title,
    date: d.unit?"":eventDateLabel(d.event_date),
    revenue: d.revenue, previous:d.previous,
    billets: d.tickets_sold,
  }))

  const axisWidth=Math.max(44,formatPrice(Math.max(...data.flatMap(d=>[Math.abs(d.revenue),Math.abs(d.previous??0)]))*1.25).length*7+8)
  const minimumWidth=0
  return (
    <div className="dash-revenue-scroll" style={{maxWidth:'100%',overflowX:'auto'}} tabIndex={0} role="region" aria-label="Performance des ventes">
    <div style={{minWidth:minimumWidth}}>
    <ResponsiveContainer width="100%" height={220}>
      <LineChart data={chartData} margin={{ top: 4, right: 4, left: 0, bottom: 4 }}>
        <CartesianGrid strokeDasharray="3 3" stroke="rgba(0,0,0,0.06)" />
        <XAxis
          dataKey="eventId"
          allowDuplicatedCategory={false}
          interval="preserveStartEnd" minTickGap={32} padding={{left:18,right:24}}
          height={48}
          tick={(props:any)=>{const {x,y,payload}=props;const row=chartData.find(d=>d.eventId===payload?.value);if(!row)return <g/>;return <g transform={`translate(${x},${y})`}><text data-revenue-category={row.eventId} textAnchor="middle" fill="rgba(26,26,26,0.7)" fontSize={10}><tspan x="0" dy="10">{row.name}</tspan><tspan x="0" dy="12" fontSize={9}>{row.date}</tspan></text></g>}}
          axisLine={false}
          tickLine={false}
        />
        <YAxis
          allowDecimals={false} domain={[(min:number)=>Math.min(0,min),(max:number)=>Math.max(1,max)]} tickFormatter={formatPrice}
          tick={(props)=>{const {x,y,payload}=props;const value=Number(payload?.value);if(!Number.isFinite(value))return <g/>;return <text x={x} y={y} dy="0.32em" textAnchor="end" fontSize={11} fill="rgba(26,26,26,0.5)" data-revenue-axis-tick={value}>{formatPrice(value)}</text>}}
          axisLine={false}
          tickLine={false}
          width={axisWidth}
        />
        <Tooltip
          labelFormatter={(label,payload)=>{const row=chartData.find(d=>d.eventId===label)??payload?.[0]?.payload;return row?row.fullName+(row.date?' · '+row.date:''):label}}
          formatter={(value,key) => [`${new Intl.NumberFormat('fr-FR').format(Number(value))} ${data[0]?.unit??'FCFA'}`, key==='previous'?'Précédente':'Sélection']}
          contentStyle={{
            background: '#EDEAE4',
            border: '1px solid #D8D5CE',
            borderRadius: '12px',
            fontSize: '12px',
            maxWidth: 'min(230px, 70vw)',
            whiteSpace: 'normal',
            overflowWrap: 'anywhere',
          }}
        />
        {data[0]?.previous!==undefined&&<Line isAnimationActive={false} dataKey="previous" stroke="#7051AB" strokeDasharray="5 5" strokeWidth={2} dot={false}/>}
        <Line isAnimationActive={false} dataKey="revenue" stroke="#FF5C1A" strokeWidth={3} dot={data.length<10?{r:3}:false}/>
      </LineChart>
    </ResponsiveContainer>
    </div>
    </div>
  )
}
