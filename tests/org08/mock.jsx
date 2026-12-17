let listener
export const usePathname=()=>location.pathname
export default function Link({href,children,onClick}){return <a href={href} onClick={onClick}>{children}</a>}
const actor='lab',agent=location.pathname==='/agent'
let items=location.pathname==='/empty'?[]:[['Looga','looga','Bienvenue sur Looga'],['Équipe','team','Nouvelle mission'],['Événements','events','J-7 avant votre événement !'],['Finances','finance','Anomalie financière détectée'],['Sécurité','security','Mot de passe modifié'],['Ventes','sales','Nouvelle vente !']].map(([body,category,title],i)=>({cursor_id:String(9-i),category,title,body,read_at:i>2?'yes':null,archived:i===1?'yes':null,created:new Date(Date.now()-i*7200000).toISOString(),destination:'message'})).filter(i=>!agent||['security','team','looga'].includes(i.category))
const settings={}
window.notify=()=>{items.unshift({...items[0],cursor_id:'11',title:'Nouvelle alerte de test'});listener()}
const db={auth:{onAuthStateChange:()=>({data:{subscription:{unsubscribe(){}}}})},channel:()=>({on:(a,b,c)=>{listener=c;return{subscribe:s=>s('SUBSCRIBED')}}}),removeChannel(){},rpc:async(name,{op,x}={})=>{
 if(name==='org08_ready')return {data:true}
 if(name==='org08_campaign')return {data:{uid:actor,campaigns:[],organizations:[{id:'lab',name:'Festival Démo'}]}}
 if(op==='preferences')settings[x.key]=x.value
 if(op==='all')items.forEach(i=>i.read_at=true)
 const i=items.find(i=>i.cursor_id===x.id)
 if(i){i.read_at=op!=='unread';i.archived=op==='archive'}
 return {data:{agent,uid:actor,revision:0,settings,items:items.filter(i=>!!i.archived===(x.state==='archive')&&(x.state!=='unread'||!i.read_at)&&(!x.q||i.title.includes(x.q))&&(!x.category||x.category===i.category)),unread:items.filter(i=>!i.read_at&&!i.archived).length}}
}}
export const createClient=()=>db
