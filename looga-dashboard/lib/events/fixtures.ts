import type { Dataset, DemoEvent, ScenarioId } from './types'
export const AS_OF='2026-12-02T20:00:00Z'
export const SCENARIOS:ReadonlyArray<{id:ScenarioId;label:string}>=[
{id:'S01',label:'Aucun événement'},{id:'S02',label:'Brouillon incomplet'},{id:'S03',label:'Brouillon complet'},{id:'S04',label:'Publié sans réservation'},{id:'S05',label:'Événement actif'},{id:'S06',label:'Bientôt complet'},{id:'S07',label:'Complet'},{id:'S08',label:'Imminent'},{id:'S09',label:'En cours'},{id:'S10',label:'Passé'},{id:'S11',label:'Annulé'},{id:'S12',label:'Gratuit'},{id:'S13',label:'Multiplaces'},{id:'S14',label:'Nombreux événements'},{id:'S15',label:'Indisponible'}]
function base():Dataset{return {asOf:AS_OF,events:[],ticketTypes:[],reservations:[],agents:[],assignments:[],scans:[]}}
function add(d:Dataset,id:string,title:string,quantity:number,capacity:number,price:number,patch:Partial<DemoEvent>={}){
 const e:DemoEvent={id,title,category:'concert',location:'Abidjan',startsAt:'2026-12-19T19:00:00Z',endsAt:'2026-12-20T02:00:00Z',status:'published',imageUrl:null,configuration:{info:true,location:true,media:true,ticketing:true},...patch}
 d.events.push(e)
 const typeId=id+'-standard';d.ticketTypes.push({id:typeId,eventId:id,name:'Standard',price,capacity})
 for(let i=0;i<quantity;i++)d.reservations.push({id:id+'-r'+i,eventId:id,ticketTypeId:typeId,buyerId:id+'-b'+i,buyerName:'Acheteur '+(i+1),quantity:1,unitPrice:price,confirmedAt:'2026-11-'+String(20+i%11).padStart(2,'0')+'T12:00:00Z',status:'confirmed'})
 return e
}
function addAgents(d:Dataset,eventId:string,count:number){
 for(let i=0;i<count;i++){const id='agent-'+i;if(!d.agents.some(a=>a.id===id))d.agents.push({id,name:'Agent '+(i+1),active:true});d.assignments.push({eventId,agentId:id,assignedAt:'2026-11-19T12:00:00Z',removedAt:null})}
}
function scan(d:Dataset,eventId:string,count:number,at:string,refusals:number){
 for(let i=0;i<count;i++)d.scans.push({id:eventId+'-s'+i,eventId,reservationId:eventId+'-r'+i,agentId:'agent-'+i%4,at,result:'valid',admittedQuantity:1})
 for(let i=0;i<refusals;i++)d.scans.push({id:eventId+'-x'+i,eventId,reservationId:i%2===0?eventId+'-r0':null,agentId:'agent-'+i%4,at,result:i%2===0?'duplicate':'invalid',admittedQuantity:0})
}
export function fixture(id:Exclude<ScenarioId,'S15'>):Dataset{
 const d=base()
 switch(id){
 case 'S01':break
 case 'S02':add(d,'draft','New Year Party',0,0,0,{status:'draft',startsAt:null,endsAt:null,configuration:{info:true,location:false,media:false,ticketing:false}});break
 case 'S03':add(d,'draft','New Year Party',0,200,5000,{status:'draft'});break
 case 'S04':add(d,'babi','Babi Music Festival',0,500,5000);break
 case 'S05':add(d,'babi','Babi Music Festival',240,500,5000);addAgents(d,'babi',2);add(d,'afro','Afro House Night',180,200,5000,{category:'club',startsAt:'2026-12-20T20:00:00Z',endsAt:'2026-12-21T03:00:00Z'});add(d,'brunch','Sunday Brunch',35,150,0,{category:'food',startsAt:'2026-12-27T11:00:00Z',endsAt:'2026-12-27T16:00:00Z'});break
 case 'S06':add(d,'afro','Afro House Night',180,200,5000,{category:'club'});break
 case 'S07':add(d,'babi','Babi Music Festival',500,500,5000);break
 case 'S08':add(d,'babi','Babi Music Festival',240,500,5000,{startsAt:'2026-12-03T19:00:00Z',endsAt:'2026-12-04T02:00:00Z'});break
 case 'S09':add(d,'babi','Babi Music Festival',240,500,5000,{startsAt:'2026-12-02T19:00:00Z',endsAt:'2026-12-03T02:00:00Z'});addAgents(d,'babi',4);scan(d,'babi',185,'2026-12-02T19:42:00Z',8);d.agents.push({id:'reserve-1',name:'Agent 5',active:true},{id:'reserve-2',name:'Agent 6',active:false});break
 case 'S10':add(d,'babi','Babi Music Festival',480,500,5000,{startsAt:'2026-12-01T19:00:00Z',endsAt:'2026-12-02T02:00:00Z'});addAgents(d,'babi',4);scan(d,'babi',452,'2026-12-01T21:00:00Z',12);break
 case 'S11':add(d,'sunset','Sunset Party',12,100,5000,{status:'cancelled'});break
 case 'S12':add(d,'brunch','Sunday Brunch',35,150,0,{category:'food'});break
 case 'S13':add(d,'multi','Group Night',1,10,3333,{startsAt:'2026-12-02T19:00:00Z',endsAt:'2026-12-03T02:00:00Z'});d.reservations[0].quantity=5;addAgents(d,'multi',1);d.scans.push({id:'partial',eventId:'multi',reservationId:'multi-r0',agentId:'agent-0',at:'2026-12-02T19:30:00Z',result:'valid',admittedQuantity:3},{id:'duplicate',eventId:'multi',reservationId:'multi-r0',agentId:'agent-0',at:'2026-12-02T19:31:00Z',result:'duplicate',admittedQuantity:0});break
 case 'S14':for(let i=0;i<65;i++)add(d,'event-'+i,'Événement '+String(i+1).padStart(2,'0'),i%5,100,5000);break
 }
 return d
}
