'use client'

import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from 'recharts'
import type { RevenueByEvent } from '@/types'

export type DatedRevenue = RevenueByEvent & {event_date?:string}
interface RevenueChartProps {
  data: DatedRevenue[]
}
export function eventDateLabel(date?:string){
 if(!date||!/^\d{4}-\d{2}-\d{2}$/.test(date))return 'Date indisponible'
 const parsed=new Date(date+'T00:00:00Z');return Number.isNaN(parsed.getTime())?'Date indisponible':new Intl.DateTimeFormat('fr-FR',{day:'numeric',month:'short',year:'numeric',timeZone:'Africa/Abidjan'}).format(parsed)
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
    name: d.title.length > 12 ? d.title.slice(0, 12) + '…' : d.title,
    fullName: d.title,
    date: eventDateLabel(d.event_date),
    revenue: d.revenue,
    billets: d.tickets_sold,
  }))

  return (
    <ResponsiveContainer width="100%" height={220}>
      <BarChart data={chartData} margin={{ top: 4, right: 4, left: 0, bottom: 4 }}>
        <CartesianGrid strokeDasharray="3 3" stroke="rgba(0,0,0,0.06)" />
        <XAxis
          dataKey="name"
          interval={0}
          height={48}
          tick={(props:any)=>{const {x,y,index}=props;const row=chartData[index];if(!row)return <g/>;return <g transform={`translate(${x},${y})`}><text textAnchor="middle" fill="rgba(26,26,26,0.7)" fontSize={10}><tspan x="0" dy="10">{row.name}</tspan><tspan x="0" dy="12" fontSize={9}>{row.date}</tspan></text></g>}}
          axisLine={false}
          tickLine={false}
        />
        <YAxis
          tickFormatter={formatPrice}
          tick={(props)=>{const {x,y,payload}=props;const value=Number(payload?.value);if(!Number.isFinite(value))return <g/>;return <text x={x} y={y} dy="0.32em" textAnchor="end" fontSize={11} fill="rgba(26,26,26,0.5)" data-revenue-axis-tick={value}>{formatPrice(value)}</text>}}
          axisLine={false}
          tickLine={false}
          width={Math.max(44,formatPrice(Math.max(...data.map(d=>d.revenue))*1.25).length*7+8)}
        />
        <Tooltip
          labelFormatter={(_label,payload)=>{const row=payload?.[0]?.payload;return row?row.fullName+' · '+row.date:_label}}
          formatter={(value) => [`${new Intl.NumberFormat('fr-FR').format(Number(value))} FCFA`, 'Revenus']}
          contentStyle={{
            background: '#EDEAE4',
            border: '1px solid #D8D5CE',
            borderRadius: '12px',
            fontSize: '12px',
          }}
        />
        <Bar dataKey="revenue" fill="#FF5C1A" radius={[6, 6, 0, 0]} maxBarSize={48} />
      </BarChart>
    </ResponsiveContainer>
  )
}
