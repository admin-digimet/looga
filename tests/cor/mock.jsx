export const useRouter=()=>({push:url=>location.assign(url),refresh:()=>location.reload()})
export const redirect=()=>{throw Error('redirect')}
export default function Link({href,children,prefetch,...props}){return href?<a href={href} {...props}>{children}</a>:null}
const when=n=>new Date(Date.now()-86400000*n).toISOString()
const event={id:'ev',title:'Festival Laguna',event_date:when(-10).slice(0,10),event_time:'19:00',start_at:when(-10),timezone:'Africa/Abidjan',status:'published',ticket_types:[{stock_total:200,stock_remaining:120}],created_at:when(6),updated_at:when(2),location_name:'Abidjan',min_price:0}
export const GET=async()=>Response.json({uid:'me',org:'org',summary:{available:null,gross:32000},entries:[{type:'Vente',date:when(1),net:null}]})
export function createClient(){return {auth:{getUser:()=>({data:{user:{id:'me'}}})},rpc:name=>({data:name==='org06_board'?{history:[]}:[{created_at:when(2)}]}),from:table=>{
 const data={profiles:{name:'Alex Démo'},organizers:{id:'org',name:'Studio Test'},events:[event],tickets:[2,4,1,7,3,5,2,1,4,2,5,1,7,4].map((quantity,i)=>({quantity,event_id:'ev',total_price:quantity*1000,purchased_at:when(i+0.01)})),staff_accounts:[],ticket_scans:[]}[table]
 return new Proxy({data,error:null,count:data.length},{get:(o,k,self)=>k==='then'?undefined:k in o?o[k]:(...args)=>{if(['eq','order','in'].includes(k))window.calls.push([k,...args]);return self}})
}}}
