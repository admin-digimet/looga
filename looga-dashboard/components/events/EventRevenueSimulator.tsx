'use client'

import { useState } from 'react'
import type { CreateTicketTypePayload } from '@/types'

const ORGANIZER_RATE = 0.08
const BUYER_RATE = 0.02
const money = (n: number) => n.toLocaleString('fr-FR', { maximumFractionDigits: 0 }) + ' FCFA'

export default function EventRevenueSimulator({ tickets }: { tickets: CreateTicketTypePayload[] }) {
  const [occupancy, setOccupancy] = useState(100)
  const rows = tickets.map((t, i) => {
    const valid = Number.isSafeInteger(t.price) && t.price >= 0 && Number.isSafeInteger(t.stock_total) && t.stock_total > 0
    const quantity = valid ? Math.floor(t.stock_total * occupancy / 100) : 0
    const gross = valid ? t.price * quantity : 0
    const organizerFee = valid ? Math.round(t.price * ORGANIZER_RATE) * quantity : 0
    const buyerFee = valid ? Math.round(t.price * BUYER_RATE) * quantity : 0
    return { name: t.name.trim() || 'Billet ' + (i + 1), valid, quantity, gross, organizerFee, buyerFee, net: gross - organizerFee, paid: gross + buyerFee }
  })
  const totals = rows.reduce((a,r) => ({ quantity: a.quantity+r.quantity, gross: a.gross+r.gross, organizerFee: a.organizerFee+r.organizerFee, buyerFee: a.buyerFee+r.buyerFee, net: a.net+r.net, paid: a.paid+r.paid }), {quantity:0,gross:0,organizerFee:0,buyerFee:0,net:0,paid:0})
  const valid = rows.every(r => r.valid) && Object.values(totals).every(Number.isSafeInteger)
  return <section id="studio-revenue" className="card bg-base-200 border border-base-300">
    <div className="card-body gap-4">
      <h2 className="font-heading font-bold text-lg">Revenus et commissions</h2>
      <p className="text-sm text-[#57534E]">Estime tes recettes à partir des tarifs et quantités de ta billetterie.</p>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="rounded-lg bg-[#FFF0E8] p-3"><p className="text-xs text-[#57534E]">Commission organisateur</p><p className="text-2xl font-bold text-[#B93808]">8 %</p><p className="text-xs">Déduite du prix du billet.</p></div>
        <div className="rounded-lg bg-[#F4F3EF] p-3"><p className="text-xs text-[#57534E]">Frais acheteur</p><p className="text-2xl font-bold">2 %</p><p className="text-xs">Ajoutés au prix du billet.</p></div>
      </div>
      <label className="flex flex-col gap-2"><span className="font-semibold">Taux de remplissage simulé : {occupancy} %</span><input type="range" min={0} max={100} step={1} value={occupancy} onChange={e => setOccupancy(Number(e.target.value))} className="range range-primary w-full" /></label>
      <div className="flex flex-wrap gap-2">{[25,50,75,100].map(n => <button type="button" key={n} aria-pressed={occupancy===n} className={'btn btn-sm '+(occupancy===n?'btn-primary':'btn-outline')} onClick={() => setOccupancy(n)}>{n} %</button>)}</div>
      {!valid ? <p role="alert" className="text-sm text-error">Corrige les tarifs ou les quantités de la billetterie pour obtenir une estimation fiable.</p> : <>
        <div className="rounded-xl bg-[#181818] text-white p-4">
          <p className="text-sm text-white/80">Revenu organisateur estimé</p>
          <p className="text-3xl font-bold break-words" aria-live="polite">{money(totals.net)}</p>
          <p className="text-xs text-white/80 mt-1">{totals.quantity.toLocaleString('fr-FR')} billets simulés · avant autres charges</p>
        </div>
        <dl className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {[
            ['Recettes brutes des billets', totals.gross],
            ['Commission organisateur (8 %)', totals.organizerFee],
            ['Frais acheteur (2 %)', totals.buyerFee],
            ['Total payé par les acheteurs', totals.paid],
            ['Commissions Looga estimées', totals.organizerFee+totals.buyerFee],
          ].map(([label,value]) => <div key={label} className="rounded-lg border border-[#E4E1DC] p-3"><dt className="text-xs text-[#57534E]">{label}</dt><dd className="font-semibold break-words">{money(Number(value))}</dd></div>)}
        </dl>
        <div className="overflow-x-auto"><table className="table table-sm"><thead><tr><th>Catégorie</th><th>Vendus</th><th>Brut</th><th>Net organisateur</th></tr></thead><tbody>{rows.map((r,i) => <tr key={i}><td>{r.name}</td><td>{r.quantity.toLocaleString('fr-FR')}</td><td>{money(r.gross)}</td><td>{money(r.net)}</td></tr>)}</tbody></table></div>
      </>}
      <p className="text-xs text-[#57534E]">Simulation indicative : taux identique par catégorie, quantités arrondies à l’entier inférieur, frais arrondis au FCFA par billet. Aucun frais sur les billets gratuits. Hors coûts de paiement, taxes éventuelles, remboursements et dépenses de l’événement. Le calcul réel du paiement n’est pas modifié.</p>
    </div>
  </section>
}
