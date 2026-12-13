'use client'
import { useEffect, useRef, useState } from 'react'
import 'leaflet/dist/leaflet.css'
import { parseCoordinates } from '../../../packages/event-ui/coordinates'

type Point = {latitude:number;longitude:number}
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
 const current=useRef({city,latitude,longitude})
 current.current={city,latitude,longitude}
 function select(p:Point) {
   setPoint(p);setConfirmed(false);actions.current.onClear()
   if(map.current&&lib.current){
     if(!marker.current) marker.current=lib.current.circleMarker([p.latitude,p.longitude],{radius:9,color:'#fff',weight:3,fillColor:'#ff5c1a',fillOpacity:1}).addTo(map.current)
     else marker.current.setLatLng([p.latitude,p.longitude])
   }
 }
 const selectRef=useRef(select);selectRef.current=select
 useEffect(()=>{
   request.current++;setLoading(false);setError('')
   const p=parseCoordinates(current.current.latitude,current.current.longitude)
   setPoint(p);setConfirmed(Boolean(p))
   if(map.current){if(marker.current){marker.current.remove();marker.current=null}map.current.setView(p?[p.latitude,p.longitude]:centers[city]??centers.Abidjan,13);if(p&&lib.current)marker.current=lib.current.circleMarker([p.latitude,p.longitude],{radius:9,color:'#fff',weight:3,fillColor:'#ff5c1a',fillOpacity:1}).addTo(map.current)}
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
   if(p)marker.current=L.circleMarker([p.latitude,p.longitude],{radius:9,color:'#fff',weight:3,fillColor:'#ff5c1a',fillOpacity:1}).addTo(m)
   m.on('click',(e:{latlng:{lat:number;lng:number}})=>{const p=parseCoordinates(e.latlng.lat,e.latlng.lng);if(p)selectRef.current(p)})
   m.on('moveend',()=>{})
  }).catch(()=>{if(!disposed)setError('Carte indisponible. Tu peux enregistrer sans position.')})
  return()=>{disposed=true;request.current++;map.current?.remove();map.current=null;marker.current=null;lib.current=null}
 },[open])
 function locate(){
   if(!navigator.geolocation){setError('Localisation indisponible.');return}
   const id=++request.current;setLoading(true);setError('')
   navigator.geolocation.getCurrentPosition(({coords})=>{if(id!==request.current)return;setLoading(false);const p=parseCoordinates(coords.latitude,coords.longitude);if(!p){setError('Position invalide.');return}select(p);map.current?.setView([p.latitude,p.longitude],16)},()=>{if(id!==request.current)return;setLoading(false);setError('Position indisponible. Choisis le lieu sur la carte.')},{timeout:10000,maximumAge:0})
 }
 return <div className="rounded-xl border border-base-300 p-3 space-y-3">
  <div className="font-medium">Position du lieu (facultatif)</div>
  <p className="text-sm opacity-70">Sélectionne l’emplacement exact. Sans position confirmée, l’événement ne figurera pas dans les résultats à proximité.</p>
  {!open?<button type="button" className="btn btn-outline" onClick={()=>setOpen(true)}>{confirmed?'Modifier la position':'Choisir sur la carte'}</button>:<>
   <div className="flex flex-wrap gap-2"><button type="button" className="btn btn-outline" disabled={loading} onClick={locate}>{loading?'Localisation…':'Utiliser ma position actuelle'}</button><button type="button" className="btn btn-outline" onClick={()=>{const p=map.current?.getCenter();if(p){const q=parseCoordinates(p.lat,p.lng);if(q)select(q)}}}>Placer au centre de la carte</button></div>
   <div ref={element} className="w-full rounded-lg relative z-0" style={{height:320}} aria-label="Carte de sélection du lieu"/>
   <p className="text-xs opacity-70">Clique sur la carte ou place le repère au centre après déplacement. Le fournisseur cartographique reçoit les requêtes de tuiles.</p>
   <button type="button" className="btn btn-primary w-full" disabled={!point||confirmed} onClick={()=>{if(point){actions.current.onConfirm(point.latitude,point.longitude);setConfirmed(true)}}}>Confirmer la position</button>
  </>}
  {confirmed?<p role="status" className="text-sm text-success">Position confirmée</p>:<p role="status" className="text-sm opacity-70">Position non confirmée</p>}
  {(point||confirmed)&&<button type="button" className="btn btn-ghost" onClick={()=>{request.current++;setLoading(false);setPoint(null);setConfirmed(false);marker.current?.remove();marker.current=null;actions.current.onClear()}}>Retirer la position</button>}
  {error&&<p role="alert" className="text-sm text-error">{error}</p>}
 </div>
}
