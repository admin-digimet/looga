import React from 'react'
import {createRoot} from 'react-dom/client'
import EventForm from '../../looga-dashboard/components/events/EventForm'

window.__uploads=[];window.__requests=[];window.confirm=()=>true
const originalFetch=window.fetch.bind(window)
window.fetch=async (input,options={})=>{
  const url=String(input)
  if(url.startsWith('data:')||url.startsWith('blob:'))return originalFetch(input,options)
  if(!url.startsWith('/api/events'))throw new Error('Unexpected request '+url)
  const body=options.body?JSON.parse(options.body):null
  window.__requests.push({url,method:options.method||'GET',body})
  if(options.method==='PATCH'&&window.__failPatch){window.__failPatch=false;return Response.json({error:'Erreur simulée.'},{status:500})}
  const id='11111111-1111-4111-8111-111111111111'
  return Response.json({id,updated_at:'2026-12-22T00:00:00Z'})
}
const editing=new URLSearchParams(location.search).has('edit')
const event={id:'11111111-1111-4111-8111-111111111111',organizer_id:'synthetic',
  title:'Événement synthétique',description:'Description',category:'concerts',event_date:'2030-06-10',event_time:'22:00',
  start_at:'2030-06-10T22:00:00Z',end_at:'2030-06-12T04:00:00Z',timezone:'Africa/Abidjan',
  location_name:'Salle',location_address:'Abidjan',location_url:'',city:'Abidjan',image_url:'',status:'draft',
  updated_at:'2026-12-22T00:00:00Z',ticket_types:[{id:'ticket',name:'Standard',price:0,stock_total:100,stock_remaining:100}]}
createRoot(document.getElementById('lab')).render(editing
  ? <EventForm mode="edit" event={event} organizerName="Organisation synthétique" studio={{
      gallery:[],artists:[{id:'a1',name:'Profil existant',role:'Intervenant'}],activities:[],schedule:{}}}/>
  : <EventForm mode="create" draftOwnerId="synthetic" organizerName="Organisation synthétique"/>)
