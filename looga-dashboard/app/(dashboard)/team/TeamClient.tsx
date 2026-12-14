'use client'

import { useState, useEffect, useCallback, useRef } from 'react'
import Link from 'next/link'
import type { StaffAccount } from '@/types'
import Pagination from '@/components/Pagination'

const PAGE_SIZE = 20

function AddScannerModal({ onClose, onSuccess }: { onClose: () => void; onSuccess: () => void }) {
  const [form, setForm] = useState({ name: '', email: '', password: '' })
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError(null)
    setLoading(true)

    try {
      const res = await fetch('/api/team', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      })
      const data = await res.json()

      if (!res.ok) {
        setError(data.error ?? 'Une erreur est survenue.')
        setLoading(false)
        return
      }

      onSuccess()
      onClose()
    } catch {
      setError('Création non confirmée. Actualise la liste avant de réessayer.')
      setLoading(false)
    }
  }

  return (
    <dialog className="modal modal-open lt-modal" aria-labelledby="lt-modal-title">
      <div className="modal-box lt-modal-box">
        <h3 id="lt-modal-title" className="font-heading font-bold text-lg mb-4">
          Ajouter un agent
        </h3>
        <p className="lt-muted">
          Crée un compte de contrôle pour Looga Scan. L’adresse est confirmée administrativement, sans
          vérification par son titulaire.
        </p>

        {error && (
          <div className="alert alert-error text-sm mb-4">
            <svg
              xmlns="http://www.w3.org/2000/svg"
              className="h-4 w-4 shrink-0"
              viewBox="0 0 20 20"
              fill="currentColor"
            >
              <path
                fillRule="evenodd"
                d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z"
                clipRule="evenodd"
              />
            </svg>
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="flex flex-col gap-3">
          <label className="form-control">
            <div className="label">
              <span className="label-text font-medium">Nom complet</span>
            </div>
            <input
              type="text"
              placeholder="Koffi Scanner"
              className="input input-bordered"
              value={form.name}
              onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
              required
            />
          </label>
          <label className="form-control">
            <div className="label">
              <span className="label-text font-medium">Email</span>
            </div>
            <input
              type="email"
              placeholder="scanner@looga.ci"
              className="input input-bordered"
              value={form.email}
              onChange={(e) => setForm((p) => ({ ...p, email: e.target.value }))}
              required
            />
          </label>
          <label className="form-control">
            <div className="label">
              <span className="label-text font-medium">Mot de passe temporaire</span>
            </div>
            <input
              type="password"
              placeholder="Min. 8 caractères"
              className="input input-bordered"
              value={form.password}
              onChange={(e) => setForm((p) => ({ ...p, password: e.target.value }))}
              minLength={8}
              required
            />
          </label>

          <div className="modal-action mt-2">
            <button type="button" className="btn btn-ghost" onClick={onClose}>
              Annuler
            </button>
            <button type="submit" className="btn btn-primary lt-primary" disabled={loading}>
              {loading ? <span className="loading loading-spinner loading-sm" /> : 'Créer le compte'}
            </button>
          </div>
        </form>
      </div>
      <div className="modal-backdrop" onClick={onClose} />
    </dialog>
  )
}

export default function TeamClient() {
  const [staff, setStaff] = useState<StaffAccount[]>([])
  const [loading, setLoading] = useState(true)
  const [showModal, setShowModal] = useState(false)
  const [toggleError, setToggleError] = useState<string | null>(null)
  const [toggling, setToggling] = useState<string | null>(null)
  const [page, setPage] = useState(1)
  const [query, setQuery] = useState('')
  const [status, setStatus] = useState<'all' | 'active' | 'inactive'>('all')

  const [loadError, setLoadError] = useState(false)
  const [selected, setSelected] = useState<StaffAccount | null>(null)
  const dialog = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    if (selected) dialog.current?.showModal()
  }, [selected])

  // The native close event can arrive after the next keyboard activation.
  function closeConfirmation() {
    dialog.current?.close()
    setSelected(null)
  }

  const fetchStaff = useCallback(async () => {
    setLoading(true)
    try {
      const res = await fetch('/api/team', { cache: 'no-store' })
      const data = await res.json()
      if (
        !res.ok ||
        !Array.isArray(data) ||
        data.some((m) => !m?.id || typeof m.name !== 'string' || typeof m.is_active !== 'boolean')
      )
        throw Error()
      setStaff(data)
      setLoadError(false)
    } catch {
      setLoadError(true)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    fetchStaff()
  }, [fetchStaff])

  async function toggleActive(id: string, currentValue: boolean, version?:number) {
    setToggling(id)
    setToggleError(null)
    try {
      const res = await fetch(`/api/team/${id}`, {
        method: 'PATCH',
        headers: { 'Idempotency-Key':crypto.randomUUID(), 'If-Match':String(version), 'Content-Type': 'application/json' },
        body: JSON.stringify({ is_active: !currentValue }),
      })
      if (!res.ok) {
        const data = await res.json().catch(() => ({}))
        if (res.status === 409) void fetchStaff()
        setToggleError(data.error ?? 'Impossible de modifier le statut.')
        return
      }
      fetchStaff()
    } catch {
      setToggleError('Erreur réseau. Réessaie dans un instant.')
    } finally {
      setToggling(null)
    }
  }

  const normalize = (value: string) =>
    value
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .trim()
  const activeCount = staff.filter((member) => member.is_active).length
  const filtered = staff.filter(
    (member) =>
      normalize(member.name).includes(normalize(query)) &&
      (status === 'all' || member.is_active === (status === 'active')),
  )
  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE))
  const currentPage = Math.min(page, totalPages)
  const rows = filtered.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE)
  const reset = () => {
    setQuery('')
    setStatus('all')
    setPage(1)
  }
  return (
    <section className="live-team" aria-label="Gestion de Mon équipe">
      <div className="lt-hero">
        <div>
          <span>LOOGA PRO</span>
          <h2>Mon équipe</h2>
          <p>Gère tes agents et leurs accès à Looga Scan.</p>
        </div>
        <button className="lt-primary" type="button" onClick={() => setShowModal(true)}>
          + Ajouter un agent
        </button>
      </div>
      <div className="lt-kpis" aria-label="Synthèse des comptes chargés">
        {(
          [
            ['Total agents', staff.length, 'Tous les comptes chargés', 'all'],
            ['Agents actifs', activeCount, 'Comptes actifs', 'active'],
            ['Agents inactifs', staff.length - activeCount, 'Comptes inactifs', 'inactive'],
          ] as const
        ).map(([label, value, description, key]) => (
          <button
            type="button"
            key={key}
            className="lt-card lt-kpi"
            aria-pressed={status === key}
            onClick={() => {
              setStatus(key)
              setPage(1)
            }}
          >
            <span>{label}</span>
            <strong>{loading || loadError ? '—' : value}</strong>
            <small>{description}</small>
          </button>
        ))}
      </div>
      {toggleError && (
        <div role="alert" className="lt-error">
          <span>{toggleError}</span>
          <button
            type="button"
            className="lt-button"
            aria-label="Fermer le message"
            onClick={() => setToggleError(null)}
          >
            ×
          </button>
        </div>
      )}
      <section className="lt-card lt-list">
        <div className="lt-between">
          <div>
            <h3>Agents</h3>
            <p className="lt-muted">Comptes de contrôle de ton organisation</p>
          </div>
          <span className="lt-muted">
            {loading ? 'Chargement…' : loadError ? 'Indisponible' : filtered.length + ' agent(s)'}
          </span>
        </div>
        <div className="lt-filters">
          <label>
            <span>Rechercher un agent</span>
            <input
              value={query}
              onChange={(e) => {
                setQuery(e.target.value)
                setPage(1)
              }}
              placeholder="Nom de l’agent"
            />
          </label>
          <label>
            <span>Statut</span>
            <select
              value={status}
              onChange={(e) => {
                setStatus(e.target.value as typeof status)
                setPage(1)
              }}
            >
              <option value="all">Tous</option>
              <option value="active">Actifs</option>
              <option value="inactive">Inactifs</option>
            </select>
          </label>
          <button type="button" className="lt-reset" onClick={reset}>
            ↶ Réinitialiser
          </button>
        </div>
        {loading ? (
          <div role="status" className="lt-empty">
            <span className="loading loading-spinner" aria-hidden="true" /> Chargement de ton équipe…
          </div>
        ) : loadError ? (
          <div role="alert" className="lt-error">
            Liste indisponible.{' '}
            <button type="button" className="lt-button" onClick={fetchStaff}>
              Réessayer
            </button>
          </div>
        ) : staff.length === 0 ? (
          <div className="lt-empty">
            <h3>Aucun agent</h3>
            <p>Crée des comptes pour ton équipe afin de contrôler les billets avec Looga Scan.</p>
            <button className="lt-primary" type="button" onClick={() => setShowModal(true)}>
              Ajouter un agent
            </button>
          </div>
        ) : rows.length === 0 ? (
          <div className="lt-empty">
            <h3>Aucun résultat</h3>
            <button className="lt-reset" onClick={reset}>
              Effacer les filtres
            </button>
          </div>
        ) : (
          <div className="lt-agents">
            <div className="lt-agent-head" aria-hidden="true">
              <span>Agent</span>
              <span>Date de création</span>
              <span>Statut</span>
              <span>Actions</span>
            </div>
            {rows.map((member) => {
              const initials = member.name
                .split(' ')
                .map((n) => n[0])
                .join('')
                .toUpperCase()
                .slice(0, 2)
              return (
                <article className="lt-agent" key={member.id}>
                  <div className="lt-person">
                    <span className="lt-avatar" aria-hidden="true">
                      {initials}
                    </span>
                    <div>
                      <Link className="lt-name" href={`/team/${member.id}`}>
                        {member.name}
                      </Link>
                      <small>Agent de contrôle</small>
                    </div>
                  </div>
                  <div className="lt-date">
                    <small>Créé le</small>
                    {new Date(member.created_at).toLocaleDateString('fr-FR')}
                  </div>
                  <span className={`lt-status ${member.is_active ? 'lt-active' : ''}`}>
                    {member.is_active ? 'Actif' : 'Inactif'}
                  </span>
                  <div className="lt-actions">
                    <Link
                      href={`/team/${member.id}`}
                      className="lt-button"
                      aria-label={'Voir ' + member.name}
                    >
                      Voir
                    </Link>
                    <button
                      type="button"
                      className={`lt-button ${member.is_active ? 'lt-danger' : 'lt-enable'}`}
                      onClick={() => setSelected(member)}
                      disabled={!!toggling}
                    >
                      {toggling === member.id ? 'En cours…' : member.is_active ? 'Désactiver' : 'Activer'}
                    </button>
                  </div>
                </article>
              )
            })}
          </div>
        )}
        <div className="lt-pagination">
          {!loadError && !loading && (
            <Pagination page={currentPage} totalPages={totalPages} onPageChange={setPage} />
          )}
        </div>
      </section>
      <dialog
        ref={dialog}
        className="lt-confirm"
        aria-labelledby="lt-confirm-title"
        onCancel={(event) => {
          event.preventDefault()
          closeConfirmation()
        }}
      >
        {selected && (
          <form method="dialog">
            <h3 id="lt-confirm-title">
              {selected.is_active ? 'Désactiver' : 'Réactiver'} {selected.name} ?
            </h3>
            <p>
              {selected.is_active
                ? 'Le compte et les affectations seront conservés. Le scan en ligne sera bloqué.'
                : 'Vérifie les événements sur la fiche de l’agent. Une affectation enregistrée bloque la réactivation.'}
            </p>
            <div className="lt-actions">
              <button className="lt-button" type="button" onClick={closeConfirmation}>
                Annuler
              </button>
              <button
                type="button"
                className="lt-primary"
                onClick={() => {
                  closeConfirmation()
                  void toggleActive(selected.id, selected.is_active,selected.authorization_version)
                }}
              >
                Confirmer {selected.is_active ? 'la désactivation' : 'la réactivation'}
              </button>
            </div>
          </form>
        )}
      </dialog>
      {showModal && <AddScannerModal onClose={() => setShowModal(false)} onSuccess={fetchStaff} />}
    </section>
  )
}
