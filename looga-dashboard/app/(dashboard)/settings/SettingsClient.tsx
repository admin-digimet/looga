'use client'
import { useEffect, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { SettingsNavigation } from '@/components/settings/SettingsNavigation'
import { organizationSections } from '@/lib/dashboard/settings'
import { CATEGORY_GROUPS } from '../../../../packages/event-ui/category-catalog'
import { CITIES, COUNTRY } from '../../../../packages/event-ui/city-catalog'
import {
  completion,
  fields,
  kinds,
  networks,
  states,
  type Profile,
} from '../../../../packages/event-ui/org07'
import { Verification, Preferences } from './Verification'
type Slot = 'cover' | 'logo'
type Change = { file?: File; crop: number }
function ImageField({
  slot,
  p,
  value,
  onChange,
}: {
  slot: Slot
  p: Profile
  value?: Change
  onChange: (v: Change) => void
}) {
  const [src, set] = useState('')
  const file = value?.file
  useEffect(() => {
    if (!file) return
    const url = URL.createObjectURL(file)
    set(url)
    return () => URL.revokeObjectURL(url)
  }, [file])
  const image = value ? (file ? src : null) : p[slot]
  const label = slot === 'cover' ? 'Image de couverture' : 'Logo'
  return (
    <section>
      <h3>{label}</h3>
      <div className={'visual ' + slot}>
        {image ? (
          <img
            src={image}
            alt={'Aperçu · ' + label}
            style={{ objectPosition: value?.crop + '% ' + value?.crop + '%' }}
          />
        ) : slot === 'logo' ? (
          p.name[0]
        ) : (
          'Ajouter une couverture'
        )}
      </div>
      <label>
        {image ? 'Changer' : 'Ajouter'} · {label}
        <input
          type="file"
          accept="image/jpeg,image/png,image/webp"
          onChange={(e) => {
            const f = e.target.files?.[0]
            if (!f) return
            e.target.value = ''
            onChange({ file: f, crop: 50 })
          }}
        />
      </label>
      {file && (
        <label>
          Recadrage
          <input
            type="range"
            value={value.crop}
            onChange={(e) => onChange({ file, crop: Number(e.target.value) })}
          />
        </label>
      )}
      {image && (
        <button type="button" onClick={() => onChange({ crop: 50 })}>
          Retirer · {label}
        </button>
      )}
    </section>
  )
}
export default function SettingsClient({
  initial,
  url,
  lab,
}: {
  initial: Profile
  url: string
  lab: boolean
}) {
  const router = useRouter(),
    dialog = useRef<HTMLDialogElement>(null),
    lock = useRef(false)
  const [saved, save] = useState(initial),
    [p, set] = useState(initial),
    [tab, select] = useState(0),
    [busy, wait] = useState(false),
    [legal, declare] = useState(false)
  const [media, change] = useState<Partial<Record<Slot, Change>>>({}),
    [error, fail] = useState(''),
    [ok, success] = useState(false)
  const rows = completion(saved),
    score = rows.filter((r) => r[1]).length * 20
  const dirty = JSON.stringify(saved) !== JSON.stringify(p) || !!Object.keys(media).length || legal
  useEffect(()=>{if(location.hash==='#notifications')select(5);else if(location.hash==='#verification')select(4)},[])
  const op = ['identity', 'brand', 'location', 'links'][tab]
  const valid = tab === 1 || !!fields(op, p)
  const state = saved.requests[0]?.state || 'none'
  const sensitive =
    tab === 0 &&
    (legal || saved.name !== p.name || saved.kind !== p.kind) &&
    ['verified', 'pending', 'more'].includes(state)
  const reset = (data = saved) => {
    set(data)
    change({})
    declare(false)
    success(false)
    fail('')
  }
  function navigate(n: number) {
    if (n !== tab && !busy && (!dirty || confirm('Abandonner les modifications non enregistrées ?'))) {
      reset()
      select(n)
    }
  }
  useEffect(() => {
    if (!dirty && !busy) return
    function guard(e: MouseEvent) {
      if (
        (e.target as Element).closest('a[href]:not([target="_blank"])') &&
        (lock.current || !confirm('Abandonner les modifications non enregistrées ?'))
      ) {
        e.preventDefault()
        e.stopPropagation()
      }
    }
    function unload(e: BeforeUnloadEvent) {
      e.preventDefault()
      e.returnValue = ''
    }
    document.addEventListener('click', guard, true)
    window.addEventListener('beforeunload', unload)
    return () => {
      document.removeEventListener('click', guard, true)
      window.removeEventListener('beforeunload', unload)
    }
  }, [dirty, busy])
  async function send(action: string, f: FormData) {
    if (lock.current) return false
    lock.current = true
    wait(true)
    fail('')
    success(false)
    try {
      if (action === 'brand') {
        // Limit the combined multipart body on Preview. The server still decodes and sanitizes both images.
        for (const slot of ['logo', 'cover']) {
          const img = f.get(slot)
          if (img instanceof File && img.size > 2000000) {
            const compress = (await import('browser-image-compression')).default
            const smaller = await compress(img, {
              fileType: 'image/webp',
              maxSizeMB: 1.8,
              maxWidthOrHeight: 3200,
              useWebWorker: true,
              preserveExif: false,
            })
            if (smaller.size > 2000000) {
              fail('Image trop volumineuse après compression. Choisis un fichier plus léger.')
              return false
            }
            f.set(slot, smaller, slot + '.webp')
          }
        }
      }
      f.set('action', action)
      f.set('version', String(saved.version))
      const res = await fetch('/api/organizer/settings', {
        method: 'POST',
        headers: { 'X-Org07': '1' },
        body: f,
      })
      if (!res.ok) {
        fail(
          res.status === 409
            ? 'Conflit de modification. Actualise avant de réessayer.'
            : res.status === 422
              ? 'Vérifie les champs et le format des fichiers.'
              : 'Enregistrement impossible. Réessaie.',
        )
        return false
      }
      const data = await res.json()
      if (action === 'file') {
        window.location.assign(data.url)
        return true
      }
      if (data.id !== saved.id || !Array.isArray(data.requests)) throw Error()
      save(data)
      reset(data)
      success(true)
      router.refresh()
      return true
    } catch {
      fail('Connexion interrompue. Vérifie l’état du profil avant de réessayer.')
      return false
    } finally {
      lock.current = false
      wait(false)
    }
  }
  function submit(confirmed = false) {
    if (!valid || !dirty) return
    if (sensitive && !confirmed) {
      dialog.current?.showModal()
      return
    }
    const f = new FormData()
    f.set(
      'value',
      JSON.stringify({
        name: p.name,
        description: p.description,
        sectors: p.sectors,
        kind: p.kind,
        city: p.city,
        links: p.links,
      }),
    )
    if (confirmed) f.set('confirm', 'yes')
    if (legal) f.set('legal', 'yes')
    for (const [slot, v] of Object.entries(media)) {
      f.set(slot, v.file || 'remove')
      f.set(slot + 'Crop', String(v.crop))
    }
    void send(op, f)
  }
  return (
    <div className="org7">
      <article className="summary">
        <div className="row">
          <div
            role="progressbar"
            aria-label="Complétude confirmée du profil"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={score}
            style={{ background: 'conic-gradient(#ff621e ' + score + '%, #eee ' + score + '%)' }}
          >
            <b>{score} %</b>
          </div>
          <div>
            <h2>Complète ton profil</h2>
            <p>
              {score === 100
                ? 'Ton profil est complet !'
                : 'Présente ton organisation sous son meilleur jour.'}
            </p>
          </div>
          {url ? (
            <a href={url} target="_blank" rel="noopener noreferrer">
              Voir mon profil public ↗
            </a>
          ) : (
            <small>Profil public indisponible</small>
          )}
        </div>
        <div className="checks">
          {rows.map(([label, done, index]) => (
            <div key={label}>
              {label}
              {done ? (
                <small>✓ Renseigné</small>
              ) : (
                <button onClick={() => navigate(index)}>Compléter</button>
              )}
            </div>
          ))}
        </div>
      </article>
      <div className="preferences-layout">
        <SettingsNavigation
          active={tab}
          onChange={navigate}
          sections={organizationSections}
          locked={busy}
        />
        <article>
          <h2>{organizationSections[tab]}</h2>
          <fieldset disabled={busy}>
            {tab === 5 ? (
              <Preferences />
            ) : tab === 4 ? (
              <Verification profile={saved} send={send} url={url} lab={lab} />
            ) : (
              <form
                onSubmit={(e) => {
                  e.preventDefault()
                  submit()
                }}
                onChange={() => {
                  success(false)
                  fail('')
                }}
              >
                {tab === 0 ? (
                  <>
                    <p>
                      {saved.name} · {states[state]}
                    </p>
                    <label>
                      Type d’organisateur
                      <select value={p.kind} onChange={(e) => set({ ...p, kind: e.target.value })}>
                        <option value="">À renseigner</option>
                        {Object.entries(kinds).map(([k, v]) => (
                          <option value={k} key={k}>
                            {v}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label>
                      Nom de l’organisation
                      <input
                        type="text"
                        required
                        maxLength={120}
                        value={p.name}
                        onChange={(e) => set({ ...p, name: e.target.value })}
                      />
                    </label>
                    <label>
                      Description publique
                      <textarea
                        maxLength={500}
                        rows={4}
                        value={p.description}
                        onChange={(e) => set({ ...p, description: e.target.value })}
                      />
                      <small>{p.description.length} / 500</small>
                    </label>
                    <strong>Secteurs d’activité</strong>
                    <div className="pills">
                      {CATEGORY_GROUPS.map((g) => (
                        <label key={g.value}>
                          <input
                            type="checkbox"
                            checked={p.sectors.includes(g.value)}
                            onChange={(e) =>
                              set({
                                ...p,
                                sectors: e.target.checked
                                  ? [...p.sectors, g.value]
                                  : p.sectors.filter((s) => s !== g.value),
                              })
                            }
                          />{' '}
                          {g.label}
                        </label>
                      ))}
                    </div>
                    <p>
                      Ces informations présentent ton organisation au public sans limiter tes événements.
                    </p>
                    {['pending', 'verified', 'more'].includes(state) && (
                      <label>
                        <input
                          type="checkbox"
                          checked={legal}
                          onChange={(e) => declare(e.target.checked)}
                        />{' '}
                        Mon identité légale a changé
                      </label>
                    )}
                  </>
                ) : tab === 1 ? (
                  <>
                    <p>
                      Images publiques · JPEG, PNG ou WebP · 5 Mo par image. Couverture recommandée de 1
                      600 × 600 px.
                    </p>
                    {(['logo', 'cover'] as const).map((slot) => (
                      <ImageField
                        key={slot}
                        slot={slot}
                        p={p}
                        value={media[slot]}
                        onChange={(v) => {
                          success(false)
                          if (
                            v.file &&
                            (!['image/jpeg', 'image/png', 'image/webp'].includes(v.file.type) ||
                              !v.file.size ||
                              v.file.size > 5242880)
                          ) {
                            fail('Choisis une image JPEG, PNG ou WebP de 5 Mo maximum.')
                            return
                          }
                          fail('')
                          const m = { ...media }
                          if (!v.file && !saved[slot]) delete m[slot]
                          else m[slot] = v
                          change(m)
                        }}
                      />
                    ))}
                  </>
                ) : tab === 2 ? (
                  <>
                    <p>
                      La localisation de ton organisation est indépendante du lieu de tes événements.
                    </p>
                    <label>
                      Pays d’activité
                      <input type="text" disabled value={COUNTRY} />
                    </label>
                    <label>
                      Ville principale publique
                      <select value={p.city} onChange={(e) => set({ ...p, city: e.target.value })}>
                        <option value="">Choisir une ville</option>
                        {CITIES.map((c) => (
                          <option key={c}>{c}</option>
                        ))}
                      </select>
                    </label>
                  </>
                ) : (
                  <>
                    <p>Permets à ta communauté de te retrouver en dehors de Looga.</p>
                    <strong>Les coordonnées renseignées ici seront publiques.</strong>
                    {networks.map((key, i) => (
                      <label key={key}>
                        {key}
                        <input
                          type="text"
                          placeholder={i === 5 ? '+225 · 10 chiffres' : 'https://'}
                          value={p.links[key] || ''}
                          onChange={(e) => set({ ...p, links: { ...p.links, [key]: e.target.value } })}
                        />
                      </label>
                    ))}
                  </>
                )}
                {dirty && <strong>Modifications non enregistrées</strong>}
                {dirty && !valid && (
                  <p role="alert">
                    {tab === 3
                      ? 'Vérifie les liens HTTPS, les domaines et le numéro ivoirien.'
                      : tab === 2
                        ? 'Sélectionne une ville.'
                        : 'Nom de 2 à 120 caractères et description sans balises.'}
                  </p>
                )}
                <div className="row">
                  <button type="button" disabled={!dirty && !error} onClick={() => reset()}>
                    Annuler
                  </button>
                  <button className="primary" disabled={!dirty || !valid}>
                    {busy ? 'Enregistrement…' : 'Enregistrer'}
                  </button>
                </div>
              </form>
            )}
          </fieldset>
          {error && <p role="alert">{error}</p>}
          {ok && <p role="status">Modifications enregistrées avec succès.</p>}
        </article>
      </div>
      <dialog ref={dialog} aria-labelledby="renew">
        <h2 id="renew">Une nouvelle vérification est nécessaire</h2>
        <p>
          La modification de ton identité entraînera la suspension temporaire de ton badge de
          vérification.
        </p>
        <p>
          Tu pourras continuer à créer et à gérer tes événements pendant la vérification de tes nouvelles
          informations.
        </p>
        <button onClick={() => dialog.current?.close()}>Annuler</button>
        <button
          className="primary"
          onClick={() => {
            dialog.current?.close()
            submit(true)
          }}
        >
          Confirmer la modification
        </button>
      </dialog>
    </div>
  )
}
