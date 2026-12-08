import type {State,Agent,Event,Scan,Invitation,Result} from './contracts'
export const NOW=Date.UTC(2026,11,8,9,0)
export const DAY=86400000
const org='babi-events'
const names=[['kk','Koffi','Kouamé'],['at','Awa','Traoré'],['mk','Mariam','Koné'],['yd','Yann','Diallo'],['fb','Fatou','Bamba'],['jn','Junior',"N’Guessan"],['so','Sarah','Ouattara'],['dy','David','Yao']]
const agents:Agent[]=names.map(([id,first,last],i)=>({id,org,first,last,email:first.toLowerCase()+'@example.com',active:![3,7].includes(i),created:NOW-(i+1)*DAY}))
const event=(id:string,title:string,start:number|null,end:number|null,status:Event['status']):Event=>({id,org,title,start,end,status})
const events=[
 event('babi','Babi Music Festival',Date.UTC(2026,11,19,19),Date.UTC(2026,11,20,2),'upcoming'),
 event('night','Abidjan Night Session',Date.UTC(2026,11,19,21),Date.UTC(2026,11,20,1),'upcoming'),
 event('sunset','Sunset Party',Date.UTC(2026,11,26,17),Date.UTC(2026,11,26,23),'upcoming'),
 event('nye',"New Year's Eve",Date.UTC(2026,11,31,20),Date.UTC(2027,0,1,4),'upcoming'),
 event('morning','Babi Morning Session',NOW-DAY,NOW-DAY+4*3600000,'past'),
 event('sunset-live','Sunset Live',NOW-5*DAY,NOW-5*DAY+5*3600000,'past'),
 event('past-night','Abidjan Night Session · 5 déc.',NOW-3*DAY,NOW-3*DAY+6*3600000,'past'),
 event('draft','Événement en préparation',null,null,'draft'),
 event('cancelled','Concert annulé',NOW+DAY,NOW+DAY+3600000,'cancelled'),
 event('invalid','Dates à vérifier',null,null,'invalid')
]
const counts:Record<string,number[][]>={kk:[[104,3,1],[410,10,5],[1138,28,14],[2312,59,29]],at:[[82,2,1],[297,10,5],[909,27,14],[1720,55,25]],mk:[[39,1,0],[267,9,4],[747,23,10],[1340,40,20]],fb:[[43,1,1],[138,5,2],[411,13,6],[936,30,14]],jn:[[32,1,1],[114,5,3],[395,19,8],[755,30,15]]}
const scans:Scan[]=[]
let n=0
for(const [id,rows] of Object.entries(counts)) rows.forEach((row,b)=>row.forEach((total,r)=>{
 const delta=total-(b?rows[b-1][r]:0),lo=[0,7,30,90][b],hi=[7,30,90,180][b]
 for(let j=0;j<delta;j++){
  const serial=++n, at=NOW-(lo+(j*7+r)% (hi-lo))*DAY-(j%120)*60000
  scans.push({id:'SC-'+serial,org,agent:id,event:['morning','sunset-live','past-night'][serial%3],at,result:(['valid','duplicate','invalid'] as Result[])[r],reference:r===2?null:'BIL-'+serial})
 }
}))
const invitations:Invitation[]=[
 {id:'inv1',org,first:'Alex',last:'Koffi',email:'alex@example.com',event:null,status:'pending',sent:NOW-3600000,expires:NOW+47*3600000,sends:[NOW-3600000]},
 {id:'inv2',org,first:'Emma',last:'Yao',email:'emma@example.com',event:'sunset',status:'pending',sent:NOW-3600000,expires:NOW+47*3600000,sends:[NOW-3600000]}
]
export const scenarios=[['normal','Équipe de référence'],['ET01','Équipe vide'],['ET02','Invitations uniquement'],['ET03','Aucun agent actif'],['ET04','Tous les actifs affectés'],['ET05','Agents disponibles'],['ET06','Aucun événement'],['ET07','Événement sans agent'],['ET08','Événement en cours sans agent'],['ET09','Aucun scan'],['ET10','Recherche sans résultat'],['ET11','Invitation expirée'],['ET12','Invitation annulée'],['ET13','Agent désactivé'],['ET14','Chargement'],['ET15','Erreur globale'],['ET16','Statistiques indisponibles'],['ET17','Hors connexion'],['ET18','Session expirée'],['ET19','Ressource inaccessible'],['ET20','Échec partiel']] as const
export function fixture(scenario='normal'):State{
 const s:State={org,now:NOW,agents:agents.map(a=>({...a})),events:events.map(e=>({...e})),assignments:[['babi','kk'],['babi','at'],['babi','fb'],['babi','jn'],['sunset','kk'],['sunset','at'],['nye','kk']].map(([event,agent])=>({event,agent,enabled:true})),invitations:invitations.map(i=>({...i,sends:[...i.sends]})),scans:[...scans],history:[],serial:100,scenario}
 if(['ET01','ET02'].includes(scenario)){s.agents=[];s.assignments=[];s.scans=[];if(scenario==='ET01')s.invitations=[]}
 if(scenario==='ET03')s.agents=s.agents.map(a=>({...a,active:false}))
 if(scenario==='ET04')s.assignments.push({agent:'mk',event:'sunset',enabled:true},{agent:'so',event:'nye',enabled:true})
 if(scenario==='ET06'){s.events=[];s.assignments=[];s.scans=[];s.invitations=s.invitations.map(i=>({...i,event:null}))}
 if(scenario==='ET08')s.events=s.events.map(e=>e.id==='night'?{...e,status:'live',start:NOW-3600000,end:NOW+3600000}:e)
 if(scenario==='ET09')s.scans=[]
 if(scenario==='ET11')s.invitations[0]={...s.invitations[0],expires:NOW-1,status:'expired'}
 if(scenario==='ET12')s.invitations[0]={...s.invitations[0],status:'cancelled'}
 if(scenario==='ET13')s.agents=s.agents.map(a=>a.id==='kk'?{...a,active:false}:a)
 return s
}
