'use client'
import { useEffect, useRef, useState } from 'react'
import 'leaflet/dist/leaflet.css'
import { parseCoordinates } from '../../../packages/event-ui/coordinates'

type Point = {latitude:number;longitude:number}
type Place = Point & {label:string}
const bounds:Record<string,string> = {'Abidjan':'-4.25,5.20,-3.78,5.55','Assinie':'-3.48,5.02,-3.12,5.23','Grand-Bassam':'-3.85,5.10,-3.55,5.30'}
type Props = {city:string;latitude:string;longitude:string;onConfirm:(lat:number,lng:number)=>void;onClear:()=>void}
const centers:Record<string,[number,number]> = {'Abidjan':[5.345,-4.024],'Assinie':[5.13,-3.29],'Grand-Bassam':[5.20,-3.74]}
export default function LocationPicker({city,latitude,longitude,onConfirm,onClear}:Props) {
 const element=useRef<HTMLDivElement>(null)
 const actions=useRef({onConfirm,onClear})
 actions.current={onConfirm,onClear}
 const map=useRef<any>(null)
 const marker=useRef<any>(null)
 const lib=useRef<any>(null)
 const request=useRef(0)
 const initial=parseCoordinates(latitude,longitude)
 const [point,setPoint]=useState<Point|null>(initial)
 const [confirmed,setConfirmed]=useState(Boolean(initial))
 const [error,setError]=useState('')
 const [open,setOpen]=useState(false)
 const [loading,setLoading]=useState(false)
 const [query,setQuery]=useState('')
 const [results,setResults]=useState<Place[]>([])
 const [searching,setSearching]=useState(false)
 const searchId=useRef(0)
 const lastSearch=useRef(0)
 const searchCache=useRef(new Map<string,Place[]>())
 const current=useRef({city,latitude,longitude})
 current.current={city,latitude,longitude}
 function placeMarker(p:Point) {
   if(!map.current||!lib.current)return
   if(marker.current){marker.current.setLatLng([p.latitude,p.longitude]);return}
   const L=lib.current
   marker.current=L.marker([p.latitude,p.longitude],{draggable:true,icon:L.divIcon({className:'looga-location-pin',html:'<span style="display:block;background:#ff5c1a;border:3px solid white;border-radius:50%;width:22px;height:22px;box-shadow:0 2px 5px #555"></span>',iconSize:[22,22],iconAnchor:[11,11]})}).addTo(map.current)
   marker.current.on('dragend',()=>{const v=marker.current?.getLatLng();if(v){const q=parseCoordinates(v.lat,v.lng);if(q)selectRef.current(q)}})
 }
 function select(p:Point) {
   request.current++;setLoading(false);searchId.current++;setSearching(false);setResults([])
   setPoint(p);setConfirmed(false);actions.current.onClear()
   placeMarker(p)
 }
 const selectRef=useRef(select);selectRef.current=select
 useEffect(()=>{
   request.current++;setLoading(false);setError('');searchId.current++;setSearching(false);setResults([]);setQuery('')
   const p=parseCoordinates(current.current.latitude,current.current.longitude)
   setPoint(p);setConfirmed(Boolean(p))
   if(map.current){if(marker.current){marker.current.remove();marker.current=null}map.current.setView(p?[p.latitude,p.longitude]:centers[city]??centers.Abidjan,13);if(p)placeMarker(p)}
 },[city])
 useEffect(()=>{
   if(!latitude&&!longitude){setConfirmed(false)}
 },[latitude,longitude])
 useEffect(()=>{
  if(!open||!element.current)return
  let disposed=false
  // Leaflet is loaded only in the browser.
  // @ts-expect-error Leaflet 1.9.4 has no bundled TypeScript declarations.
  import('leaflet').then(L=>{
   if(disposed||!element.current)return
   lib.current=L
   const p=parseCoordinates(current.current.latitude,current.current.longitude)
   const m=L.map(element.current).setView(p?[p.latitude,p.longitude]:centers[current.current.city]??centers.Abidjan,13)
   map.current=m
   L.tileLayer(process.env.NEXT_PUBLIC_LOOGA_TILE_URL||'https://tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:19,attribution:'&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'}).addTo(m)
   if(p)placeMarker(p)
   m.on('click',(e:{latlng:{lat:number;lng:number}})=>{const p=parseCoordinates(e.latlng.lat,e.latlng.lng);if(p)selectRef.current(p)})
  }).catch(()=>{if(!disposed)setError('Carte indisponible. Tu peux enregistrer sans position.')})
  return()=>{disposed=true;request.current++;searchId.current++;map.current?.remove();map.current=null;marker.current=null;lib.current=null}
 },[open])
 async function searchPlace(){
   const term=query.trim(), bbox=bounds[city]
   if(term.length<3||!bbox||searching)return
   const key=city+':'+term.toLocaleLowerCase('fr')
   const cached=searchCache.current.get(key)
   setError('');setResults([])
   if(cached){setResults(cached);if(!cached.length)setError('Aucun lieu trouvé. Essaie un autre nom.');return}
   if(Date.now()-lastSearch.current<2000){setError('Réessaie dans quelques secondes.');return}
   lastSearch.current=Date.now()
   const id=++searchId.current;setSearching(true)
   const controller=new AbortController()
   const timer=setTimeout(()=>controller.abort(),10000)
   try{
     const url=new URL(process.env.NEXT_PUBLIC_LOOGA_GEOCODER_URL||'https://photon.komoot.io/api/')
     url.search=new URLSearchParams({q:term,bbox,limit:'6',lang:'fr'}).toString()
     const response=await fetch(url,{signal:controller.signal,credentials:'omit',referrerPolicy:'no-referrer'})
     if(!response.ok)throw new Error('search')
     const data=await response.json()
     if(id!==searchId.current)return
     const [west,south,east,north]=bbox.split(',').map(Number)
     const places:Place[]=[]
     for(const feature of Array.isArray(data.features)?data.features:[]){
       const xy=feature?.geometry?.coordinates, props=feature?.properties
       if(!Array.isArray(xy)||!props)continue
       const p=parseCoordinates(xy[1],xy[0])
       if(!p||p.longitude<west||p.longitude>east||p.latitude<south||p.latitude>north||props.countrycode?.toUpperCase()!=='CI')continue
       const label=[...new Set([props.name,props.street,props.district,props.city,props.state].filter((v:unknown)=>typeof v==='string'&&v.trim()))].join(', ')
       if(label&&!places.some(x=>x.label===label&&x.latitude===p.latitude&&x.longitude===p.longitude))places.push({...p,label})
     }
     if(searchCache.current.size>=40)searchCache.current.clear()
     searchCache.current.set(key,places);setResults(places)
     if(!places.length)setError('Aucun lieu trouvé dans cette zone. Essaie un autre nom ou place le repère manuellement.')
   }catch{if(id===searchId.current)setError('Recherche indisponible. Tu peux toujours sélectionner le lieu sur la carte.')}
   finally{clearTimeout(timer);if(id===searchId.current)setSearching(false)}
 }
 function locate(){
   if(!navigator.geolocation){setError('Localisation indisponible.');return}
   const id=++request.current;setLoading(true);setError('')
   navigator.geolocation.getCurrentPosition(({coords})=>{if(id!==request.current)return;setLoading(false);const p=parseCoordinates(coords.latitude,coords.longitude);if(!p){setError('Position invalide.');return}select(p);map.current?.setView([p.latitude,p.longitude],16)},()=>{if(id!==request.current)return;setLoading(false);setError('Position indisponible. Choisis le lieu sur la carte.')},{timeout:10000,maximumAge:0})
 }
 return <div className="rounded-xl border border-base-300 p-3 space-y-3">
  <div className="font-medium">Position du lieu (facultatif)</div>
  <p className="text-sm opacity-70">Sélectionne l’emplacement exact. Sans position confirmée, l’événement ne figurera pas dans les résultats à proximité.</p>
  {!open?<button type="button" className="btn btn-outline" onClick={()=>setOpen(true)}>{confirmed?'Modifier la position':'Choisir sur la carte'}</button>:<>
   <div className="space-y-2">
    <label htmlFor="looga-place-search" className="text-sm font-medium">Rechercher un lieu à {city}</label>
    <div className="flex flex-wrap gap-2">
     <input id="looga-place-search" className="input input-bordered flex-1 min-w-0" placeholder="Nom du lieu, adresse ou quartier" maxLength={120} value={query} onChange={e=>{setQuery(e.target.value);searchId.current++;setSearching(false);setResults([]);setError('')}} onKeyDown={e=>{if(e.key==='Enter'){e.preventDefault();void searchPlace()}}}/>
     <button type="button" className="btn btn-outline" disabled={searching||query.trim().length<3||!bounds[city]} onClick={()=>void searchPlace()}>{searching?'Recherche…':'Rechercher'}</button>
    </div>
    <p className="text-xs opacity-70">Recherche approximative dans la zone choisie via Photon / OpenStreetMap. Le texte saisi est transmis au fournisseur. Ne saisis pas de données confidentielles.</p>
    {results.length>0&&<div className="border border-base-300 rounded-lg divide-y divide-base-300">{results.map((p,i)=><button key={i} type="button" className="block w-full p-3 text-left hover:bg-base-200" onClick={()=>{if(!map.current){setError('Carte indisponible.');return}setQuery(p.label);select(p);map.current.setView([p.latitude,p.longitude],17)}}>{p.label}</button>)}</div>}
   </div>
   <div className="flex flex-wrap gap-2"><button type="button" className="btn btn-outline" disabled={loading} onClick={locate}>{loading?'Localisation…':'Utiliser ma position actuelle'}</button><button type="button" className="btn btn-outline" onClick={()=>{const p=map.current?.getCenter();if(p){const q=parseCoordinates(p.lat,p.lng);if(q)select(q)}}}>Placer au centre de la carte</button></div>
   <div ref={element} className="w-full rounded-lg relative z-0" style={{height:320}} aria-label="Carte de sélection du lieu"/>
   <p className="text-xs opacity-70">Clique sur la carte ou déplace le repère. Tu peux aussi placer le repère au centre. Le fournisseur cartographique reçoit les requêtes de tuiles.</p>
   <button type="button" className="btn btn-primary w-full" disabled={!point||confirmed} onClick={()=>{if(point){actions.current.onConfirm(point.latitude,point.longitude);setConfirmed(true)}}}>Confirmer la position</button>
  </>}
  {confirmed?<p role="status" className="text-sm text-success">Position confirmée</p>:<p role="status" className="text-sm opacity-70">Position non confirmée</p>}
  {(point||confirmed)&&<button type="button" className="btn btn-ghost" onClick={()=>{request.current++;setLoading(false);setPoint(null);setConfirmed(false);marker.current?.remove();marker.current=null;actions.current.onClear()}}>Retirer la position</button>}
  {error&&<p role="alert" className="text-sm text-error">{error}</p>}
 </div>
}
