const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),ts=require('typescript')
const root=path.resolve(__dirname,'..')
const transpile=(file)=>{const m={exports:{}};new Function('module','exports',ts.transpileModule(fs.readFileSync(path.join(root,file),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText)(m,m.exports);return m.exports}
const helpers=transpile('lib/events/live-participants.ts')
test('ORG02 paginates past 1,000 rows and keeps buyer, reservation, and place totals distinct',async()=>{
 const pages=Array.from({length:1005},(_,i)=>({id:'t'+i,user_id:'buyer-'+(i%3),reservation_id:'r'+Math.floor(i/2),quantity:i===0?5:1}))
 const all=await helpers.loadAllPages(async(from,to)=>({data:pages.slice(from,to+1),error:null}))
 assert.equal(all.length,1005);assert.deepEqual(helpers.aggregateConfirmedParticipants(all),{buyers:3,reservations:503,places:1009,admissions:null})
})
test('a failed intermediate page and invalid quantities invalidate global indicators',async()=>{
 let calls=0;assert.equal(await helpers.loadAllPages(async()=>++calls===2?{data:null,error:new Error('offline')}:{data:Array.from({length:1000},(_,i)=>({i})),error:null}),null)
 assert.equal(helpers.aggregateConfirmedParticipants([{id:'t',user_id:'u',reservation_id:null,quantity:1.5}]),null)
 assert.equal(helpers.aggregateConfirmedParticipants([{id:'t',user_id:'u',reservation_id:null,quantity:Number.MAX_SAFE_INTEGER},{id:'t2',user_id:'u',reservation_id:null,quantity:1}]),null)
})
test('CSV fields retain numeric values and neutralize formula payloads',()=>{
 assert.equal(helpers.csvCell(10000),'"10000"');assert.equal(helpers.csvCell(helpers.csvSafeText('=HYPERLINK("x")')),'"\'=HYPERLINK(""x"")"')
 assert.equal(helpers.csvSafeText('+cmd'),'\'+cmd');assert.equal(helpers.csvSafeText('  Alice\nBob  '),'Alice Bob')
})

const fixtures=Array.from({length:1005},(_,i)=>({id:'ticket-'+String(i).padStart(4,'0'),event_id:'event-owned',user_id:'buyer-'+(i%4),reservation_id:'reservation-'+Math.floor(i/2),ticket_number:'REF-'+i,quantity:i===0?5:1,total_price:5000,status:i===1?'used':i===1004?'cancelled':'valid',ticket_type_id:'type-a',created_at:new Date(Date.UTC(2026,0,1,0,i)).toISOString(),purchased_at:null,profiles:{name:i===1?'Élodie Acheteuse':'Acheteur '+(i%4)},ticket_types:{id:'type-a',name:'Standard'}}))
function makeRoute({signedIn=true,organizer=true,failAt=null,invalidAt=null,ownEvent=true}={}){
 const file=path.join(root,'app/api/events/[id]/participants/route.ts'),src=fs.readFileSync(file,'utf8')
 class Query{constructor(table){this.table=table;this.rows=table==='organizers'?(organizer?[{id:'org-a',user_id:'user-a'}]:[]):table==='events'?(ownEvent?[{id:'event-owned',organizer_id:'org-a',ticket_types:[{id:'type-a',name:'Standard'}]}]:[]):table==='tickets'?[...fixtures]:[];this.orders=[];this.bounds=null;this.count=false;this.head=false;this.errorAt=null}
  select(_columns,opts){this.count=opts?.count==='exact';this.head=!!opts?.head;return this}
  eq(k,v){this.rows=this.rows.filter(r=>r[k]===v);return this}
  in(k,values){this.rows=this.rows.filter(r=>values.includes(r[k]));return this}
  ilike(key,value){this.nameSearch=key==='profile_search.name'?value.replace(/^%|%$/g,'').toLocaleLowerCase():'';return this}
  or(expression){const term=(expression.match(/ticket_number\.ilike\.\%?([^%,]*)%/)||[])[1]?.toLocaleLowerCase()||this.nameSearch;this.rows=this.rows.filter(r=>String(r.ticket_number).toLocaleLowerCase().includes(term)||String(r.profiles?.name||'').toLocaleLowerCase().includes(this.nameSearch||term));return this}
  order(k,opts){this.orders.push([k,opts?.ascending!==false]);return this}
  range(from,to){this.bounds=[from,to];if(this.table==='tickets'&&from===failAt)this.errorAt=from;if(this.table==='tickets'&&invalidAt!==null)this.rows=this.rows.map((r,i)=>i===invalidAt?{...r,quantity:NaN}:r);return this}
  maybeSingle(){return this.execute(true)}
  execute(single=false){let rows=[...this.rows];for(const [k,asc] of [...this.orders].reverse())rows.sort((a,b)=>String(a[k]??'').localeCompare(String(b[k]??''))*(asc?1:-1));const count=rows.length;if(this.bounds)rows=rows.slice(this.bounds[0],this.bounds[1]+1);if(single)rows=rows.slice(0,1);const error=this.errorAt===null?null:{message:'Synthetic database failure'};return Promise.resolve({data:error?null:this.head?null:single?rows[0]??null:rows,error,count:this.count?count:null})}
  then(resolve,reject){return this.execute().then(resolve,reject)}
 }
 const helperModule=transpile('lib/events/live-participants.ts')
 const mod={exports:{}}
 new Function('require','module','exports',ts.transpileModule(src,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText)(name=>name==='next/server'?{NextResponse:{json:(body,init)=>Response.json(body,init)}}:name==='@/lib/supabase/server'?{createClient:async()=>({auth:{getUser:async()=>({data:{user:signedIn?{id:'user-a'}:null}})},from:(table)=>new Query(table)})}:name==='@/lib/events/live-participants'?helperModule:assert.fail('Unexpected import '+name),mod,mod.exports)
 return mod.exports.GET
}
const request=(query='')=>({nextUrl:{searchParams:new URLSearchParams(query)}})
test('route enforces sign-in, organizer identity, and event ownership before participant reads',async()=>{
 assert.equal((await makeRoute({signedIn:false})(request(),{params:Promise.resolve({id:'event-owned'})})).status,401)
 assert.equal((await makeRoute({organizer:false})(request(),{params:Promise.resolve({id:'event-owned'})})).status,403)
 assert.equal((await makeRoute({ownEvent:false})(request(),{params:Promise.resolve({id:'other-event'})})).status,404)
})
test('route returns complete global totals and filters before deterministic page slicing',async()=>{
 const response=await makeRoute()(request('page=2&category=type-a&status=valid'),{params:Promise.resolve({id:'event-owned'})}),body=await response.json()
 assert.equal(response.status,200);assert.equal(body.rows.length,20);assert.equal(body.total,1003);assert.equal(body.page,2);assert.equal(body.stats.buyers,4);assert.equal(body.stats.reservations,502);assert.equal(body.stats.places,1008);assert.equal(body.stats.admissions,null)
 assert.ok(body.rows.every(r=>r.status==='valid'&&r.category==='Standard'));assert.equal(body.rows[0].reference,'REF-983')
 assert.equal(JSON.stringify(body).includes('buyerId'),false);assert.equal(response.headers.get('cache-control'),'private, no-store')
})
test('route searches buyer and reference, supports used tickets, and exports filtered UTF-8 CSV without formulas',async()=>{
 const get=makeRoute(),params=Promise.resolve({id:'event-owned'})
 let response=await get(request('q=%C3%89lodie&status=used'),{params}),body=await response.json();assert.equal(body.total,1);assert.equal(body.rows[0].buyerName,'Élodie Acheteuse')
 response=await get(request('q=REF-1004&status=cancelled'),{params});body=await response.json();assert.equal(body.total,1);assert.equal(body.rows[0].reference,'REF-1004')
 fixtures[0].profiles.name='=HYPERLINK("https://bad.invalid")'
 response=await get(request('export=csv&q=REF-0'),{params});const bytes=new Uint8Array(await response.arrayBuffer()),csv=new TextDecoder('utf-8',{ignoreBOM:true}).decode(bytes);assert.equal(response.status,200);assert.deepEqual([...bytes.slice(0,3)],[0xef,0xbb,0xbf]);assert.match(csv,/Référence/);assert.match(csv,/"\'=HYPERLINK/);assert.match(csv,/"5";"5000"/);assert.equal(response.headers.get('cache-control'),'private, no-store')
 fixtures[0].profiles.name='Acheteur 0'
})
test('route surfaces interrupted aggregate reads and malformed live rows as unavailable',async()=>{
 let response=await makeRoute({failAt:1000})(request(),{params:Promise.resolve({id:'event-owned'})});assert.equal(response.status,503)
 response=await makeRoute({invalidAt:0})(request(),{params:Promise.resolve({id:'event-owned'})});assert.equal(response.status,503)
})
