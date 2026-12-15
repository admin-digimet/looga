'use client'

import { useEffect, useState, useCallback } from 'react'
import { Search, Wallet } from 'lucide-react'
import { getAdminPayouts } from '@/lib/api/admin'
import type { PayoutRequest, PayoutStatus } from '@/lib/api/admin'
import { PaymentMethodIcon } from '@/components/PaymentMethodIcon'
import Pagination from '@/components/Pagination'
import { ExportCsvButton } from '@/components/ExportCsvButton'
import { csvDate, type CsvColumn } from '@/lib/csv'
import { COMMISSION_RATE, commissionFor, netAfterCommission } from '@/lib/finance'

const PAGE_SIZE = 20

const STATUS_LABEL: Record<PayoutStatus, string> = {
  pending: 'En attente',
  approved: 'Approuvée',
  paid: 'Payée',
  rejected: 'Rejetée',
}

const STATUS_BADGE: Record<PayoutStatus, string> = {
  pending: 'badge-warning',
  approved: 'badge-info',
  paid: 'badge-success',
  rejected: 'badge-error',
}

const METHOD_LABEL: Record<string, string> = {
  mtn_momo: 'MTN MoMo',
  orange_money: 'Orange Money',
  wave: 'Wave',
  bank_transfer: 'Virement bancaire',
}

function formatFCFA(amount: number) {
  return new Intl.NumberFormat('fr-FR').format(amount) + ' FCFA'
}

function formatDate(dateStr: string) {
  return new Date(dateStr).toLocaleDateString('fr-FR', { day: '2-digit', month: 'short', year: 'numeric' })
}

const PAYOUT_COLUMNS: CsvColumn<PayoutRequest>[] = [
  { header: 'Organisateur', value: (p) => p.organizer_name ?? '' },
  { header: 'Montant (FCFA)', value: (p) => p.amount },
  { header: 'Commission (FCFA)', value: (p) => commissionFor(p.amount) },
  { header: 'Net à verser (FCFA)', value: (p) => netAfterCommission(p.amount) },
  { header: 'Méthode', value: (p) => METHOD_LABEL[p.method] ?? p.method },
  { header: 'Statut', value: (p) => STATUS_LABEL[p.status] ?? p.status },
  { header: 'Demandé le', value: (p) => csvDate(p.created_at) },
  { header: 'Payé le', value: (p) => csvDate(p.paid_at) },
]

export function PayoutsTable() {
  const [payouts, setPayouts] = useState<PayoutRequest[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [statusFilter, setStatusFilter] = useState('all')
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(1)

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const data = await getAdminPayouts({ status: statusFilter, search: search.trim() || undefined })
      setPayouts(data)
      setError(null)
    } catch (e) {
      setError((e as Error).message ?? 'Erreur')
    } finally {
      setLoading(false)
    }
  }, [statusFilter, search])

  useEffect(() => {
    const t = setTimeout(load, 200)
    return () => clearTimeout(t)
  }, [load])

  return (
    <>
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-base-content/40" />
          <input
            type="text"
            className="input input-bordered bg-base-100 w-full pl-9 text-sm"
            placeholder="Rechercher un organisateur..."
            value={search}
            onChange={(e) => { setSearch(e.target.value); setPage(1) }}
          />
        </div>
        <select
          className="select select-bordered bg-base-100 text-sm w-full sm:w-48"
          value={statusFilter}
          onChange={(e) => { setStatusFilter(e.target.value); setPage(1) }}
        >
          <option value="all">Tous les statuts</option>
          <option value="pending">En attente</option>
          <option value="approved">Approuvées</option>
          <option value="paid">Payées</option>
          <option value="rejected">Rejetées</option>
        </select>
        <ExportCsvButton<PayoutRequest>
          filename="reversements"
          columns={PAYOUT_COLUMNS}
          getRows={() => getAdminPayouts({ status: statusFilter, search: search.trim() || undefined })}
        />
      </div>

      {error && (
        <div className="alert alert-error py-2 text-sm">
          <span>{error}</span>
        </div>
      )}

      <div className="card bg-base-200 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="table table-zebra text-sm">
            <thead>
              <tr className="text-base-content/60 text-xs uppercase">
                <th>Organisateur</th>
                <th>Montant</th>
                <th>Commission (8%)</th>
                <th>Net à verser</th>
                <th>Méthode</th>
                <th>Coordonnées</th>
                <th>Statut</th>
                <th>Demandé le</th>
                <th className="text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading && (
                <tr>
                  <td colSpan={9} className="text-center py-10">
                    <span className="loading loading-spinner loading-md" />
                  </td>
                </tr>
              )}
              {!loading && payouts.length === 0 && (
                <tr>
                  <td colSpan={9} className="text-center py-10 text-base-content/40">
                    Aucune demande de payout
                  </td>
                </tr>
              )}
              {payouts.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE).map((p) => {
                return (
                  <tr key={p.id}>
                    <td>
                      <div className="flex items-center gap-3">
                        <div className="bg-secondary/10 text-secondary p-2 rounded-lg">
                          <Wallet size={14} />
                        </div>
                        <p className="font-medium">{p.organizer_name ?? '—'}</p>
                      </div>
                    </td>
                    <td className="font-bold">{formatFCFA(p.amount)}</td>
                    <td className="text-warning whitespace-nowrap">− {formatFCFA(commissionFor(p.amount))}</td>
                    <td className="font-bold text-success whitespace-nowrap">{formatFCFA(netAfterCommission(p.amount))}</td>
                    <td>
                      <div className="flex items-center gap-2">
                        <PaymentMethodIcon method={p.method} size="sm" />
                        <span>{METHOD_LABEL[p.method] ?? p.method}</span>
                      </div>
                    </td>
                    <td className="text-xs text-base-content/60">
                      {p.phone_number || (p.bank_details ? 'Voir détails' : '—')}
                    </td>
                    <td>
                      <span className={`badge badge-sm ${STATUS_BADGE[p.status]}`}>
                        {STATUS_LABEL[p.status]}
                      </span>
                    </td>
                    <td className="text-base-content/50 whitespace-nowrap">{formatDate(p.created_at)}</td>
                    <td>
                      <span className="text-xs">Lecture seule</span>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </div>

      <div className="flex items-center justify-between px-1">
        <p className="text-xs text-base-content/40">{payouts.length} demande{payouts.length > 1 ? 's' : ''}</p>
        <Pagination page={page} totalPages={Math.max(1, Math.ceil(payouts.length / PAGE_SIZE))} onPageChange={setPage} />
      </div>

    </>
  )
}
