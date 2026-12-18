'use client'
import { useEffect, useRef, useState } from 'react'
import { accountSections } from '../../../lib/dashboard/settings'
import { SettingsNavigation } from '@/components/settings/SettingsNavigation'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import { accountInitials } from '../../../lib/dashboard/account'

export function AccountAvatar({ url, name }: { url: string | null; name: string }) {
  const [failed, setFailed] = useState<string | null>(null)
  const imageRef = useRef<HTMLImageElement>(null)
  useEffect(() => {
    const image = imageRef.current
    if (url && image?.complete && image.naturalWidth === 0) setFailed(url)
  }, [url])
  return (
    <div className="account-avatar">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {url && failed !== url ? (
        <img ref={imageRef} src={url} alt="Photo de profil" onError={() => setFailed(url)} />
      ) : (
        accountInitials(name)
      )}
    </div>
  )
}

export default function AccountLogout() {
  const router = useRouter()
  const [busy, setBusy] = useState(false),
    [error, setError] = useState(false)
  async function logout() {
    setBusy(true)
    setError(false)
    try {
      const { error } = await createClient().auth.signOut()
      if (error) throw error
      router.replace('/login')
      router.refresh()
    } catch {
      setError(true)
    } finally {
      setBusy(false)
    }
  }
  return (
    <div>
      <button className="account-logout" type="button" disabled={busy} onClick={logout}>
        {busy ? 'Déconnexion…' : 'Se déconnecter'}
      </button>
      {error && (
        <p className="account-error" role="alert">
          Déconnexion impossible. Réessaie.
        </p>
      )}
    </div>
  )
}

import { names, passwordChecks, phoneNumber, type Personal } from '@/lib/dashboard/personal'
import { reasons } from '@/lib/dashboard/closure'
type Contact = { value: string; status: string }
type Props = {
  name: string
  avatar: string | null
  email: Contact
  phone: Contact
  providers: string[]
  available: boolean
  role: string
  web: string
  initial?: Personal
  canEditPhone?: boolean
  pendingEmail?: string
  pendingPhone?: string
  sms: boolean
  mail: boolean
}
type Device = {
  current: boolean
  created: string
  refreshed?: string
  device?: string
  browser?: string
  system?: string
}
function when(s: string) {
  return new Date(s).toLocaleString('fr-FR', { timeZone: 'Africa/Abidjan' })
}
async function request(action: string, f = new FormData()) {
  f.set('action', action)
  const r = await fetch('/api/account', {
    method: 'POST',
    body: f,
    headers: { 'X-ACC01': '1' },
    cache: 'no-store',
  })
  const body = await r.json().catch(() => null)
  if (!r.ok || !body) throw Error(body?.error || 'Réponse indisponible. Actualise la page.')
  return body
}
function Privacy({ web }: { web: string }) {
  return (
    <>
      <p>Garde le contrôle de tes données personnelles.</p>
      {[
        [
          'Protection de tes données',
          'Tes informations personnelles ne sont pas affichées sur le profil public de ton organisation. Les coordonnées que tu publies toi-même dans Paramètres restent visibles.',
          '',
        ],
        [
          'Télécharger mes données',
          'Obtiens une copie des données personnelles associées à ton compte.',
          '',
        ],
        [
          'Politique de confidentialité',
          'Découvre comment Looga utilise et protège tes données.',
          '/confidentialite',
        ],
        ['Contacter Looga', 'Une question concernant tes données personnelles ?', '/contact'],
      ].map(([label, info, path], i) => (
        <section key={label}>
          <h3>{label}</h3>
          <p>{info}</p>
          {i > 0 &&
            (path && web ? (
              <a target="_blank" rel="noopener noreferrer" href={web + path}>
                {label} ↗
              </a>
            ) : (
              <button disabled>Prochainement disponible</button>
            ))}
        </section>
      ))}
    </>
  )
}
export function AccountWorkspace(props: Props) {
  const router = useRouter()
  const { email, phone, avatar, role, initial } = props
  const [number, setNumber] = useState(phone.value)
  const [saved, save] = useState(
    initial || {
      family: '',
      given: '',
      birth: '',
      name: props.name,
      revision: null,
      photo: null,
      override: false,
    },
  )
  const [p, set] = useState(saved),
    [file, choose] = useState<File | null>(null),
    [remove, erase] = useState(false),
    [preview, show] = useState(''),
    [crop, position] = useState(50)
  const [active, select] = useState(0),
    [op, mode] = useState(''),
    [busy, wait] = useState(false),
    [error, fail] = useState(''),
    [notice, say] = useState('')
  useEffect(()=>{if(location.hash==='#security')select(2);else if(location.hash==='#contact')select(1)},[])
  const [secrets, edit] = useState<Record<string, string>>({}),
    [visible, reveal] = useState(false)
  const [devices, list] = useState<Device[] | null>(null),
    [deviceError, unavailable] = useState(false)
  const [blocks, block] = useState<string[] | null>(null),
    [eligible, permit] = useState(false)
  const lock = useRef(false),
    dialog = useRef<HTMLDialogElement>(null)
  const changed = p.family !== saved.family || p.given !== saved.given || p.birth !== saved.birth
  const dirty = changed || !!file || remove || Object.values(secrets).some(Boolean)
  const valid = !changed || !!names(p.family, p.given, p.birth)
  const image = saved.override ? (saved.photo ? '/api/account/photo?v=' + saved.revision : null) : avatar
  const password = secrets.password || '',
    checks = passwordChecks(password)
  const passwordOK =
    checks.every(Boolean) && password === secrets.confirmation && password !== secrets.current
  useEffect(() => {
    if (!file) {
      show('')
      return
    }
    const u = URL.createObjectURL(file)
    show(u)
    return () => URL.revokeObjectURL(u)
  }, [file])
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
    window.addEventListener('beforeunload', unload)
    document.addEventListener('click', guard, true)
    return () => {
      window.removeEventListener('beforeunload', unload)
      document.removeEventListener('click', guard, true)
    }
  }, [dirty, busy])
  useEffect(() => {
    if (active !== 2 || devices || deviceError || !initial) return
    let live = true
    request('devices')
      .then((data) => {
        if (live) list(data.devices)
      })
      .catch(() => {
        if (live) unavailable(true)
      })
    return () => {
      live = false
    }
  }, [active, devices, deviceError, initial])
  function reset(s = saved) {
    set(s)
    choose(null)
    erase(false)
    position(50)
    edit({})
    mode('')
    reveal(false)
    fail('')
    say('')
    permit(false)
    block(null)
    dialog.current?.close()
  }
  function start(next: string, tab = active) {
    if (busy || (dirty && !confirm('Abandonner les modifications non enregistrées ?'))) return
    reset()
    select(tab)
    mode(next)
    if (next === 'review' || next === 'revoke') dialog.current?.showModal()
  }
  async function run(action: string) {
    if (lock.current || !initial) return
    lock.current = true
    wait(true)
    fail('')
    say('')
    try {
      const f = new FormData()
      if (action === 'save') {
        if (!dirty || !valid) return
        f.set('revision', String(saved.revision))
        if (changed) {
          f.set('family', p.family)
          f.set('given', p.given)
          f.set('birth', p.birth)
        }
        if (file) {
          const input =
            file.size > 3900000
              ? await (
                  await import('browser-image-compression')
                ).default(file, {
                  maxSizeMB: 2,
                  maxWidthOrHeight: 2400,
                  fileType: 'image/webp',
                  preserveExif: false,
                })
              : file
          f.set('photo', input, 'portrait')
          f.set('crop', String(crop))
        } else if (remove) f.set('photo', 'remove')
      } else if (!['review', 'identity'].includes(action)) {
        for (const [k, v] of Object.entries(secrets)) if (v) f.set(k, v)
      }
      if(action==='contact') f.set('revision',String(saved.revision))
      const result = await request(action, f)
      if (action === 'save' || action === 'contact') {
        if(action==='contact' && result.profile?.revision) setNumber(result.number)
        if (!result.profile?.revision) throw Error()
        save(result.profile)
        reset(result.profile)
        say('Modifications enregistrées avec succès.')
      } else if (action === 'review') {
        block(result.reasons)
        permit(result.eligible === true && result.reasons.length === 0)
      } else if (action === 'delete') {
        if (!result.deleted) throw Error()
        reset()
        await createClient().auth.signOut({ scope: 'local' })
        location.replace('/login')
      } else if (action === 'identity') {
        say(result.message)
      } else {
        reset()
        say(result.message)
        if (action === 'password' || action === 'revoke') list(null)
        router.refresh()
      }
    } catch (e) {
      fail(
        e instanceof Error && e.message && !(e instanceof TypeError)
          ? e.message
          : 'Erreur réseau. Vérifie ta connexion et réessaie.',
      )
    } finally {
      wait(false)
      lock.current = false
    }
  }
  function field(key: string, label: string, type = 'password', placeholder = '') {
    return (
      <label>
        {label}
        <input
          required
          type={type === 'password' && visible ? 'text' : type}
          autoComplete={
            type === 'password' ? (key === 'current' ? 'current-password' : 'new-password') : 'off'
          }
          placeholder={placeholder}
          value={secrets[key] || ''}
          onChange={(e) => {
            edit({ ...secrets, [key]: e.target.value })
            fail('')
            say('')
          }}
        />
      </label>
    )
  }
  function sensitive(action: string, label: string) {
    const ok = action === 'password' ? passwordOK : action !== 'delete' || secrets.phrase === 'SUPPRIMER'
    return (
      <form
        onSubmit={(e) => {
          e.preventDefault()
          void run(action)
        }}
      >
        {field('current','Mot de passe actuel')}
        {action === 'password' && (
          <>
            {field('password', 'Nouveau mot de passe')}
            {field('confirmation', 'Confirmation du nouveau mot de passe')}
            {password && !checks.every(Boolean) && (
              <p role="alert">Le nouveau mot de passe ne respecte pas encore tous les critères.</p>
            )}
            <small>Critères remplis · {checks.filter(Boolean).length}/5</small>
            <p>8 à 128 caractères avec majuscule, minuscule, chiffre et caractère spécial.</p>
            {password && password === secrets.current && (
              <p role="alert">Choisis un mot de passe différent.</p>
            )}
            {secrets.confirmation && secrets.confirmation !== password && (
              <p role="alert">Les mots de passe ne correspondent pas.</p>
            )}
          </>
        )}
        {action === 'delete' && field('phrase', 'Saisis SUPPRIMER', 'text')}
        {!ok && action === 'delete' && <small>Confirmation exacte requise.</small>}
        {(
          <button type="button" aria-pressed={visible} onClick={() => reveal(!visible)}>
            {visible ? 'Masquer' : 'Afficher'} les mots de passe
          </button>
        )}
        <div className="acc-actions">
          <button type="button" onClick={() => reset()}>
            Annuler
          </button>
          <button
            className={action === 'delete' ? 'danger' : 'primary'}
            disabled={
              !ok ||
              !secrets.current ||
              busy ||
              !initial
            }
          >
            {label}
          </button>
        </div>
      </form>
    )
  }
  const feedback = (
    <>
      {busy && <p role="status">Traitement en cours…</p>}
      {notice && <p role="status">{notice}</p>}
      {error && <p role="alert">{error}</p>}
    </>
  )
  return (
    <>
      <section className="account-identity" aria-label="Identité personnelle">
        <AccountAvatar url={image} name={saved.name} />
        <div>
          <h2>{saved.name || 'Mon profil'}</h2>
          <p>{role}</p>
        </div>
      </section>
      <div className="preferences-layout">
        <SettingsNavigation
          sections={accountSections}
          active={active}
          locked={busy}
          onChange={(i) => {
            if (i !== active) start('', i)
          }}
        />
        <section className="account-panel acc" aria-labelledby="account-section-title">
          <h2 id="account-section-title">{accountSections[active]}</h2>
          {!initial && active !== 3 && <p>Modification momentanément indisponible.</p>}
          <fieldset disabled={busy}>
            {active === 0 ? (
              <form
                onSubmit={(e) => {
                  e.preventDefault()
                  void run('save')
                }}
                onChangeCapture={() => {
                  say('')
                  fail('')
                }}
              >
                <fieldset disabled={!initial}>
                  <h3>Photo personnelle</h3>
                  <div className="portrait">
                    {preview && !remove ? (
                      <img
                        alt="Aperçu de la photo"
                        src={preview}
                        style={{ objectPosition: crop + '% ' + crop + '%' }}
                      />
                    ) : (
                      <AccountAvatar url={remove ? null : image} name={saved.name} />
                    )}
                  </div>
                  <label>
                    {image ? 'Changer la photo' : 'Ajouter une photo'}
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      onChange={(e) => {
                        const f = e.target.files?.[0]
                        e.target.value = ''
                        if (!f) return
                        if (
                          !['image/jpeg', 'image/png', 'image/webp'].includes(f.type) ||
                          f.size > 5242880 ||
                          !f.size
                        ) {
                          fail('Choisis une image JPEG, PNG ou WebP de 5 Mo maximum.')
                          return
                        }
                        choose(f)
                        erase(false)
                        position(50)
                      }}
                    />
                  </label>
                  <small>JPEG, PNG ou WebP · 5 Mo maximum · photo privée</small>
                  {file && (
                    <label>
                      Recadrage
                      <input
                        type="range"
                        value={crop}
                        onChange={(e) => position(Number(e.target.value))}
                      />
                    </label>
                  )}
                  {(image || file) && !remove && (
                    <button
                      type="button"
                      onClick={() => {
                        choose(null)
                        erase(!!image)
                        say('')
                      }}
                    >
                      Retirer la photo
                    </button>
                  )}
                  {!saved.family && saved.name && (
                    <p>
                      Ton nom actuel est conservé. Indique toi-même le nom et les prénoms pour les
                      modifier.
                    </p>
                  )}
                  <label>
                    Nom
                    <input
                      autoComplete="family-name"
                      required={changed}
                      maxLength={80}
                      value={p.family}
                      onChange={(e) => set({ ...p, family: e.target.value })}
                    />
                  </label>
                  <label>
                    Prénom(s)
                    <input
                      autoComplete="given-name"
                      required={changed}
                      maxLength={100}
                      value={p.given}
                      onChange={(e) => set({ ...p, given: e.target.value })}
                    />
                  </label>
                  <label>
                    Date de naissance · facultative
                    <input
                      type="date"
                      lang="fr"
                      max={new Date().toISOString().slice(0, 10)}
                      value={p.birth}
                      onChange={(e) => set({ ...p, birth: e.target.value })}
                    />
                  </label>
                  {p.birth && <small>{p.birth.split('-').reverse().join('/')}</small>}
                  {p.birth && (
                    <button type="button" onClick={() => set({ ...p, birth: '' })}>
                      Effacer la date
                    </button>
                  )}
                  <h3>Rôle · {role}</h3>
                  <p>Ton rôle est défini par tes autorisations Looga.</p>
                  {!valid && (
                    <p role="alert">
                      Vérifie le nom, les prénoms et la date de naissance. La date ne peut pas être
                      future.
                    </p>
                  )}
                  {dirty && <strong>Modifications non enregistrées</strong>}
                  <div className="acc-actions">
                    <button type="button" disabled={!dirty && !error} onClick={() => reset()}>
                      Annuler
                    </button>
                    <button className="primary" disabled={!dirty || !valid || busy}>
                      Enregistrer
                    </button>
                  </div>
                </fieldset>
              </form>
            ) : active === 1 ? (
              <>
                <h3>Adresse e-mail de connexion</h3>
                <p>{email.value || 'Non renseignée'}</p>
                <small>Le changement d’adresse sera disponible ultérieurement.</small>
                <h3>Téléphone personnel</h3>
                <p>{number || 'Non renseigné'}</p>
                {op==='contact' ? <form onSubmit={e=>{e.preventDefault();void run('contact')}}>
                  {field('number','Nouveau téléphone · +225 par défaut','tel','10 chiffres ou numéro international')}
                  {secrets.number&&!phoneNumber(secrets.number)&&<p role="alert">Renseigne dix chiffres ivoiriens ou un numéro international.</p>}
                  <div className="acc-actions"><button type="button" onClick={()=>reset()}>Annuler</button>
                  <button className="primary" disabled={busy||!phoneNumber(secrets.number||'')||phoneNumber(secrets.number||'')===number}>Enregistrer</button></div>
                </form> : props.canEditPhone && initial ? <button onClick={()=>start('contact')}>{number?'Modifier':'Ajouter'} le téléphone</button> : <small>Modification du téléphone indisponible.</small>}
              </>
            ) : active === 2 ? (
              <>
                <p>Connexion · {props.providers.join(' · ') || 'Fournisseur indisponible'}</p>
                {op === 'password' ? (
                  sensitive('password', 'Enregistrer le mot de passe')
                ) : (
                  <button disabled={!initial} onClick={() => start('password')}>
                    Modifier le mot de passe
                  </button>
                )}
                <h3>Appareils connectés</h3>
                <p>Garde le contrôle des appareils qui accèdent à ton compte.</p>
                {deviceError ? (
                  <p>Sessions indisponibles.</p>
                ) : !devices && initial ? (
                  <p>Chargement…</p>
                ) : (
                  devices?.map((device, i) => (
                    <section key={i}>
                      <strong>{device.current ? 'Session actuelle' : 'Autre session'}</strong>
                      <p>
                        {[device.device, device.browser, device.system].filter(Boolean).join(' · ') ||
                          'Appareil non identifié'}
                      </p>
                      <small>Création · {when(device.created)}</small>
                      {device.refreshed && (
                        <small>Dernier renouvellement · {when(device.refreshed)}</small>
                      )}
                    </section>
                  ))
                )}
                <p>Après déconnexion, un appareil peut garder accès à ton compte jusqu’à l’expiration de son accès en cours.</p>
                <button disabled={!devices?.some((d) => !d.current)} onClick={() => start('revoke')}>
                  Déconnecter tous les autres appareils
                </button>
              </>
            ) : active === 3 ? (
              <Privacy web={props.web} />
            ) : (
              <>
                <AccountLogout />
                <section className="risk">
                  <h3>Suppression du compte</h3>
                  <p>La suppression définitive de ton compte est actuellement indisponible.</p>
                </section>
              </>
            )}
          </fieldset>
          {!['review', 'revoke'].includes(op) && feedback}
          <dialog
            ref={dialog}
            aria-labelledby="confirm-account"
            onCancel={(e) => {
              e.preventDefault()
              if (!busy) reset()
            }}
          >
            <fieldset disabled={busy}>
              <h2 id="confirm-account">
                {op === 'revoke'
                  ? 'Déconnecter les autres appareils ?'
                  : 'Tu souhaites vraiment nous quitter ?'}
              </h2>
              {op === 'revoke' ? (
                <>
                  <p>Cet appareil restera connecté.</p>
                  {sensitive('revoke', 'Confirmer la déconnexion')}
                </>
              ) : (
                <>
                  <p>
                    Tu perdras définitivement l’accès au compte. Les historiques soumis à une obligation
                    de conservation pourront être maintenus.
                  </p>
                  {eligible ? (
                    sensitive('delete', 'Confirmer la suppression')
                  ) : (
                    <>
                      {' '}
                      {blocks?.map((k) => (
                        <p key={k}>{reasons[k]}</p>
                      ))}
                      <div className="acc-actions">
                        <button onClick={() => reset()}>Annuler</button>
                        {!blocks && (
                          <button className="danger" onClick={() => run('review')}>
                            Vérifier les obligations
                          </button>
                        )}
                      </div>
                    </>
                  )}
                </>
              )}
              {feedback}
            </fieldset>
          </dialog>
        </section>
      </div>
    </>
  )
}
