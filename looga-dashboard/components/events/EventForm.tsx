'use client'
import EventGalleryEditor from './EventGalleryEditor'
import type { GalleryPhoto } from '@looga/event-ui'
import type { ArtistProfile, ProgramActivity } from '@looga/event-ui'
import EventScheduleEditor from './EventScheduleEditor'
import { hasScheduleExtras, type ScheduleData } from '@looga/event-ui'
import EventAboutEditor from './EventAboutEditor'
import { hasEventAbout, type EventAboutData } from '@looga/event-ui'

import { useState, useRef, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import EventStudioWorkspace from './EventStudioWorkspace'
import EventLineupPlanner from './EventLineupPlanner'
import EventRevenueSimulator from './EventRevenueSimulator'
import { validateEventDateTime, validateTicketTypes } from '@/lib/api/validateEvent'
import { DEFAULT_TIMEZONE, getLegacyEventFields, toEventTimestamp, validateEventDuration } from '../../../packages/event-time'
import type { Event, EventCategory, EventStatus, CreateEventPayload, CreateTicketTypePayload } from '@/types'

const CATEGORIES: { value: EventCategory; label: string }[] = [
  { value: 'concerts',     label: 'Concerts & Musique' },
  { value: 'soirees',      label: 'Soirées & Fêtes' },
  { value: 'culture',      label: 'Culture & Arts' },
  { value: 'sports',       label: 'Sports & Fitness' },
  { value: 'workshops',    label: 'Ateliers & Formation' },
  { value: 'gastronomie',  label: 'Gastronomie & Food' },
  { value: 'conferences',  label: 'Conférences & Séminaires' },
  { value: 'networking',   label: 'Networking & Business' },
  { value: 'mode',         label: 'Mode & Lifestyle' },
  { value: 'famille',      label: 'Famille & Loisirs' },
  { value: 'humour',       label: 'Humour & Stand-up' },
  { value: 'religieux',    label: 'Religieux & Spirituel' },
  { value: 'cinema',       label: 'Cinéma & Séries' },
  { value: 'caritatif',    label: 'Caritatif & Solidaire' },
  { value: 'enfants',      label: 'Enfants & Jeunesse' },
  { value: 'gaming',       label: 'Gaming & E-sport' },
  { value: 'tournee',      label: 'Caravane & Tournée' },
  { value: 'salon',        label: 'Salon & Exposition' },
  { value: 'theatre',      label: 'Théâtre & Spectacle' },
  { value: 'bien_etre',    label: 'Bien-être & Yoga' },
  { value: 'festival',     label: 'Festival & Carnaval' },
  { value: 'auto_moto',    label: 'Auto-Moto & Course' },
  { value: 'autre',        label: 'Autre' },
]

interface EventFormProps {
  event?: Event
  mode: 'create' | 'edit'
  draftOwnerId?: string
}

const emptyTicketType: CreateTicketTypePayload = {
  name: '',
  description: '',
  price: 0,
  stock_total: 100,
  advantages: '',
}

export default function EventForm({ event, mode, draftOwnerId }: EventFormProps) {
  const router = useRouter()
  const submitLock = useRef(false)
  const savedOnServer = useRef(false)
  const [online, setOnline] = useState(true)
  const [recoveryReady, setRecoveryReady] = useState(false)
  const [localStatus, setLocalStatus] = useState('Initialisation de la sauvegarde locale…')
  const draftKey = mode === 'create' && draftOwnerId ? 'looga-studio-draft-v1:' + draftOwnerId : null
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [warning, setWarning] = useState<string | null>(null)
  const [photos,setPhotos]=useState<GalleryPhoto[]>([])
  const [galleryBusy,setGalleryBusy]=useState(false)
  const pendingGallery=photos.length>0||galleryBusy
  const [imageFile, setImageFile] = useState<File | null>(null)
  const [imagePreview, setImagePreview] = useState<string>(event?.image_url ?? '')
  const [uploading, setUploading] = useState(false)
  const [mediaError, setMediaError] = useState<string | null>(null)
  const [dateError, setDateError] = useState<string | null>(null)
  const [locationError, setLocationError] = useState<string | null>(null)
  const [pendingPlanning, setPendingPlanning] = useState(false)
  const [artists,setArtists]=useState<ArtistProfile[]>([])
  const [activities,setActivities]=useState<ProgramActivity[]>([])
  const [about,setAbout] = useState<EventAboutData>({})
  const pendingAbout = hasEventAbout(about)
  const [schedule,setSchedule]=useState<ScheduleData>({})
  const pendingSchedule=hasScheduleExtras(schedule)
  const [ticketError, setTicketError] = useState<string | null>(null)
  const [city, setCity] = useState('')
  const [country, setCountry] = useState('Côte d’Ivoire')
  const [dragging, setDragging] = useState(false)
  const [cropping, setCropping] = useState(false)
  const cropVersion = useRef(0)
  const fileInputRef = useRef<HTMLInputElement>(null)

  const eventZone = event?.timezone ?? DEFAULT_TIMEZONE
  const existingEnd = event?.end_at ? getLegacyEventFields(event.end_at, eventZone) : null
  const [form, setForm] = useState({
    title: event?.title ?? '',
    description: event?.description ?? '',
    category: (event?.category ?? 'concerts') as EventCategory,
    event_date: event?.event_date ?? '',
    event_time: event?.event_time?.slice(0,5) ?? '',
    end_date: existingEnd?.event_date ?? '',
    end_time: existingEnd?.event_time.slice(0,5) ?? '',
    location_name: event?.location_name ?? '',
    location_address: event?.location_address ?? '',
    location_url: event?.location_url ?? '',
    image_url: event?.image_url ?? '',
    status: (event?.status ?? 'draft') as EventStatus,
  })

  const [ticketTypes, setTicketTypes] = useState<(CreateTicketTypePayload & { id?: string })[]>(
    event?.ticket_types?.map((t) => ({
      id: t.id,
      name: t.name,
      description: t.description ?? '',
      price: t.price,
      stock_total: t.stock_total,
      advantages: t.advantages ?? '',
    })) ?? [{ ...emptyTicketType }],
  )

  type LocalDraft = { form: typeof form; tickets: typeof ticketTypes; city: string; country: string; hadImage: boolean; hadPlanning: boolean }
  const [recovery, setRecovery] = useState<LocalDraft | null>(null)

  useEffect(() => {
    const sync = () => setOnline(navigator.onLine)
    sync()
    window.addEventListener('online', sync)
    window.addEventListener('offline', sync)
    return () => { window.removeEventListener('online', sync); window.removeEventListener('offline', sync) }
  }, [])

  useEffect(() => {
    if (!draftKey) { setRecoveryReady(true); setLocalStatus('Sauvegarde locale indisponible.'); return }
    try {
      const raw = localStorage.getItem(draftKey)
      if (raw) {
        const data = JSON.parse(raw)
        const f = data?.form
        const fields = ['title','description','category','event_date','event_time','location_name','location_address','location_url','image_url','status']
        if (!f || !fields.every(k => typeof f[k] === 'string') || !CATEGORIES.some(c=>c.value===f.category) || !Array.isArray(data.tickets) || !data.tickets.every((t: CreateTicketTypePayload) => t && typeof t.name==='string' && typeof t.price==='number' && typeof t.stock_total==='number' && (t.description===undefined || typeof t.description==='string') && (t.advantages===undefined || typeof t.advantages==='string')) || typeof data.city!=='string' || typeof data.country!=='string') throw new Error('Brouillon invalide')
        setRecovery({...data, form:{...f, end_date:typeof f.end_date==='string'?f.end_date:'', end_time:typeof f.end_time==='string'?f.end_time:''}} as LocalDraft)
        setLocalStatus('Brouillon local disponible.')
        return
      }
      setRecoveryReady(true)
    } catch { setLocalStatus('Impossible de lire le brouillon local.'); setRecoveryReady(true) }
  }, [draftKey])

  useEffect(() => {
    if (!draftKey || !recoveryReady || savedOnServer.current) return
    try {
      localStorage.setItem(draftKey, JSON.stringify({ form: {...form, image_url:'', status:'draft'}, tickets:ticketTypes, city, country, hadImage:Boolean(imageFile), hadPlanning:pendingPlanning }))
      setLocalStatus('Saisies sauvegardées sur cet appareil.')
    } catch { setLocalStatus('Sauvegarde locale impossible : stockage indisponible ou plein.') }
  }, [draftKey, recoveryReady, form, ticketTypes, city, country, imageFile, pendingPlanning])

  useEffect(() => {
    if (mode !== 'create') return
    function warn(e: BeforeUnloadEvent) {
      if (!savedOnServer.current && (imageFile || pendingPlanning || pendingAbout || pendingSchedule || pendingGallery || submitLock.current || (!draftKey && form.title.trim()))) { e.preventDefault(); e.returnValue = '' }
    }
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [mode, imageFile, pendingPlanning, pendingAbout, pendingSchedule, pendingGallery, draftKey, form.title])

  function restoreDraft() {
    if (!recovery) return
    setForm({...recovery.form, image_url:'', status:'draft'})
    setTicketTypes(recovery.tickets.map(t=>({name:t.name,price:t.price,stock_total:t.stock_total,description:t.description,advantages:t.advantages})))
    setCity(recovery.city)
    setCountry(recovery.country)
    if (recovery.hadImage || recovery.hadPlanning) setWarning('Saisies récupérées. Réimporte l’image et reconstitue la programmation locale si nécessaire.')
    setRecovery(null)
    setRecoveryReady(true)
  }

  function discardDraft() {
    if (!window.confirm('Supprimer les saisies locales précédentes ?')) return
    try { if (draftKey) localStorage.removeItem(draftKey) } catch { /* storage unavailable */ }
    setRecovery(null)
    setRecoveryReady(true)
  }

  function selectImage(file: File) {
    if (mode === 'create') {
      if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
        setMediaError('Choisis une image JPEG, PNG ou WebP.')
        return
      }
      if (file.size > 5 * 1024 * 1024 || file.size === 0) {
        setMediaError('Choisis une image non vide de 5 Mo maximum.')
        return
      }
    }
    cropVersion.current += 1
    setCropping(false)
    setMediaError(null)
    if (imagePreview.startsWith('blob:')) URL.revokeObjectURL(imagePreview)
    setImageFile(file)
    setImagePreview(URL.createObjectURL(file))
  }

  function handleImageChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (file) selectImage(file)
    e.target.value = ''
  }

  function removeImage() {
    cropVersion.current += 1
    setCropping(false)
    if (imagePreview.startsWith('blob:')) URL.revokeObjectURL(imagePreview)
    setImagePreview('')
    setImageFile(null)
    setMediaError(null)
    setForm(prev => ({ ...prev, image_url: '' }))
    if (fileInputRef.current) fileInputRef.current.value = ''
  }

  async function cropImage() {
    if (!imageFile || cropping) return
    const version = ++cropVersion.current
    setCropping(true)
    setMediaError(null)
    let bitmap: ImageBitmap | undefined
    try {
      bitmap = await createImageBitmap(imageFile)
      const ratio = 16 / 10
      const sourceWidth = Math.min(bitmap.width, bitmap.height * ratio)
      const sourceHeight = sourceWidth / ratio
      const canvas = document.createElement('canvas')
      canvas.width = Math.max(1, Math.min(1200, Math.floor(sourceWidth)))
      canvas.height = Math.max(1, Math.round(canvas.width / ratio))
      const ctx = canvas.getContext('2d')
      if (!ctx) throw new Error('Canvas indisponible')
      ctx.drawImage(bitmap, (bitmap.width - sourceWidth) / 2, (bitmap.height - sourceHeight) / 2, sourceWidth, sourceHeight, 0, 0, canvas.width, canvas.height)
      const blob = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, 'image/webp', 0.9))
      if (!blob || blob.type !== 'image/webp') throw new Error('Conversion indisponible')
      if (version !== cropVersion.current) return
      selectImage(new File([blob], 'event-cover.webp', { type: 'image/webp' }))
    } catch {
      if (version === cropVersion.current) setMediaError('Recadrage impossible. Tu peux conserver l’image originale.')
    } finally {
      bitmap?.close()
      if (version === cropVersion.current) setCropping(false)
    }
  }

  function handleFieldChange(e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) {
    const { name, value } = e.target
    if (['event_date','event_time','end_date','end_time'].includes(name)) setDateError(null)
    setForm((prev) => ({ ...prev, [name]: value }))
  }

  const startAt = toEventTimestamp(form.event_date, form.event_time, eventZone)
  const endAt = form.end_date && form.end_time ? toEventTimestamp(form.end_date, form.end_time, eventZone) : null
  const hasEndInput = Boolean(form.end_date || form.end_time)
  const temporalError = !startAt ? 'Renseigne une date de début valide.' : hasEndInput && !endAt ? 'Renseigne une date et une heure de fin valides.' : !validateEventDuration(startAt,endAt) ? 'La fin doit être postérieure au début.' : null
  const fullAddress = [form.location_address.trim(), city.trim(), country.trim()].filter(Boolean).join(', ')
  const mapQuery = [form.location_name.trim(), fullAddress].filter(Boolean).join(', ')
  const googleLink = 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(mapQuery)
  const wazeLink = 'https://www.waze.com/ul?q=' + encodeURIComponent(mapQuery) + '&navigate=yes'
  const locationReady = Boolean(form.location_name.trim() && city.trim() && country.trim())

  function handleTicketChange(index: number, field: keyof CreateTicketTypePayload, value: string | number) {
    setTicketError(null)
    setTicketTypes((prev) => prev.map((t, i) => i === index ? { ...t, [field]: value } : t))
  }

  function addTicketType(preset = '') {
    setTicketError(null)
    setTicketTypes(prev => [...prev, { ...emptyTicketType, name: preset }])
  }

  function duplicateTicket(index: number) {
    setTicketTypes(prev => {
      const source = prev[index]
      if (!source) return prev
      const next = [...prev]
      next.splice(index + 1, 0, { name: source.name ? source.name + ' (copie)' : '', description: source.description, price: source.price, stock_total: source.stock_total, advantages: source.advantages })
      return next
    })
    setTicketError(null)
  }

  function moveTicket(index: number, delta: number) {
    setTicketTypes(prev => {
      const next = [...prev]
      const target = index + delta
      if (target < 0 || target >= next.length) return prev
      ;[next[index], next[target]] = [next[target], next[index]]
      return next
    })
  }

  function removeTicketType(index: number) {
    if (mode === 'create' && !window.confirm('Retirer ce type de billet ?')) return
    setTicketError(null)
    setTicketTypes((prev) => {
      const next = [...prev]
      next.splice(index, 1)
      return next
    })
  }

  const publicationChecks = [
    { label: 'Informations générales', id: 'studio-info', ready: Boolean(form.title.trim() && form.title.length <= 100 && form.description.trim() && form.category) },
    { label: 'Image principale', id: 'studio-media', ready: Boolean(imageFile || form.image_url.trim()) },
    { label: 'Dates et horaires', id: 'studio-dates', ready: !temporalError && !!endAt },
    { label: 'Localisation', id: 'studio-location', ready: locationReady && validLocationLink(form.location_url) },
    { label: 'Billetterie', id: 'studio-tickets', ready: !validateTicketTypes(ticketTypes, true) },
  ]
  const completedChecks = publicationChecks.filter(check => check.ready).length
  const canPublish = completedChecks === publicationChecks.length && !pendingPlanning && !pendingAbout && !pendingSchedule && !pendingGallery
  const busy = loading || uploading || cropping

  function validLocationLink(value: string) {
    if (!value.trim()) return true
    try {
      const url = new URL(value)
      return url.protocol === 'https:' && !url.username && !url.password
    } catch { return false }
  }

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (busy || submitLock.current || (mode === 'create' && !recoveryReady)) return
    if (!navigator.onLine) { setError('Connexion indisponible. Reconnecte-toi avant de sauvegarder sur Looga.'); return }
    const submitter = (e.nativeEvent as SubmitEvent).submitter
    const requestedStatus: EventStatus = mode === 'create'
      ? (submitter instanceof HTMLButtonElement && submitter.value === 'published' ? 'published' : 'draft')
      : form.status
    setError(null)
    setWarning(null)

    if (mode === 'create' && pendingGallery) {
      setError('Les photos supplémentaires sont en aperçu local uniquement. Efface-les avant de sauvegarder ou publier.')
      return
    }
    if (mode === 'create' && pendingSchedule) {
      setError('Le calendrier et les indications avancées sont en aperçu local. Efface-les avant de sauvegarder ou publier.')
      return
    }
    if (mode === 'create' && pendingAbout) {
      setError('Les informations complémentaires sont en aperçu local uniquement. Efface-les avant de sauvegarder ou publier.')
      document.getElementById('studio-info')?.scrollIntoView({block:'start'})
      return
    }
    if (mode === 'create' && pendingPlanning) {
      setError('Les artistes et activités de la maquette locale ne peuvent pas encore être enregistrés. Efface la maquette avant de continuer.')
      document.getElementById('studio-lineup')?.scrollIntoView({ block: 'start' })
      return
    }

    if (mode === 'create' && (!form.title.trim() || form.title.length > 100 || (requestedStatus === 'published' && !form.description.trim()))) {
      setError('Renseigne un titre de 100 caractères maximum et, pour publier, une description.')
      document.getElementById('studio-info')?.scrollIntoView({ block: 'start' })
      return
    }

    if (mode === 'create' && requestedStatus === 'published' && !imageFile && !form.image_url.trim()) {
      setMediaError('Ajoute une image principale avant de publier.')
      document.getElementById('studio-media')?.scrollIntoView({ block: 'start' })
      return
    }

    if (cropping || loading || uploading) return

    const invalidDate = temporalError || (requestedStatus === 'published' && !endAt ? 'Renseigne la date et l’heure de fin avant de publier.' : null)
    if (invalidDate) {
      setDateError(invalidDate)
      document.getElementById('studio-dates')?.scrollIntoView({ block: 'start' })
      return
    }

    if (mode === 'create' && !locationReady) {
      setLocationError('Renseigne le nom du lieu, la ville et le pays.')
      document.getElementById('studio-location')?.scrollIntoView({ block: 'start' })
      return
    }

    if (mode === 'create' && form.location_url.trim()) {
      try {
        const url = new URL(form.location_url)
        if (url.protocol !== 'https:' || url.username || url.password) throw new Error('Invalid URL')
      } catch {
        setLocationError('Renseigne un lien HTTPS valide, ou laisse le lien vide.')
        return
      }
    }

    if (ticketTypes.length === 0) {
      setError('Ajoute au moins un type de billet.')
      return
    }

    if (mode === 'create') {
      const invalidTickets = validateTicketTypes(ticketTypes, true)
      if (invalidTickets) {
        setTicketError(invalidTickets)
        document.getElementById('studio-tickets')?.scrollIntoView({ block: 'start' })
        return
      }
    }

    if (mode === 'create' && requestedStatus === 'published') {
      if (!canPublish) { setError('Complète les éléments obligatoires avant de publier.'); return }
      if (!window.confirm('Publier cet événement maintenant ? Il deviendra visible sur Looga.')) return
    }
    submitLock.current = true
    setLoading(true)
    try {
    let finalImageUrl = form.image_url

    if (imageFile) {
      setUploading(true)
      try {
        const { createClient } = await import('@/lib/supabase/client')
        const imageCompression = (await import('browser-image-compression')).default
        const compressed = await imageCompression(imageFile, {
          maxSizeMB: 1,
          maxWidthOrHeight: 1200,
          useWebWorker: true,
          fileType: 'image/webp',
        })
        const supabase = createClient()
        const { data: { user: sbUser } } = await supabase.auth.getUser()
        if (!sbUser) throw new Error('Session expirée')
        const path = `${sbUser.id}/${Date.now()}.webp`
        const { error: uploadError } = await supabase.storage
          .from('events')
          .upload(path, compressed, { upsert: true, contentType: 'image/webp' })
        if (uploadError) {
          setError("Erreur lors de l'upload de l'image. Réessaie.")
          setLoading(false)
          setUploading(false)
          return
        }
        const { data: { publicUrl } } = supabase.storage.from('events').getPublicUrl(path)
        finalImageUrl = publicUrl
      } catch {
        setError('Impossible de préparer ou de téléverser l’image. Réessaie.')
        setLoading(false)
        return
      } finally {
        setUploading(false)
      }
    }

    const { end_date: _endDate, end_time: _endTime, ...legacyForm } = form
    const submitForm = { ...legacyForm, start_at: startAt, end_at: endAt, timezone: eventZone, status: requestedStatus, image_url: finalImageUrl, ...(mode === 'create' ? { location_name: form.location_name.trim(), location_address: fullAddress, location_url: form.location_url.trim() || googleLink } : {}) }
    const payload: CreateEventPayload = { ...submitForm, ticket_types: ticketTypes }

    const url = mode === 'create' ? '/api/events' : `/api/events/${event!.id}`
    const method = mode === 'create' ? 'POST' : 'PATCH'

    const res = await fetch(url, {
      method,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(mode === 'create' ? payload : { ...submitForm, ticket_types: ticketTypes }),
    })

    const data = await res.json().catch(() => null)
    if (!data) throw new Error('Réponse serveur illisible')

    if (!res.ok) {
      setError(data.error ?? 'Une erreur est survenue.')
      setLoading(false)
      return
    }

    if (data.warning) {
      setWarning(data.warning)
      setLoading(false)
      router.refresh()
      return
    }

    const eventId = data.id ?? event?.id
    if (!eventId) throw new Error('Identifiant de confirmation manquant')
    savedOnServer.current = true
    try { if (draftKey) localStorage.removeItem(draftKey) } catch { /* storage unavailable */ }
    router.push(`/events/${eventId}`)
    router.refresh()
    } catch {
      setError('La réponse du serveur n’a pas été confirmée. Vérifie Mes événements avant de réessayer pour éviter un doublon.')
    } finally {
      submitLock.current = false
      setLoading(false)
      setUploading(false)
    }
  }

  const editor = (
    <form onSubmit={handleSubmit} className="flex flex-col gap-8">
      {mode === 'create' && <div className="rounded-lg border border-[#E4E1DC] bg-white p-3 space-y-2">
        <p role="status" className="text-sm">{localStatus}</p>
        <p className="text-xs text-[#57534E]">Sauvegarde locale des champs et billets uniquement, pas de l’image ni du programme. Un seul brouillon par compte et navigateur. Ne pas utiliser sur un appareil partagé.</p>
        {!online && <p role="alert" className="text-sm text-error">Hors connexion · enregistrement sur Looga indisponible.</p>}
        {recovery && <div className="flex flex-wrap gap-2"><button type="button" className="btn btn-primary" onClick={restoreDraft}>Reprendre les saisies</button><button type="button" className="btn btn-outline" onClick={discardDraft}>Nouveau brouillon</button></div>}
      </div>}
      {mode === 'create' && !recoveryReady ? null : <>
      {error && (
        <div className="alert alert-error text-sm">
          <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4 shrink-0" viewBox="0 0 20 20" fill="currentColor">
            <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z" clipRule="evenodd" />
          </svg>
          {error}
        </div>
      )}
      {warning && (
        <div className="alert alert-warning text-sm">
          <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4 shrink-0" viewBox="0 0 20 20" fill="currentColor">
            <path fillRule="evenodd" d="M8.257 3.099c.765-1.36 2.722-1.36 3.486 0l5.58 9.92c.75 1.334-.213 2.98-1.742 2.98H4.42c-1.53 0-2.493-1.646-1.743-2.98l5.58-9.92zM11 13a1 1 0 11-2 0 1 1 0 012 0zm-1-8a1 1 0 00-1 1v3a1 1 0 002 0V6a1 1 0 00-1-1z" clipRule="evenodd" />
          </svg>
          <span>{warning}</span>
          <button type="button" className="btn btn-ghost btn-xs ml-auto" onClick={() => setWarning(null)}>✕</button>
        </div>
      )}

      {mode === 'create' ? (
        <>
      <section id="studio-info" className="card bg-base-200 border border-base-300">
        <div className="card-body gap-4">
          <h2 className="font-heading font-bold text-lg">Informations générales</h2>
          <p className="text-sm text-[#57534E]">Donnez une identité à votre événement.</p>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <label className="form-control md:col-span-2">
              <div className="label"><span className="label-text font-medium">Titre de l&apos;événement *</span></div>
              <input
                name="title"
                type="text"
                placeholder="Afrobeat Night — Magic City"
                className="input input-bordered w-full"
                value={form.title}
                onChange={handleFieldChange}
                required
                maxLength={100}
              />
              <span className="mt-1 text-xs text-[#78716C]">{form.title.length} / 100 caractères</span>
            </label>

            <label className="form-control md:col-span-2">
              <div className="label"><span className="label-text font-medium">Catégorie *</span></div>
              <select name="category" required className="select select-bordered w-full" value={form.category} onChange={handleFieldChange}>
                {CATEGORIES.map((c) => (
                  <option key={c.value} value={c.value}>{c.label}</option>
                ))}
              </select>
            </label>

            <label className="form-control md:col-span-2">
              <div className="label"><span className="label-text font-medium">Description *</span></div>
              <textarea
                name="description"
                placeholder="Décris ton événement..."
                required className="textarea textarea-bordered w-full min-h-40 resize-y"
                value={form.description}
                onChange={handleFieldChange}
              />
              <span className="mt-1 text-xs text-[#78716C]">Présentez le concept, l’ambiance et les temps forts de votre événement.</span>
            </label>
          </div>
        </div>
        <div className="px-4 pb-4"><EventAboutEditor data={about} onChange={setAbout}/></div>
      </section>
      <section id="studio-media" className="card bg-base-200 border border-base-300">
        <div className="card-body gap-4">
          <h2 className="font-heading font-bold text-lg">Visuels et médias</h2>
          <p className="text-sm text-[#57534E]">Une image principale est obligatoire avant la publication.</p>
          <div className="flex flex-col gap-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-semibold">Image principale *</span>
              <span className="text-xs text-[#78716C]">JPEG, PNG ou WebP · 5 Mo max · 16:10 conseillé</span>
            </div>
            <div
              className={`rounded-xl border-2 border-dashed p-3 ${dragging ? 'border-[#FF5C1A] bg-[#FFF0E8]' : 'border-[#E4E1DC] bg-[#FCFBF9]'}`}
              onDragOver={e => { e.preventDefault(); if (!loading && !uploading && !cropping) setDragging(true) }}
              onDragLeave={() => setDragging(false)}
              onDrop={e => { e.preventDefault(); setDragging(false); if (!loading && !uploading && !cropping && e.dataTransfer.files[0]) selectImage(e.dataTransfer.files[0]) }}
            >
              {imagePreview ? (
                <div className="aspect-[16/10] w-full overflow-hidden rounded-lg bg-[#E4E1DC]">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={imagePreview} alt="Aperçu de l’image principale" className="w-full h-full object-cover" />
                </div>
              ) : (
                <div className="min-h-40 flex flex-col items-center justify-center gap-2 text-center">
                  <svg aria-hidden="true" width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><path d="m21 15-5-5L5 21"/></svg>
                  <p className="font-semibold">Glisse ton image ici</p>
                  <p className="text-xs text-[#78716C]">ou sélectionne un fichier</p>
                </div>
              )}
              <input ref={fileInputRef} type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" aria-label="Sélectionner l’image principale" onChange={handleImageChange} disabled={loading || uploading || cropping} />
              <div className="mt-3 flex flex-wrap gap-2">
                <button type="button" className="btn btn-outline" disabled={loading || uploading || cropping} onClick={() => fileInputRef.current?.click()}>{imagePreview ? 'Remplacer' : 'Choisir une image'}</button>
                {imagePreview && <>
                  <button type="button" className="btn btn-outline" disabled={!imageFile || loading || uploading || cropping} onClick={cropImage}>{cropping ? 'Recadrage…' : 'Recadrer au centre (16:10)'}</button>
                  <button type="button" className="btn btn-ghost text-error" disabled={loading || uploading || cropping} onClick={removeImage}>Retirer</button>
                </>}
              </div>
            </div>
            {mediaError && <p role="alert" className="text-sm text-error">{mediaError}</p>}
            <p className="text-xs text-[#78716C]">L’image est compressée automatiquement au moment de l’enregistrement.</p>
            {uploading && <p role="status" className="text-sm">Compression et téléversement en cours…</p>}
          </div>
        </div>
      <div className="px-4 pb-4"><EventGalleryEditor photos={photos} onChange={setPhotos} onBusy={setGalleryBusy} disabled={loading||uploading||cropping}/></div>
      </section>
      <section id="studio-dates" className="card bg-base-200 border border-base-300">
        <div className="card-body gap-4">
          <h2 className="font-heading font-bold text-lg">Dates et horaires</h2>
          <p className="text-sm text-[#57534E]">Définis quand ton événement commence.</p>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <label className="form-control">
              <div className="label"><span className="label-text font-medium">Date de début *</span></div>
              <input name="event_date" type="date" className="input input-bordered w-full" value={form.event_date} onChange={handleFieldChange} required aria-invalid={!!dateError} aria-describedby={dateError ? 'studio-date-error' : undefined} />
            </label>
            <label className="form-control">
              <div className="label"><span className="label-text font-medium">Heure de début *</span></div>
              <input name="event_time" type="time" className="input input-bordered w-full" value={form.event_time} onChange={handleFieldChange} required aria-invalid={!!dateError} aria-describedby={dateError ? 'studio-date-error' : undefined} />
            </label>
            <label className="form-control"><div className="label"><span className="label-text font-medium">Date de fin</span></div><input name="end_date" type="date" className="input input-bordered w-full" value={form.end_date} onChange={handleFieldChange} aria-invalid={!!dateError}/></label>
            <label className="form-control"><div className="label"><span className="label-text font-medium">Heure de fin</span></div><input name="end_time" type="time" className="input input-bordered w-full" value={form.end_time} onChange={handleFieldChange} aria-invalid={!!dateError}/></label>
          </div>
          <p className="text-xs">La fin est obligatoire pour publier. Elle peut être située un autre jour.</p>
          {dateError && <p id="studio-date-error" role="alert" className="text-sm text-error">{dateError}</p>}
          <div className="rounded-lg bg-[#F4F3EF] p-3">
            <p className="font-medium">Fuseau horaire : {eventZone}</p>
            <p className="text-xs text-[#57534E] mt-1">Les horaires saisis sont interprétés dans le fuseau de l’événement.</p>
            {form.event_date && form.event_time && !validateEventDateTime(form.event_date, form.event_time) && (
              <p className="mt-2 text-sm font-semibold">
                Début : {new Intl.DateTimeFormat('fr-FR', { dateStyle: 'full', timeZone: 'UTC' }).format(new Date(form.event_date + 'T00:00:00Z'))} à {form.event_time.slice(0, 5).replace(':', 'h')}
              </p>
            )}
          </div>
          <EventScheduleEditor data={schedule} onChange={setSchedule} date={form.event_date} time={form.event_time}/>
        </div>
      </section>
      <section id="studio-location" className="card bg-base-200 border border-base-300">
        <div className="card-body gap-4">
          <h2 className="font-heading font-bold text-lg">Localisation</h2>
          <p className="text-sm text-[#57534E]">Indique où les participants doivent se rendre. Vérifie le lieu sur une carte avant de publier.</p>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <label className="form-control">
              <div className="label"><span className="label-text font-medium">Pays *</span></div>
              <input type="text" className="input input-bordered w-full" value={country} onChange={e => { setCountry(e.target.value); setLocationError(null) }} required />
            </label>
            <label className="form-control">
              <div className="label"><span className="label-text font-medium">Ville *</span></div>
              <input type="text" placeholder="Abidjan" className="input input-bordered w-full" value={city} onChange={e => { setCity(e.target.value); setLocationError(null) }} required />
            </label>
            <label className="form-control md:col-span-2">
              <div className="label"><span className="label-text font-medium">Nom du lieu *</span></div>
              <input name="location_name" type="text" placeholder="Nom de la salle, du club ou du site" className="input input-bordered w-full" value={form.location_name} onChange={e => { handleFieldChange(e); setLocationError(null) }} required />
            </label>
            <label className="form-control md:col-span-2">
              <div className="label"><span className="label-text font-medium">Adresse et indications complémentaires</span></div>
              <input name="location_address" type="text" placeholder="Quartier, rue, repère, entrée..." className="input input-bordered w-full" value={form.location_address} onChange={handleFieldChange} />
            </label>
            <label className="form-control md:col-span-2">
              <div className="label"><span className="label-text font-medium">Lien de localisation personnalisé (facultatif)</span></div>
              <input name="location_url" type="url" placeholder="https://maps.google.com/..." className="input input-bordered w-full" value={form.location_url} onChange={e => { handleFieldChange(e); setLocationError(null) }} />
              <p className="text-xs text-[#78716C] mt-1">Si ce champ reste vide, Looga enregistrera automatiquement le lien Google Maps de recherche du lieu.</p>
            </label>
          </div>
          {locationError && <p role="alert" className="text-sm text-error">{locationError}</p>}
          <div className="rounded-lg bg-[#F4F3EF] p-3">
            <p className="font-medium">Vérification du lieu</p>
            {locationReady ? <>
              <p className="text-sm mt-1 break-words">{form.location_name.trim()} · {fullAddress}</p>
              <div className="flex flex-wrap gap-2 mt-3">
                <a href={googleLink} target="_blank" rel="noopener noreferrer" className="btn btn-outline">Ouvrir Google Maps</a>
                <a href={wazeLink} target="_blank" rel="noopener noreferrer" className="btn btn-outline">Ouvrir Waze</a>
              </div>
              <p className="text-xs text-[#57534E] mt-2">Liens de recherche générés à partir de la saisie, sans vérification automatique des coordonnées.</p>
            </> : <p className="text-xs text-[#57534E] mt-1">Renseigne le lieu, la ville et le pays pour générer les liens.</p>}
          </div>
          <div className="space-y-3 rounded-xl border border-[#E4E1DC] bg-white p-4"><p className="font-semibold">Comment y accéder ? · aperçu local</p><p className="text-xs">Non enregistré. Indique une adresse complète vérifiée et les repères d’accès.</p><label className="form-control gap-1">Adresse vérifiée pour la carte<input className="input input-bordered" value={schedule.verifiedAddress||''} onChange={e=>setSchedule(v=>({...v,verifiedAddress:e.target.value}))}/></label><label className="form-control gap-1">Entrée, repères, taxi, parking, transports, PMR<textarea className="textarea textarea-bordered" maxLength={1000} value={schedule.access||''} onChange={e=>setSchedule(v=>({...v,access:e.target.value}))}/></label><button type="button" className="btn btn-ghost" onClick={()=>setSchedule(v=>({...v,access:undefined,verifiedAddress:undefined}))}>Effacer les indications locales</button></div>
        </div>
      </section>
        </>
      ) : (
        <>
      {/* Infos générales */}
      <div className="card bg-base-200 border border-base-300">
        <div className="card-body gap-4">
          <h2 className="font-heading font-bold text-lg">Informations générales</h2>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <label className="form-control md:col-span-2">
              <div className="label"><span className="label-text font-medium">Titre de l&apos;événement *</span></div>
              <input
                name="title"
                type="text"
                placeholder="Afrobeat Night — Magic City"
                className="input input-bordered w-full"
                value={form.title}
                onChange={handleFieldChange}
                required
              />
            </label>

            <label className="form-control">
              <div className="label"><span className="label-text font-medium">Catégorie *</span></div>
              <select name="category" className="select select-bordered" value={form.category} onChange={handleFieldChange}>
                {CATEGORIES.map((c) => (
                  <option key={c.value} value={c.value}>{c.label}</option>
                ))}
              </select>
            </label>

            <label className="form-control">
              <div className="label"><span className="label-text font-medium">Statut</span></div>
              <select name="status" className="select select-bordered" value={form.status} onChange={handleFieldChange}>
                <option value="published">Publié (visible sur l&apos;app)</option>
                <option value="draft">Brouillon (non visible)</option>
                <option value="cancelled">Annulé</option>
              </select>
            </label>

            <label className="form-control">
              <div className="label"><span className="label-text font-medium">Date *</span></div>
              <input
                name="event_date"
                type="date"
                className="input input-bordered"
                value={form.event_date}
                onChange={handleFieldChange}
                required
              />
            </label>

            <label className="form-control">
              <div className="label"><span className="label-text font-medium">Heure *</span></div>
              <input
                name="event_time"
                type="time"
                className="input input-bordered"
                value={form.event_time}
                onChange={handleFieldChange}
                required
              />
            </label>

            <label className="form-control"><div className="label"><span className="label-text font-medium">Date de fin</span></div><input name="end_date" type="date" className="input input-bordered w-full" value={form.end_date} onChange={handleFieldChange} aria-invalid={!!dateError}/></label>
            <label className="form-control"><div className="label"><span className="label-text font-medium">Heure de fin</span></div><input name="end_time" type="time" className="input input-bordered w-full" value={form.end_time} onChange={handleFieldChange} aria-invalid={!!dateError}/></label>
{dateError && <p role="alert" className="text-sm text-error">{dateError}</p>}
<label className="form-control">
              <div className="label"><span className="label-text font-medium">Lieu *</span></div>
              <input
                name="location_name"
                type="text"
                placeholder="Magic City Club"
                className="input input-bordered"
                value={form.location_name}
                onChange={handleFieldChange}
                required
              />
            </label>

            <label className="form-control">
              <div className="label"><span className="label-text font-medium">Adresse</span></div>
              <input
                name="location_address"
                type="text"
                placeholder="Marcory, Abidjan"
                className="input input-bordered"
                value={form.location_address}
                onChange={handleFieldChange}
              />
            </label>

            <label className="form-control md:col-span-2">
              <div className="label">
                <span className="label-text font-medium">Lien Maps (Google Maps / Waze)</span>
                <span className="label-text-alt text-base-content/50">Optionnel — les participants pourront l&apos;ouvrir depuis l&apos;app</span>
              </div>
              <input
                name="location_url"
                type="url"
                placeholder="https://maps.google.com/?q=..."
                className="input input-bordered w-full"
                value={form.location_url}
                onChange={handleFieldChange}
              />
            </label>

            <label className="form-control md:col-span-2">
              <div className="label">
                <span className="label-text font-medium">Image de l&apos;événement</span>
                <span className="label-text-alt text-base-content/50">JPEG, PNG ou WebP · 5 Mo max</span>
              </div>
              <div className="flex flex-col gap-3">
                {imagePreview && (
                  <div className="relative w-full h-48 rounded-xl overflow-hidden border border-base-300 bg-base-300">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={imagePreview} alt="Aperçu" className="w-full h-full object-cover" />
                    <button
                      type="button"
                      onClick={() => { setImagePreview(''); setImageFile(null); if (fileInputRef.current) fileInputRef.current.value = '' }}
                      className="absolute top-2 right-2 btn btn-xs btn-circle btn-ghost bg-black/50 text-white hover:bg-black/70"
                    >
                      ✕
                    </button>
                  </div>
                )}
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  className="file-input file-input-bordered w-full"
                  onChange={handleImageChange}
                />
              </div>
            </label>

            <label className="form-control md:col-span-2">
              <div className="label"><span className="label-text font-medium">Description</span></div>
              <textarea
                name="description"
                placeholder="Décris ton événement..."
                className="textarea textarea-bordered w-full h-24 resize-none"
                value={form.description}
                onChange={handleFieldChange}
              />
            </label>
          </div>
        </div>
      </div>

        </>
      )}

      {mode === 'create' && <EventLineupPlanner date={form.event_date} onPendingChange={setPendingPlanning} onArtistsChange={setArtists} dates={(schedule.days||[]).map(d=>d.date)} onActivitiesChange={setActivities} />}

      {/* Types de billets */}
      <div id={mode === 'create' ? 'studio-tickets' : undefined} className="card bg-base-200 border border-base-300">
        <div className="card-body gap-4">
          <div className="flex items-center justify-between">
            <h2 className="font-heading font-bold text-lg">Types de billets</h2>
            <button type="button" onClick={() => addTicketType()} className="btn btn-outline btn-primary btn-sm gap-1">
              <svg xmlns="http://www.w3.org/2000/svg" className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
                <line x1="12" y1="5" x2="12" y2="19" /><line x1="5" y1="12" x2="19" y2="12" />
              </svg>
              Ajouter
            </button>
          </div>

          {mode === 'create' && <>
            <p className="text-sm text-[#57534E]">Configure les catégories de billets, les tarifs et les quantités. Un prix de 0 FCFA correspond à un billet gratuit.</p>
            <div className="flex flex-wrap gap-2">
              {['Standard', 'VIP', 'Early Bird', 'Gratuit'].map(preset => <button key={preset} type="button" className="btn btn-outline btn-sm" onClick={() => addTicketType(preset)}>+ {preset}</button>)}
            </div>
            <div className="grid grid-cols-2 gap-2 rounded-lg bg-[#F4F3EF] p-3">
              <div><p className="text-xs text-[#57534E]">Catégories</p><p className="text-xl font-semibold">{ticketTypes.length}</p></div>
              <div><p className="text-xs text-[#57534E]">Quantité totale configurée</p><p className="text-xl font-semibold">{ticketTypes.reduce((sum,t) => sum + (Number.isSafeInteger(t.stock_total) && t.stock_total > 0 ? t.stock_total : 0),0).toLocaleString('fr-FR')}</p></div>
            </div>
            {ticketError && <p role="alert" className="text-sm text-error">{ticketError}</p>}
          </>}
          <div className="flex flex-col gap-4">
            {ticketTypes.map((ticket, idx) => (
              <div key={(ticket as { id?: string }).id ?? `new-${idx}`} className="bg-base-100 rounded-xl p-4 border border-base-300">
                <div className="flex items-center justify-between mb-3">
                  <span className="text-sm font-medium text-base-content/60">{ticket.name.trim() || 'Billet #' + (idx + 1)}</span>
                  {mode === 'create' && <div className="flex flex-wrap gap-1">
                    <button type="button" className="btn btn-ghost btn-sm" onClick={() => duplicateTicket(idx)}>Dupliquer</button>
                    <button type="button" className="btn btn-ghost btn-sm" aria-label="Monter le billet" disabled={idx === 0} onClick={() => moveTicket(idx,-1)}>↑</button>
                    <button type="button" className="btn btn-ghost btn-sm" aria-label="Descendre le billet" disabled={idx === ticketTypes.length-1} onClick={() => moveTicket(idx,1)}>↓</button>
                  </div>}
                  <button
                    type="button"
                    onClick={() => removeTicketType(idx)}
                    className="btn btn-ghost btn-xs text-error"
                    disabled={ticketTypes.length <= 1}
                    title={ticketTypes.length <= 1 ? 'Au moins 1 type de billet requis' : 'Supprimer ce type de billet'}
                  >
                    Supprimer
                  </button>
                </div>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                  <label className="form-control md:col-span-2">
                    <div className="label"><span className="label-text text-xs font-medium">Nom *</span></div>
                    <input
                      type="text"
                      placeholder="Standard"
                      className="input input-bordered input-sm"
                      value={ticket.name}
                      onChange={(e) => handleTicketChange(idx, 'name', e.target.value)}
                      required
                    />
                  </label>
                  <label className="form-control">
                    <div className="label">
                      <span className="label-text text-xs font-medium">Prix (FCFA) *</span>
                      {ticket.price === 0 && (
                        <span className="badge badge-success badge-sm">Gratuit</span>
                      )}
                    </div>
                    <input
                      type="number"
                      min={0}
                      step={mode === 'create' ? 1 : "any"}
                      placeholder="0 = gratuit, sinon montant"
                      className="input input-bordered input-sm"
                      value={ticket.price}
                      onChange={(e) => handleTicketChange(idx, 'price', Number(e.target.value))}
                      required
                    />
                  </label>
                  <label className="form-control">
                    <div className="label"><span className="label-text text-xs font-medium">Stock *</span></div>
                    <input
                      type="number"
                      min={1}
                      step={1}
                      max={2147483647}
                      placeholder="100"
                      className="input input-bordered input-sm"
                      value={ticket.stock_total}
                      onChange={(e) => handleTicketChange(idx, 'stock_total', Number(e.target.value))}
                      required
                    />
                  </label>
                  <label className="form-control md:col-span-2">
                    <div className="label"><span className="label-text text-xs font-medium">Description</span></div>
                    <input
                      type="text"
                      placeholder="Accès général à l'événement"
                      className="input input-bordered input-sm"
                      value={ticket.description}
                      onChange={(e) => handleTicketChange(idx, 'description', e.target.value)}
                    />
                  </label>
                  <label className="form-control md:col-span-2">
                    <div className="label"><span className="label-text text-xs font-medium">Avantages</span></div>
                    <input
                      type="text"
                      placeholder="Open bar inclus"
                      className="input input-bordered input-sm"
                      value={ticket.advantages}
                      onChange={(e) => handleTicketChange(idx, 'advantages', e.target.value)}
                    />
                  </label>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {mode === 'create' && <p className="text-xs text-[#78716C]">Les périodes de vente, accès par journée, billets privés, limites par commande et ordre d’affichage public nécessitent une évolution du stockage et du parcours d’achat. Early Bird est actuellement un nom de catégorie, sans fermeture programmée.</p>}

      {mode === 'create' && <EventRevenueSimulator tickets={ticketTypes} />}

      {/* Actions */}
      {mode === 'create' ? (
        <section id="studio-publication" className="card bg-base-200 border border-base-300">
          <div className="card-body gap-4">
            <h2 className="font-heading font-bold text-lg">Centre de publication</h2>
            <p className="text-sm text-[#57534E]">Vérifie les informations essentielles avant de rendre ton événement visible.</p>
            <div className="rounded-lg bg-[#F4F3EF] p-3">
              <div className="flex justify-between gap-2"><span className="font-semibold">Checklist de publication</span><span>{completedChecks} / {publicationChecks.length}</span></div>
              <progress className="progress progress-primary w-full mt-2" value={completedChecks} max={publicationChecks.length} aria-label="Éléments de publication complétés" />
            </div>
            <ul className="flex flex-col gap-2">
              {publicationChecks.map(check => <li key={check.id} className="flex items-center justify-between gap-2 rounded-lg border border-[#E4E1DC] p-3">
                <span className="flex items-center gap-2"><span aria-hidden="true" className={check.ready?'text-[#16836D]':'text-[#78716C]'}>{check.ready?'✓':'○'}</span>{check.label}<span className="sr-only">{check.ready?' — complet':' — à compléter'}</span></span>
                <button type="button" className="btn btn-ghost btn-sm" onClick={() => document.getElementById(check.id)?.scrollIntoView({block:'start'})}>{check.ready?'Vérifier':'Compléter'}</button>
              </li>)}
            </ul>
            {pendingGallery && <p role="alert" className="text-sm text-error">Efface les photos supplémentaires de démonstration avant de sauvegarder ou publier.</p>}
            {pendingSchedule && <p role="alert" className="text-sm text-error">Efface le calendrier et les indications avancées de démonstration avant de sauvegarder ou publier.</p>}
             {pendingAbout && <p role="alert" className="text-sm text-error">Efface les informations complémentaires de démonstration avant de sauvegarder ou publier.</p>}
             {pendingPlanning && <p role="alert" className="text-sm text-error">Les éléments de programmation locale ne peuvent pas encore être enregistrés. Retire-les avant de sauvegarder ou publier.</p>}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="rounded-lg border border-[#E4E1DC] p-3"><p className="font-semibold">Brouillon</p><p className="text-xs text-[#57534E]">Non visible sur Looga. Le stockage actuel exige encore les informations de base, la date, le lieu et la billetterie.</p></div>
              <div className="rounded-lg border border-[#E4E1DC] p-3"><p className="font-semibold">Publication immédiate</p><p className="text-xs text-[#57534E]">Visible après enregistrement réussi et confirmation.</p></div>
              <div className="rounded-lg border border-[#E4E1DC] p-3 text-[#78716C] sm:col-span-2"><p className="font-semibold">Publication programmée — à venir</p><p className="text-xs">Nécessite un mécanisme serveur de planification.</p></div>
            </div>
            <div className="flex flex-wrap justify-end gap-2">
              <button type="button" className="btn btn-ghost" disabled={busy} onClick={() => router.back()}>Annuler</button>
              <button type="submit" value="draft" className="btn btn-outline" disabled={busy || !online || pendingPlanning || pendingAbout || pendingSchedule || pendingGallery}>Enregistrer en brouillon</button>
              <button type="submit" value="published" className="btn btn-primary" disabled={busy || !online || !canPublish}>Publier maintenant</button>
            </div>
            {busy && <p role="status" className="text-sm">{uploading?'Téléversement de l’image…':cropping?'Recadrage…':'Enregistrement en cours…'}</p>}
            {!canPublish && <p className="text-xs text-[#57534E]">Complète la checklist pour activer la publication.</p>}
          </div>
        </section>
      ) : (
        <div className="flex justify-end gap-3">
          <button type="button" onClick={() => router.back()} className="btn btn-ghost">Annuler</button>
          <button type="submit" className="btn btn-primary min-w-32" disabled={busy}>{loading || uploading ? 'Enregistrement…' : 'Enregistrer'}</button>
        </div>
      )}
      </>}
    </form>
  )

  if (mode === 'edit') return editor

  return (
    <EventStudioWorkspace
      title={form.title}
      category={CATEGORIES.find(c => c.value === form.category)?.label ?? ''}
      image={imagePreview}
      photos={photos}
      date={form.event_date}
      time={form.event_time}
      location={[form.location_name.trim(), city.trim(), country.trim()].filter(Boolean).join(' · ')}
      description={form.description}
      about={about}
      schedule={schedule}
      artists={artists}
      activities={activities}
      tickets={ticketTypes}
    >
      {editor}
    </EventStudioWorkspace>
  )
}
