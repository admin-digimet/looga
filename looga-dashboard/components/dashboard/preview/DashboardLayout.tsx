import type { ReactNode } from 'react'

export type DashboardSlot = 'alertSummary' | 'period' | 'finance' | 'commerce' | 'balance' | 'events' | 'chart' | 'alerts' | 'actions' | 'activity'
export type DashboardSlots = Record<DashboardSlot, ReactNode>

/** One mounted instance per slot. CSS changes layout, never duplicates state. */
export function DashboardLayout({ slots }: { slots: DashboardSlots }) {
 return <div className="dash-layout-container">
  <div className="dash-layout">
   {slots.alertSummary!=null&&<div className="dash-slot dash-slot-alert-summary">{slots.alertSummary}</div>}
   <div className="dash-slot dash-slot-period">{slots.period}</div>
   <div className="dash-slot dash-slot-finance">{slots.finance}</div>
   <div className="dash-slot dash-slot-commerce">{slots.commerce}</div>
   <div className="dash-slot dash-slot-balance">{slots.balance}</div>
   <div className="dash-slot dash-slot-events">{slots.events}</div>
   <div className="dash-slot dash-slot-chart">{slots.chart}</div>
   {slots.alerts!=null&&<div className="dash-slot dash-slot-alerts">{slots.alerts}</div>}
   {slots.actions!=null&&<div className="dash-slot dash-slot-actions">{slots.actions}</div>}
   <div className="dash-slot dash-slot-activity">{slots.activity}</div>
  </div>
 </div>
}
