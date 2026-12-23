'use client'
import LocationPicker from './LocationPicker'
import { coordinateWrite } from '../../../packages/event-ui/coordinates'
import EventGalleryEditor from './EventGalleryEditor'
import type { ProgramActivity } from '@looga/event-ui'
import EventScheduleEditor from './EventScheduleEditor'
import type { ScheduleData } from '@looga/event-ui'
import type { StudioArtist, StudioView } from '../../../packages/event-studio'
import { buildStudioContent, uploadStudioImage } from '@/lib/events/studio-media'
import { CITIES, COUNTRY, cityKey, normalizeCity, splitExistingLocation } from '@/lib/events/cities'
import { CATEGORY_GROUPS as CATEGORIES, categoryGroup, categoryValue, categoryLabel, categoryKeyLabel } from '../../../packages/event-ui/category-catalog'

import { useState, useRef, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import EventStudioWorkspace from './EventStudioWorkspace'
import EventLineupPlanner from './EventLineupPlanner'
import { TicketConfigEditor, CapacityEditor } from './TicketingEditors'
import type { CapacityUsage } from './OccurrenceManager'
import { defaultTicketConfig, defaultTicketCapacity, validateTicketConfig, validateCapacity, unitFees, type TicketCapacity } from '../../../packages/event-ticketing'
import { validateEventDateTime, validateTicketTypes } from '@/lib/api/validateEvent'
import { DEFAULT_TIMEZONE, getLegacyEventFields, toEventTimestamp, validateEventDuration } from '../../../packages/event-time'
import type { Event, EventCategory, EventStatus, CreateEventPayload, CreateTicketTypePayload } from '@/types'


interface EventFormProps {
  event?: Event
  mode: 'create' | 'edit'
  draftOwnerId?: string
  studio?: StudioView
  organizerName?:string
  ticketStats?: {id:string;initial:number;issued:number;held:number;available:number}[] | null
  capacityUsage?: CapacityUsage | null
}

const emptyTicketType: CreateTicketTypePayload = {
  name: '',
  description: '',
  price: 0,
  stock_total: 100,
  advantages: '',
  config: defaultTicketConfig(),
}

export default function EventForm({ event, mode, draftOwnerId, studio, organizerName, ticketStats, capacityUsage }: EventFormProps) {
  const router = useRouter()
  const submitLock = useRef(false)
  const createdDraft = useRef<{id:string;version:string;tickets:string}|null>(null)
  const savedOnServer = useRef(false)
  const creationId = useRef<string | null>(null)
  const [online, setOnline] = useState(true)
  const [recoveryReady, setRecoveryReady] = useState(false)
  const [localStatus, setLocalStatus] = useState('Initialisation de la sauvegarde locale…')
  const draftKey = mode === 'create' && draftOwnerId ? 'looga-studio-draft-v1:' + draftOwnerId : null
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [warning, setWarning] = useState<string | null>(null)
  const [recoveryEventId,setRecoveryEventId]=useState<string|null>(null)
  const [photos,setPhotos]=useState<StudioView['gallery']>(studio?.gallery||[])
  const [coverPath,setCoverPath]=useState(studio?.coverPath)
  const [imageFile, setImageFile] = useState<File | null>(null)
  const [imagePreview, setImagePreview] = useState<string>(studio?.coverUrl || event?.image_url || '')
  const [uploading, setUploading] = useState(false)
  const [mediaError, setMediaError] = useState<string | null>(null)
  const [dateError, setDateError] = useState<string | null>(null)
  const [locationError, setLocationError] = useState<string | null>(null)
  const [artists,setArtists]=useState<StudioArtist[]>(studio?.artists||[])
  const [activities,setActivities]=useState<ProgramActivity[]>(studio?.activities||[])
  const [schedule,setSchedule]=useState<ScheduleData>(studio?.schedule||{})
  const initialStudio=useRef(JSON.stringify({photos,artists,activities,schedule,coverPath}))
  const studioDirty=JSON.stringify({photos,artists,activities,schedule,coverPath})!==initialStudio.current
  const [ticketError, setTicketError] = useState<string | null>(null)
  const [secret,setSecret] = useState(event?.is_location_secret === true)
  const [initialLocation] = useState(() => event ? {...splitExistingLocation(event.location_address ?? ''), city: normalizeCity(event.city) || splitExistingLocation(event.location_address ?? '').city} : {city:'Abidjan',address:''})
  const [city, setCity] = useState(initialLocation.city)
  const [country] = useState(COUNTRY)
  const [latitude,setLatitude] = useState(event?.latitude == null ? '' : String(event.latitude))
  const [longitude,setLongitude] = useState(event?.longitude == null ? '' : String(event.longitude))
  const coordinatesChanged = latitude !== (event?.latitude == null ? '' : String(event.latitude)) || longitude !== (event?.longitude == null ? '' : String(event.longitude))
  const coordinateResult = coordinateWrite(latitude.trim() === '' ? null : latitude, longitude.trim() === '' ? null : longitude)
  const [locationChanged,setLocationChanged] = useState(false)
  const [locationRevision,setLocationRevision] = useState(0)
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
    location_address: initialLocation.address,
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
      config: t.org10_config ?? defaultTicketConfig(),
    })) ?? [{ ...emptyTicketType }],
  )
  const [capacity,setCapacity]=useState<TicketCapacity>(event?.org10_capacity ?? defaultTicketCapacity())
  const initialCapacity=useRef(JSON.stringify(capacity))
  const capacityChanged=JSON.stringify(capacity)!==initialCapacity.current

  const initialTickets = useRef(JSON.stringify(ticketTypes))
  const issuedTypeIds = new Set((event?.ticket_types ?? []).filter(t=>t.stock_remaining<t.stock_total).map(t=>t.id))
  const protectedTicket = (index:number) => {const id=ticketTypes[index]?.id;return Boolean(id && issuedTypeIds.has(id))}
  const lockedTicket = (index:number) => protectedTicket(index)||Boolean(ticketStats?.some(s=>s.id===ticketTypes[index]?.id&&(s.issued>0||s.held>0)))
  const ticketsChanged = JSON.stringify(ticketTypes) !== initialTickets.current
  const initialForm = useRef(JSON.stringify(form))
  const editDirty = mode === 'edit' && (JSON.stringify(form) !== initialForm.current || ticketsChanged || capacityChanged || locationChanged || coordinatesChanged || Boolean(imageFile) || studioDirty)

  type LocalDraft = { form: typeof form; tickets: typeof ticketTypes; capacity?:TicketCapacity; city: string; country: string; hadImage: boolean; hadPlanning: boolean; creationId?:string }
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
        if (!f || !fields.every(k => typeof f[k] === 'string') || !categoryGroup(f.category) || !Array.isArray(data.tickets) || !data.tickets.every((t: CreateTicketTypePayload) => t && typeof t.name==='string' && typeof t.price==='number' && typeof t.stock_total==='number' && (t.description===undefined || typeof t.description==='string') && (t.advantages===undefined || typeof t.advantages==='string')) || typeof data.city!=='string' || typeof data.country!=='string') throw new Error('Brouillon invalide')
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
      localStorage.setItem(draftKey, JSON.stringify({ form: {...form, location_name:'', location_address:'', location_url:'', image_url:'', status:'draft'}, tickets:ticketTypes, capacity, city, country, hadImage:Boolean(imageFile), hadPlanning:studioDirty, creationId:creationId.current }))
      setLocalStatus('Saisies hors lieu précis sauvegardées sur cet appareil.')
    } catch { setLocalStatus('Sauvegarde locale impossible : stockage indisponible ou plein.') }
  }, [draftKey, recoveryReady, form, ticketTypes, capacity, city, country, imageFile, studioDirty])

  useEffect(() => {
    function warn(e: BeforeUnloadEvent) {
      if (!savedOnServer.current && (imageFile || studioDirty || submitLock.current || (mode === 'create' && form.title.trim()) || editDirty)) { e.preventDefault(); e.returnValue = '' }
    }
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [mode, imageFile, studioDirty, form.title, editDirty])

  function restoreDraft() {
    if (!recovery) return
    if(recovery.creationId && /^[0-9a-f-]{36}$/.test(recovery.creationId))creationId.current=recovery.creationId
    setLocationRevision(n=>n+1);setLatitude('');setLongitude('');
    setForm({...recovery.form, location_url:'', image_url:'', status:'draft'})
    setTicketTypes(recovery.tickets.map(t=>({name:t.name,price:t.price,stock_total:t.stock_total,description:t.description,advantages:t.advantages,config:t.config??defaultTicketConfig()})))
    if(recovery.capacity&&!validateCapacity(recovery.capacity))setCapacity(recovery.capacity)
    setCity(CITIES.find(c => cityKey(c) === cityKey(recovery.city)) ?? '')
    if (cityKey(recovery.country) !== cityKey(COUNTRY)) setWarning('Vérifie la ville et le pays du brouillon récupéré.')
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
    {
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
    setCoverPath(undefined)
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
    setCoverPath(undefined)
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
    if (name === 'location_address' || name === 'location_name') { setLocationRevision(n=>n+1); setLocationChanged(true); setLatitude(''); setLongitude(''); setForm(prev=>({...prev,location_url:''})); }
    setForm((prev) => ({ ...prev, [name]: value }))
  }

  const startAt = toEventTimestamp(form.event_date, form.event_time, eventZone)
  const endAt = form.end_date && form.end_time ? toEventTimestamp(form.end_date, form.end_time, eventZone) : null
  const hasEndInput = Boolean(form.end_date || form.end_time)
  const temporalError = !startAt ? 'Renseigne une date de début valide.' : hasEndInput && !endAt ? 'Renseigne une date et une heure de fin valides.' : !validateEventDuration(startAt,endAt) ? 'La fin doit être postérieure au début.' : null
  const eventDates:string[]=[]
  if(/^\d{4}-\d{2}-\d{2}$/.test(form.event_date)){
    const day=new Date(form.event_date+'T00:00:00Z')
    const last=form.end_date||form.event_date
    while(Number.isFinite(day.getTime())&&day.toISOString().slice(0,10)<=last&&eventDates.length<366){
      eventDates.push(day.toISOString().slice(0,10));day.setUTCDate(day.getUTCDate()+1)
    }
  }
  const fullAddress = mode === 'edit' && !locationChanged ? (event?.location_address ?? '') : [form.location_address.trim(), city.trim(), country.trim()].filter(Boolean).join(', ')
  const mapQuery = latitude && longitude ? `${latitude},${longitude}` : [form.location_name.trim(), fullAddress].filter(Boolean).join(', ')
  const googleLink = 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(mapQuery)
  const wazeLink = 'https://www.waze.com/ul?q=' + encodeURIComponent(mapQuery) + '&navigate=yes'
  const locationReady = Boolean(form.location_name.trim() && (CITIES.includes(city) || (mode === 'edit' && !locationChanged && !coordinatesChanged && secret === !!event?.is_location_secret)))

  function handleTicketChange(index: number, field: keyof CreateTicketTypePayload, value: string | number) {
    setTicketError(null)
    setTicketTypes((prev) => prev.map((t, i) => i === index ? { ...t, [field]: value } : t))
  }

  function addTicketType(preset = '') {
    setTicketError(null)
    const style = preset==='VIP'?'vip':preset==='Early Bird'?'early':preset==='Gratuit'?'free':preset==='Standard'?'standard':'custom'
    setTicketTypes(prev => [...prev, { ...emptyTicketType, name: preset, config:{...defaultTicketConfig(),style} }])
  }

  function duplicateTicket(index: number) {
    setTicketTypes(prev => {
      const source = prev[index]
      if (!source) return prev
      const next = [...prev]
      next.splice(index + 1, 0, { name: source.name ? source.name + ' (copie)' : '', description: source.description, price: source.price, stock_total: source.stock_total, advantages: source.advantages, config:structuredClone(source.config??defaultTicketConfig()) })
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
    if (protectedTicket(index)) return
    if (!window.confirm('Retirer ce type de billet ?')) return
    setTicketError(null)
    setTicketTypes((prev) => {
      const next = [...prev]
      next.splice(index, 1)
      return next
    })
  }

  const publicationChecks = [
    { label: 'Informations générales', id: 'studio-info', ready: Boolean(form.title.trim() && form.title.length <= 100 && form.description.trim() && form.category) },
    { label: 'Image principale', id: 'studio-media', ready: Boolean(imageFile || coverPath || form.image_url.trim()) },
    { label: 'Dates et horaires', id: 'studio-dates', ready: !temporalError && !!endAt },
    { label: 'Localisation', id: 'studio-location', ready: locationReady && validLocationLink(form.location_url) },
    { label: 'Billetterie', id: 'studio-tickets', ready: !validateTicketTypes(ticketTypes, true) },
  ]
  const completedChecks = publicationChecks.filter(check => check.ready).length
  const canPublish = completedChecks === publicationChecks.length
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

    if (mode === 'create' && (!form.title.trim() || form.title.length > 100 || (requestedStatus === 'published' && !form.description.trim()))) {
      setError('Renseigne un titre de 100 caractères maximum et, pour publier, une description.')
      document.getElementById('studio-info')?.scrollIntoView({ block: 'start' })
      return
    }

    if (mode === 'create' && requestedStatus === 'published' && !imageFile && !coverPath && !form.image_url.trim()) {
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

    if (!coordinateResult.ok && (mode === 'create' || coordinatesChanged)) {
      setLocationError('Renseigne deux coordonnées GPS valides, ou laisse les deux champs vides.')
      document.getElementById('studio-location')?.scrollIntoView({ block: 'start' })
      return
    }
    if (!locationReady) {
      setLocationError('Renseigne le nom du lieu, la ville et le pays.')
      document.getElementById('studio-location')?.scrollIntoView({ block: 'start' })
      return
    }

    if (form.location_url.trim() && (mode === 'create' || form.location_url !== event?.location_url)) {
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

    if (mode === 'create' || ticketsChanged) {
      const invalidTickets = validateTicketTypes(ticketTypes, mode === 'create')
      if (invalidTickets) {
        setTicketError(invalidTickets)
        document.getElementById('studio-tickets')?.scrollIntoView({ block: 'start' })
        return
      }
    }
    const ticketIssue=validateCapacity(capacity)||ticketTypes.map(t=>validateTicketConfig(t.config??defaultTicketConfig(),t.price)).find(Boolean)
    if(ticketIssue){setTicketError(ticketIssue);document.getElementById('studio-tickets')?.scrollIntoView({block:'start'});return}

    if (requestedStatus === 'published' && (mode==='create'||event?.status==='draft')) {
      if (!canPublish) { setError('Complète les éléments obligatoires avant de publier.'); return }
      if (!window.confirm('Publier cet événement maintenant ? Il deviendra visible sur Looga.')) return
    }
    submitLock.current = true
    setLoading(true)
    setRecoveryEventId(null)
    try {
    const { end_date: _endDate, end_time: _endTime, ...legacyForm } = form
    const submitForm = { ...legacyForm, is_location_secret:secret, expected_updated_at:event?.updated_at, ...(coordinateResult.ok ? coordinateResult.fields : {}), ...(city ? {city} : {}), start_at: startAt, end_at: endAt, timezone: eventZone, status: requestedStatus, image_url: form.image_url, location_name: form.location_name.trim(), location_address: fullAddress, location_url: mode === 'edit' && !locationChanged && !coordinatesChanged && form.location_url === (event?.location_url ?? '') ? form.location_url || googleLink : googleLink }
    const payload: CreateEventPayload = { ...submitForm, ticket_types: ticketTypes, org10_capacity:capacity }

    let eventId=event?.id
    let version=event?.updated_at
    if(mode==='create'){
      if(createdDraft.current){
        if(createdDraft.current.tickets!==JSON.stringify({ticketTypes,capacity}))
          throw new Error('Billetterie modifiée après création du brouillon. Ouvre le brouillon pour la modifier.')
        eventId=createdDraft.current.id
        version=createdDraft.current.version
      } else {
      if(!creationId.current)creationId.current=crypto.randomUUID()
      const res=await fetch('/api/events',{method:'POST',headers:{'Content-Type':'application/json'},
        body:JSON.stringify({...payload,creation_id:creationId.current,status:'draft',image_url:''})})
      const data=await res.json().catch(()=>null)
      if(!res.ok||!data?.id||!data?.updated_at){
        if(data?.eventId)setRecoveryEventId(data.eventId)
        throw new Error(data?.error||'Création du brouillon non confirmée.')
      }
      eventId=data.id
      version=data.updated_at
      createdDraft.current={id:data.id,version:data.updated_at,tickets:JSON.stringify({ticketTypes,capacity})}
      setRecoveryEventId(eventId||null)
      if(draftKey)try{const local=JSON.parse(localStorage.getItem(draftKey)||'{}');localStorage.setItem(draftKey,JSON.stringify({...local,creationId:creationId.current}))}catch{/* local storage unavailable */}
      }
    }
    if(!eventId)throw new Error('Identifiant du brouillon manquant.')
    setUploading(true)
    let finalCover=coverPath
    if(imageFile){
      finalCover=await uploadStudioImage(eventId,imageFile)
      setCoverPath(finalCover);setImageFile(null)
    }
    const content=await buildStudioContent(eventId,{coverPath:finalCover,gallery:photos,artists,activities,schedule})
    setPhotos(previous=>previous.map(p=>{const saved=content.gallery.find(g=>g.id===p.id);return saved?{...p,path:saved.path,file:undefined}:p}))
    setArtists(previous=>previous.map(a=>{const saved=content.artists.find(g=>g.id===a.id);return saved?{...a,portraitPath:saved.portraitPath}:a}))
    setUploading(false)
    const patch: Record<string, unknown> = {...submitForm}
    patch.expected_updated_at=version
    patch.studio_content=content
    if(finalCover)patch.image_url=''
    if (mode === 'edit' && !locationChanged && !coordinatesChanged && secret === !!event?.is_location_secret) {
      for (const field of ['city','location_name','location_address','location_url','latitude','longitude','is_location_secret'])
        delete patch[field]
    }
    const res = await fetch('/api/events/'+eventId, {
      method:'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...patch, ...(mode==='edit'&&(ticketsChanged||capacityChanged) ? {ticket_types:ticketTypes,org10_capacity:capacity} : {}) }),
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

    if (!data.id) throw new Error('Identifiant de confirmation manquant')
    savedOnServer.current = true
    try { if (draftKey) localStorage.removeItem(draftKey) } catch { /* storage unavailable */ }
    router.push(`/events/${eventId}`)
    router.refresh()
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Enregistrement non confirmé. Vérifie le brouillon avant de réessayer.')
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
      {recoveryEventId&&error&&<p><a className="link" href={'/events/'+recoveryEventId+'/edit'}>Reprendre le brouillon enregistré</a></p>}
      {warning && (
        <div className="alert alert-warning text-sm">
          <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4 shrink-0" viewBox="0 0 20 20" fill="currentColor">
            <path fillRule="evenodd" d="M8.257 3.099c.765-1.36 2.722-1.36 3.486 0l5.58 9.92c.75 1.334-.213 2.98-1.742 2.98H4.42c-1.53 0-2.493-1.646-1.743-2.98l5.58-9.92zM11 13a1 1 0 11-2 0 1 1 0 012 0zm-1-8a1 1 0 00-1 1v3a1 1 0 002 0V6a1 1 0 00-1-1z" clipRule="evenodd" />
          </svg>
          <span>{warning}</span>
          <button type="button" className="btn btn-ghost btn-xs ml-auto" onClick={() => setWarning(null)}>✕</button>
        </div>
      )}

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

            {(categoryGroup(form.category)?.keys.length??0)>1&&<label className="form-control md:col-span-2">
              <span className="label-text font-medium">Type d’événement</span>
              <select className="select select-bordered w-full" name="category" value={form.category} onChange={handleFieldChange}>
                {categoryGroup(form.category)?.keys.map(key=><option key={key} value={key}>{categoryKeyLabel(key)}</option>)}
              </select>
            </label>}

            <label className="form-control md:col-span-2">
              <div className="label"><span className="label-text font-medium">Catégorie *</span></div>
              <select name="category" required className="select select-bordered w-full" value={categoryValue(form.category)} onChange={handleFieldChange}>
                {!categoryGroup(form.category) && <option value="">Choisir une catégorie</option>}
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
                required={mode==='edit'&&form.status==='published'} className="textarea textarea-bordered w-full min-h-40 resize-y"
                value={form.description}
                onChange={handleFieldChange}
              />
              <span className="mt-1 text-xs text-[#78716C]">Présentez le concept, l’ambiance et les temps forts de votre événement.</span>
            </label>
          </div>
        </div>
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
      <div className="px-4 pb-4"><EventGalleryEditor photos={photos} onChange={setPhotos} disabled={loading||uploading||cropping}/></div>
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
          <label className="flex items-center gap-3 font-semibold">
            <input type="checkbox" role="switch" className="toggle toggle-primary" checked={secret}
              disabled={!!event && event.status !== 'draft' && !event.is_location_secret}
              onChange={e=>setSecret(e.target.checked)} /> Lieu secret
          </label>
          <p className="text-sm">{secret ? 'Seule la ville sera publique. Le lieu sera révélé aux détenteurs de billets et exclu de la proximité. Ne saisis pas l’adresse dans la description.' : event?.is_location_secret ? 'Attention, enregistrer rendra le lieu public.' : 'Le lieu est public. Le mode secret doit être activé avant publication.'}</p>
          <p className="text-sm text-[#57534E]">Indique où les participants doivent se rendre. Vérifie le lieu sur une carte avant de publier.</p>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <label className="form-control">
              <div className="label"><span className="label-text font-medium">Pays *</span></div>
              <select className="select select-bordered w-full" value={country} aria-label="Pays" onChange={() => {}}><option value={COUNTRY}>{COUNTRY}</option></select>
            </label>
            <label className="form-control">
              <div className="label"><span className="label-text font-medium">Ville *</span></div>
              <span style={{position:'relative',display:'block',width:'100%'}}>
                <select aria-label="Ville" className="select select-bordered w-full" style={{appearance:'none',backgroundImage:'none',paddingRight:38,cursor:'pointer'}} value={city} onChange={e=>{setCity(e.target.value);setLocationChanged(true);setLocationError(null);setLatitude('');setLongitude('');setForm(prev=>({...prev,location_url:''}))}} required={mode === 'create' || locationChanged}>
                  <option value="">{mode === 'edit' && !initialLocation.city ? 'Adresse existante — choisir une ville pour modifier' : 'Choisir une ville'}</option>
                  {CITIES.map(c=><option key={c} value={c}>{c}</option>)}
                </select>
                <svg data-city-chevron="" aria-hidden="true" focusable="false" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#78716C" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" style={{position:'absolute',right:14,top:'50%',transform:'translateY(-50%)',pointerEvents:'none'}}>
                  <path d="m6 9 6 6 6-6"/>
                </svg>
              </span>
            </label>
            <label className="form-control md:col-span-2">
              <div className="label"><span className="label-text font-medium">Nom du lieu *</span></div>
              <input name="location_name" type="text" placeholder="Nom de la salle, du club ou du site" className="input input-bordered w-full" value={form.location_name} onChange={e => { handleFieldChange(e); setLocationError(null) }} required />
            </label>
            <label className="form-control md:col-span-2">
              <div className="label"><span className="label-text font-medium">Adresse et indications complémentaires</span></div>
              <textarea name="location_address" maxLength={500} rows={3} placeholder="Quartier, rue, repère, entrée..." className="textarea textarea-bordered w-full" value={form.location_address} onChange={handleFieldChange} />
            </label>
          </div>
          <LocationPicker key={locationRevision} city={city} latitude={latitude} longitude={longitude} onConfirm={(lat,lng)=>{setLatitude(String(lat));setLongitude(String(lng));setLocationError(null)}} onClear={()=>{setLatitude('');setLongitude('');setForm(prev=>({...prev,location_url:''}))}} />
          {locationError && <p role="alert" className="text-sm text-error">{locationError}</p>}
          <div className="rounded-lg bg-[#F4F3EF] p-3">
            <p className="font-medium">Vérification du lieu</p>
            {locationReady ? <>
              <p className="text-sm mt-1 break-words">{form.location_name.trim()} · {fullAddress}</p>
              <div className="flex flex-wrap gap-2 mt-3">
                <a href={googleLink} target="_blank" rel="noopener noreferrer" className="btn btn-outline">Ouvrir Google Maps</a>
                <a href={wazeLink} target="_blank" rel="noopener noreferrer" className="btn btn-outline">Ouvrir Waze</a>
              </div>
              <p className="text-xs text-[#57534E] mt-2">Itinéraire généré à partir de la position confirmée, ou de l’adresse si aucune position n’est confirmée.</p>
            </> : <p className="text-xs text-[#57534E] mt-1">Renseigne le lieu, la ville et le pays pour générer les liens.</p>}
          </div>
        </div>
      </section>
      <EventLineupPlanner date={form.event_date} dates={eventDates} initialArtists={studio?.artists||[]} initialActivities={studio?.activities||[]} onArtistsChange={setArtists} onActivitiesChange={setActivities} />

      {/* Types de billets */}
      <div id="studio-tickets" className="card bg-base-200 border border-base-300">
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
              {['Standard', 'VIP', 'Early Bird', 'Gratuit', 'Personnalisé'].map(preset => <button key={preset} type="button" className="btn btn-outline btn-sm" onClick={() => addTicketType(preset)}>+ {preset}</button>)}
            </div>
            <div className="grid grid-cols-2 gap-2 rounded-lg bg-[#F4F3EF] p-3">
              <div><p className="text-xs text-[#57534E]">Catégories</p><p className="text-xl font-semibold">{ticketTypes.length}</p></div>
              <div><p className="text-xs text-[#57534E]">Quantité totale configurée</p><p className="text-xl font-semibold">{ticketTypes.reduce((sum,t) => sum + (Number.isSafeInteger(t.stock_total) && t.stock_total > 0 ? t.stock_total : 0),0).toLocaleString('fr-FR')}</p></div>
            </div>
          </>}
          {ticketError && <p role="alert" className="text-sm text-error">{ticketError}</p>}
          <CapacityEditor value={capacity} onChange={setCapacity} usage={capacityUsage}/>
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
                    disabled={ticketTypes.length <= 1 || protectedTicket(idx)}
                    title={protectedTicket(idx) ? 'Billets déjà attribués : suppression protégée' : ticketTypes.length <= 1 ? 'Au moins 1 type de billet requis' : 'Supprimer ce type de billet'}
                  >
                    Supprimer
                  </button>
                </div>
                {ticket.id && <p className="text-xs text-[#57534E] mb-2">
                  {ticketStats?.find(s=>s.id===ticket.id) ? (()=>{const s=ticketStats.find(s=>s.id===ticket.id)!;return 'Émis '+s.issued+' · Bloqués '+s.held+' · Disponibles '+s.available})() : 'Statistiques de stock indisponibles.'}
                </p>}
                <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                  <label className="form-control md:col-span-2">
                    <div className="label"><span className="label-text text-xs font-medium">Nom *</span></div>
                    <input
                      type="text"
                      placeholder="Standard"
                      className="input input-bordered input-sm"
                      value={ticket.name}
                      disabled={lockedTicket(idx)}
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
                      step={1}
                      max={2147483647}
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
                      disabled={lockedTicket(idx)}
                      onChange={(e) => handleTicketChange(idx, 'description', e.target.value)}
                    />
                  </label>
                  {ticket.advantages && <label className="form-control md:col-span-2">
                    <div className="label"><span className="label-text text-xs font-medium">Avantages existants</span></div>
                    <input
                      type="text"
                      placeholder="Open bar inclus"
                      className="input input-bordered input-sm"
                      value={ticket.advantages}
                      disabled={lockedTicket(idx)}
                      onChange={(e) => handleTicketChange(idx, 'advantages', e.target.value)}
                    />
                  </label>}
                </div>
                {Number.isSafeInteger(ticket.price)&&ticket.price>=0&&ticket.price<=2147483647&&
                  <p className="mt-2 text-xs text-[#57534E]">Frais acheteur {unitFees(ticket.price).buyer} FCFA · Commission {unitFees(ticket.price).organizer} FCFA · Net {ticket.price-unitFees(ticket.price).organizer} FCFA</p>}
                <TicketConfigEditor value={ticket.config??defaultTicketConfig()} zone={eventZone} firstDay={form.event_date}
                  rightsLocked={lockedTicket(idx)}
                  onChange={config=>setTicketTypes(prev=>prev.map((t,i)=>i===idx?{...t,config,...(config.style==='free'?{price:0}:{})}:t))}/>
              </div>
            ))}
          </div>
        </div>
      </div>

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
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="rounded-lg border border-[#E4E1DC] p-3"><p className="font-semibold">Brouillon</p><p className="text-xs text-[#57534E]">Non visible sur Looga. Le stockage actuel exige encore les informations de base, la date, le lieu et la billetterie.</p></div>
              <div className="rounded-lg border border-[#E4E1DC] p-3"><p className="font-semibold">Publication immédiate</p><p className="text-xs text-[#57534E]">Visible après enregistrement réussi et confirmation.</p></div>
              <div className="rounded-lg border border-[#E4E1DC] p-3 text-[#78716C] sm:col-span-2"><p className="font-semibold">Publication programmée — à venir</p><p className="text-xs">Nécessite un mécanisme serveur de planification.</p></div>
            </div>
            <div className="flex flex-wrap justify-end gap-2">
              <button type="button" className="btn btn-ghost" disabled={busy} onClick={() => router.back()}>Annuler</button>
              <button type="submit" value="draft" className="btn btn-outline" disabled={busy || !online}>Enregistrer en brouillon</button>
              <button type="submit" value="published" className="btn btn-primary" disabled={busy || !online || !canPublish}>Publier maintenant</button>
            </div>
            {busy && <p role="status" className="text-sm">{uploading?'Téléversement de l’image…':cropping?'Recadrage…':'Enregistrement en cours…'}</p>}
            {!canPublish && <p className="text-xs text-[#57534E]">Complète la checklist pour activer la publication.</p>}
          </div>
        </section>
      ) : (
        <section id="studio-publication" className="card bg-base-200 border border-base-300"><div className="card-body gap-4">
          <h2 className="font-heading font-bold text-lg">Enregistrement et publication</h2>
          <label className="form-control"><span className="label-text font-medium">Statut</span><select name="status" className="select select-bordered w-full" value={form.status} onChange={handleFieldChange}><option value="published">Publié (visible sur l’app)</option><option value="draft">Brouillon (non visible)</option><option value="cancelled">Annulé</option>{form.status==='past'&&<option value="past">Terminé</option>}</select></label>
          <div className="flex flex-wrap justify-end gap-3">
          <button type="button" onClick={() => {if(!editDirty || window.confirm('Quitter sans enregistrer les modifications ?')) router.back()}} className="btn btn-ghost">Annuler</button>
          <button type="submit" className="btn btn-primary" disabled={busy || !online}>{busy?'Enregistrement…':'Enregistrer les modifications'}</button>
          </div></div></section>
      )}
      </>}
    </form>
  )

  return (
    <EventStudioWorkspace
      mode={mode}
      status={form.status}
      dirty={editDirty || (mode==='create' && (!!form.title || studioDirty || !!imageFile))}
      title={form.title}
      category={categoryLabel(form.category)}
      organizerName={organizerName}
      image={imagePreview}
      photos={photos}
      date={form.event_date}
      time={form.event_time}
      startAt={startAt}
      endAt={endAt}
      timezone={eventZone}
      location={secret?['Lieu secret',city].filter(Boolean).join(' · '):[form.location_name.trim(), fullAddress].filter(Boolean).join(' · ')}
      description={form.description}
      schedule={schedule}
      artists={artists}
      activities={activities}
      tickets={ticketTypes}
    >
      {editor}
    </EventStudioWorkspace>
  )
}
