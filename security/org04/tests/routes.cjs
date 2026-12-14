// Route and adapter tests with injected, offline transports.
const fs=require('node:fs'),path=require('node:path'),test=require('node:test'),assert=require('node:assert/strict')
const ts=require('typescript'),root=path.resolve(__dirname,'../../..')
function moduleAt(name,imports={},send=()=>assert.fail('unexpected network call')){
 const src=fs.readFileSync(path.join(root,name),'utf8')
 const compiled=ts.transpileModule(src,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText
 const out={}
 new Function('exports','require','fetch',compiled)(out,k=>{
  if(Object.hasOwn(imports,k))return imports[k]
  throw Error('Unmapped import '+k)
 },send)
 return out
}
test('NR01 published catalogue, city, search, category and price',async()=>{
 const api=moduleAt('looga-webapp/lib/api/events.ts',{
  '../../../packages/event-ui/coordinates':moduleAt('packages/event-ui/coordinates.ts'),
  '../../../packages/event-ui/city-catalog':moduleAt('packages/event-ui/city-catalog.ts'),
  '../../../packages/event-ui/category-catalog':{},
  '../../../packages/event-time':require(process.env.EVENT_TIME_BUILD),
  '@/lib/api/client':{},'@/lib/constants':{SUPABASE_URL:'https://example.invalid'}
 },async u=>{
  const q=new URL(u).searchParams
  assert.equal(q.get('status'),'eq.published')
  assert.equal(q.get('min_price'),'eq.0')
  assert.match(q.get('category'),/concerts/)
  assert.match(q.get('and'),/Abidjan/)
  assert.match(q.get('and'),/jazz/)
  return Response.json([{id:'a',title:'Jazz',end_at:'2099-01-01T00:00:00Z'},{id:'b',end_at:'2000-01-01T00:00:00Z'}],{headers:{'Content-Range':'0-1/2'}})
 })
 const {data}=await api.searchEvents({cities:['Abidjan'],q:'jazz',price:'free',categories:['concerts']})
 assert.deepEqual(data.map(x=>x.id),['a'])
})
test('NR02 mobile login adapter then historical tickets',async()=>{
 let logged=false
 const apiClient={post:async u=>{assert.equal(u,'/auth/login');logged=true;return {data:{}}},
  get:async u=>{assert(logged);assert.equal(u,'/tickets');return {data:[{id:'past',status:'used'}]}}}
 const auth=moduleAt('looga-client/src/lib/api/auth.ts',{'@/lib/api/client':{apiClient}})
 const mobile=moduleAt('looga-client/src/lib/api/tickets.ts',{'./client':{apiClient},'@/constants/api':{ENDPOINTS:{tickets:'/tickets'}}})
 await auth.login({})
 assert.deepEqual(await mobile.getTickets(),[{id:'past',status:'used'}])
})
test('NR05 Scan unavailable or offline queue never creates admission',async()=>{
 let writes=0
 const supabase={auth:{getUser:async()=>({data:{user:{id:'one'}}})},rpc:async name=>{
  if(name==='scan_online')writes++
  throw Error('offline')
 }}
 const {scanApi}=moduleAt('looga-scan/lib/api/scan.ts',{'expo-modules-core':{},'@/lib/supabase/client':{supabase},'@/lib/store/authStore':{useAuthStore:{getState:()=>({user:{id:'one'}})}}})
 await assert.rejects(scanApi.verify('fixture','event'),/offline/)
 await assert.rejects(scanApi.syncOffline([{}]),/quarantaine/)
 assert.equal(writes,0)
})
test('NR09 admin payout PATCH never calls a writer',async()=>{
 for(const status of ['approved','rejected','paid']){
  let checked=false
  const route=moduleAt('back-office/app/api/admin/payouts/[id]/route.ts',{
   'next/server':{NextResponse:Response},'@/lib/api/admin-guard':{requireAdmin:async()=>{checked=true},AdminAuthError:Error}
  })
  const res=await route.PATCH(new Request('https://example.invalid/',{method:'PATCH',body:JSON.stringify({status})}))
  assert(checked);assert.equal(res.status,409);assert.equal(res.headers.get('Cache-Control'),'private, no-store')
 }
})
test('NR11 Scan account change clears identity, queue scope and admission history',async()=>{
 const zustand={create:require('zustand/vanilla').createStore}
 const {useScanStore}=moduleAt('looga-scan/lib/store/scanStore.ts',{zustand})
 const fake={rpc:async()=>{},auth:{signOut:async()=>{}}}
 const {useAuthStore}=moduleAt('looga-scan/lib/store/authStore.ts',{zustand,'./scanStore':{useScanStore},'@/lib/supabase/client':{supabase:fake}})
 await useAuthStore.getState().login('a',{id:'one'})
 useScanStore.setState({activeEvent:{id:'e'},scope:'a'})
 useScanStore.getState().addScanRecord({status:'valid'})
 assert.equal(useScanStore.getState().scanCount,1)
 await useAuthStore.getState().logout()
 await useAuthStore.getState().login('b',{id:'two'})
 const s=useScanStore.getState()
 assert.equal(s.activeEvent,null);assert.equal(s.scope,null);assert.equal(s.scanCount,0);assert.deepEqual(s.scanHistory,[])
})
