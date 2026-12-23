import * as React from 'react'
import {useState} from 'react'
import {createRoot} from 'react-dom/client'
import {TicketConfigEditor,CapacityEditor} from '../../looga-dashboard/components/events/TicketingEditors'
import OccurrenceManager from '../../looga-dashboard/components/events/OccurrenceManager'
import {TicketModal} from '../../looga-webapp/components/TicketModal'
import {defaultTicketConfig,defaultTicketCapacity} from '../../packages/event-ticketing'
import '../../packages/event-ui/styles/index.css'
function Lab(){
  const [config,setConfig]=useState(defaultTicketConfig())
  const [capacity,setCapacity]=useState(defaultTicketCapacity())
  const [open,setOpen]=useState(true)
  const event={id:'synthetic',name:'Festival synthétique',image:'',location:'Abidjan',ticketTypes:[
    {id:'free',name:'Gratuit',price:0,stock:10,soldOut:false,style:'free',state:'available',maxPerOrder:10,orderLimit:10,managed:true},
    {id:'paid',name:'Standard',price:10000,stock:10,soldOut:false,style:'standard',state:'available',maxPerOrder:10,orderLimit:10,managed:true,benefits:['Parking']},
  ]} as any
  if(new URLSearchParams(location.search).get('view')==='webapp')
    return open?<TicketModal event={event} initialTicketId="free" onClose={()=>setOpen(false)}/>:<p>Fermé</p>
  return <main className="pro-event-studio mx-auto max-w-4xl space-y-4 p-3">
    <h1>Billetterie</h1><CapacityEditor value={capacity} onChange={setCapacity}/>
    <TicketConfigEditor value={config} onChange={setConfig} zone="Africa/Abidjan" firstDay="2030-06-10" rightsLocked={false}/>
    <OccurrenceManager eventId="synthetic" zone="Africa/Abidjan" initial={[]} categories={[{id:'occ',name:'Occurrence'}]}/>
  </main>
}
createRoot(document.getElementById('root')!).render(<Lab/>)
