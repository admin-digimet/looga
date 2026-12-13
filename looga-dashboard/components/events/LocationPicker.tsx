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
 function placeMarker(p:Point) {
   if(!map.current||!lib.current)return
   if(marker.current){marker.current.setLatLng([p.latitude,p.longitude]);return}
   const L=lib.current
   marker.current=L.marker([p.latitude,p.longitude],{draggable:true,icon:L.divIcon({className:'looga-location-pin',html:'<span style="display:block;background:#ff5c1a;border:3px solid white;border-radius:50%;width:22px;height:22px;box-shadow:0 2px 5px #555"></span>',iconSize:[22,22],iconAnchor:[11,11]})}).addTo(map.current)
   marker.current.on('dragend',()=>{const v=marker.current?.getLatLng();if(v){const q=parseCoordinates(v.lat,v.lng);if(q)selectRef.current(q)}})
 }
 function select(p:Point) {
   setPoint(p);setConfirmed(false);actions.current.onClear()
   placeMarker(p)
 }
 const selectRef=useRef(select);selectRef.current=select
 useEffect(()=>{
   request.current++;setLoading(false);setError('')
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
   <p className="text-xs opacity-70">Clique sur la carte ou déplace le repère. Tu peux aussi placer le repère au centre. Le fournisseur cartographique reçoit les requêtes de tuiles.</p>
   <button type="button" className="btn btn-primary w-full" disabled={!point||confirmed} onClick={()=>{if(point){actions.current.onConfirm(point.latitude,point.longitude);setConfirmed(true)}}}>Confirmer la position</button>
  </>}
  {confirmed?<p role="status" className="text-sm text-success">Position confirmée</p>:<p role="status" className="text-sm opacity-70">Position non confirmée</p>}
  {(point||confirmed)&&<button type="button" className="btn btn-ghost" onClick={()=>{request.current++;setLoading(false);setPoint(null);setConfirmed(false);marker.current?.remove();marker.current=null;actions.current.onClear()}}>Retirer la position</button>}
  {error&&<p role="alert" className="text-sm text-error">{error}</p>}
 </div>
}
