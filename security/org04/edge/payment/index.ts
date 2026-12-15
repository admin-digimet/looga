// Never start a provider transaction on the Test deployment.
import {handler} from '../payment.mjs'
const env=(name:string)=>name==='ALLOW_SANDBOX_CHECKOUT'?undefined:Deno.env.get(name)
Deno.serve((req:Request)=>{
 const path=new URL(req.url).pathname
 if(req.method==='POST' && path.endsWith('/init'))return Response.json({error:'Paiement externe suspendu'},{status:503,headers:{'Cache-Control':'no-store'}})
 const origin=env('LOOGA_TEST_ORIGIN')||'https://qkmfnrwqjmecpkgbjfjk.supabase.co'
 return handler((key:string)=>key==='LOOGA_TEST_ORIGIN'?origin:env(key))(req)
})
