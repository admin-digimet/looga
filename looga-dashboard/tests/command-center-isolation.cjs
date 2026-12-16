const test=require('node:test')
const assert=require('node:assert/strict')
const fs=require('node:fs')
const path=require('node:path')
const cp=require('node:child_process')
const ts=require('typescript')
const root=path.resolve(__dirname,'../..')
const read=p=>fs.readFileSync(path.join(root,'looga-dashboard',p),'utf8').replace(/\r\n/g,'\n')
const git=(...args)=>cp.execFileSync('git',args,{cwd:root,encoding:'utf8'}).trim()
function withoutTemporalPreviewAdditions(source){return source.replace('time: string; startAt?: string|null; endAt?: string|null; timezone?: string|null;','time: string;').replace('startAt:data.startAt,endAt:data.endAt,timezone:data.timezone,','').replace('startAt={data.startAt} endAt={data.endAt} timezone={data.timezone} ','')}
const base='22120219a8ddf3c0c96337d62a6b1b2904ac9290'
const m={exports:{}}
new Function('module','exports',ts.transpileModule(read('lib/events/command-center/preview-access.ts'),{compilerOptions:{module:ts.ModuleKind.CommonJS}}).outputText)(m,m.exports)
const {canViewCommandCenterPreview:can,isCommandCenterPreviewPath:exact}=m.exports

// T02.01: remove only the exact independently tested new preview exception.
const teamImport="import { canViewTeamPreview, isTeamPreviewPath } from './lib/team/preview-access'\n\n"
const teamGate="  // T02.01: exact local-only route, before any authentication or business transport.\n  if (isTeamPreviewPath(request.nextUrl.pathname)) {\n    const enabled = (request.method === 'GET' || request.method === 'HEAD') && canViewTeamPreview({\n      nodeEnv: process.env.NODE_ENV,\n      enabled: process.env.LOOGA_TEAM_PREVIEW,\n      vercel: process.env.VERCEL,\n      vercelEnv: process.env.VERCEL_ENV,\n    }, request.nextUrl.hostname, request.headers.get('host'))\n    const headers = { 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex, nofollow' }\n    return enabled ? NextResponse.next({ request, headers }) : new NextResponse(null, { status: 404, headers })\n  }\n"
function withoutTeamGate(source){
 source=require('./org04-guard.cjs')(source)
 assert.equal(source.split(teamImport).length,2)
 assert.equal(source.split(teamGate).length,2)
 return source.replace(teamImport,'').replace(teamGate,'')
}
const teamMod={exports:{}}
new Function('module','exports',ts.transpileModule(read('lib/team/preview-access.ts'),{compilerOptions:{module:ts.ModuleKind.CommonJS}}).outputText)(teamMod,teamMod.exports)
test('local opt-in only, exact path',()=>{
 const ok={nodeEnv:'development',enabled:'1'}
 for(const host of ['localhost','127.0.0.1','[::1]','::1'])assert.equal(can(ok,host),true)
 for(const host of [undefined,'','example.com','localhost.example.com','127.0.0.2','0.0.0.0'])assert.equal(can(ok,host),false)
 for(const env of [{},{nodeEnv:'development'},{...ok,enabled:'true'},{...ok,enabled:'0'},{...ok,nodeEnv:'production'},{...ok,nodeEnv:'test'},{...ok,vercel:'1'},{...ok,vercel:''},{...ok,vercelEnv:'preview'},{...ok,vercelEnv:'production'},{...ok,vercelEnv:''}])assert.equal(can(env,'localhost'),false)
 assert.equal(exact('/command-center-preview'),true)
 for(const p of ['/command-center-preview/','/command-center-preview/child','/command-center-preview-evil','/COMMAND-CENTER-PREVIEW','/events/123','/events-preview','/register-preview','/api/command-center-preview'])assert.equal(exact(p),false)
})
test('only exact authorized changes, original proxy byte identical after removing additions',()=>{
 assert.deepEqual(git('diff','--name-only','--no-renames',base,'29dff9c9b410b59e23a5b36c80d25373eef48ca3').split('\n').sort(),[".github/workflows/organizer-command-center-recipe.yml",".github/workflows/organizer-dashboard-recipe.yml",".github/workflows/organizer-events-recipe.yml","looga-dashboard/app/(command-center)/command-center-preview/command-center.css","looga-dashboard/app/(command-center)/command-center-preview/page.tsx","looga-dashboard/lib/events/command-center/README.md","looga-dashboard/lib/events/command-center/preview-access.ts","looga-dashboard/proxy.ts","looga-dashboard/tests/command-center-browser.cjs","looga-dashboard/tests/command-center-isolation.cjs","looga-dashboard/tests/register-isolation.cjs"])
 const original=cp.execFileSync('git',['show',base+':looga-dashboard/proxy.ts'],{cwd:root,encoding:'utf8'})
 const current=withoutTeamGate(read('proxy.ts'))
 assert.ok(current.includes("import { canViewCommandCenterPreview, isCommandCenterPreviewPath } from './lib/events/command-center/preview-access'\n"));assert.ok(current.includes("  // CC04.01: exact local-only route; no authentication or business transport.\n  if (isCommandCenterPreviewPath(request.nextUrl.pathname)) {\n    const enabled = (request.method === 'GET' || request.method === 'HEAD') && canViewCommandCenterPreview({\n      nodeEnv: process.env.NODE_ENV,\n      enabled: process.env.LOOGA_COMMAND_CENTER_PREVIEW,\n      vercel: process.env.VERCEL,\n      vercelEnv: process.env.VERCEL_ENV,\n    }, request.nextUrl.hostname)\n    const headers = { 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex, nofollow' }\n    return enabled ? NextResponse.next({ request, headers }) : new NextResponse(null, { status: 404, headers })\n  }\n"))
 assert.equal(current.replace("import { canViewCommandCenterPreview, isCommandCenterPreviewPath } from './lib/events/command-center/preview-access'\n",'').replace("  // CC04.01: exact local-only route; no authentication or business transport.\n  if (isCommandCenterPreviewPath(request.nextUrl.pathname)) {\n    const enabled = (request.method === 'GET' || request.method === 'HEAD') && canViewCommandCenterPreview({\n      nodeEnv: process.env.NODE_ENV,\n      enabled: process.env.LOOGA_COMMAND_CENTER_PREVIEW,\n      vercel: process.env.VERCEL,\n      vercelEnv: process.env.VERCEL_ENV,\n    }, request.nextUrl.hostname)\n    const headers = { 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex, nofollow' }\n    return enabled ? NextResponse.next({ request, headers }) : new NextResponse(null, { status: 404, headers })\n  }\n",''),original)
 for(const p of ['app/events-preview','app/dashboard-preview','components/events/preview','components/dashboard/preview'])assert.equal(fs.existsSync(path.join(root,'looga-dashboard',p)),false)
})
test('CC04.01 historical static shell, current CSS scoped',()=>{
 const p=blob('29dff9c9b410b59e23a5b36c80d25373eef48ca3','looga-dashboard/app/(command-center)/command-center-preview/page.tsx')
 assert.match(p,/export const dynamic = 'force-dynamic'/)
 assert.match(p,/robots: \{ index: false, follow: false \}/)
 assert.match(p,/if \(!canViewCommandCenterPreview\([\s\S]*?\)\) notFound\(\)/)
 assert.doesNotMatch(p,/['"]use client['"]|<form|<input|<button|<a\s|fetch\s*\(|supabase|geniuspay|localStorage|sessionStorage/i)
 require('postcss').parse(read('app/(command-center)/command-center-preview/command-center.css')).walkRules(rule=>{for(const s of rule.selectors)assert.match(s.trim(),/^\.cc-preview(?:\s|$)/)})
})
test('proxy blocks mutations and hosted environments before any auth request',async()=>{
 const src=read('proxy.ts')
 let calls=0
 class NextResponse{static json(body,options){return new NextResponse(body,options)}constructor(body,options){this.kind='response';this.status=options.status;this.options=options}static next(options){return {kind:'next',options}}static redirect(url){return {kind:'redirect',url}}}
 const reg={exports:{}}
 new Function('module','exports',ts.transpileModule(read('lib/register/preview-access.ts'),{compilerOptions:{module:ts.ModuleKind.CommonJS}}).outputText)(reg,reg.exports)
 const mod={exports:{}}
 new Function('require','module','exports',ts.transpileModule(src,{compilerOptions:{module:ts.ModuleKind.CommonJS}}).outputText)(n=>n==='@supabase/ssr'?{createServerClient:()=>{calls++;return {auth:{getUser:async()=>({data:{user:null}})}}}}:n==='next/server'?{NextResponse}:n==='./lib/register/preview-access'?reg.exports:n==='./lib/events/command-center/preview-access'?m.exports:n==='./lib/team/preview-access'?teamMod.exports:assert.fail(n),mod,mod.exports)
 const keys=['NODE_ENV','LOOGA_COMMAND_CENTER_PREVIEW','VERCEL','VERCEL_ENV'],old=Object.fromEntries(keys.map(k=>[k,process.env[k]]))
 try{
  process.env.NODE_ENV='development';process.env.LOOGA_COMMAND_CENTER_PREVIEW='1';delete process.env.VERCEL;delete process.env.VERCEL_ENV
  const req=(pathname,method='GET',hostname='localhost')=>({method,url:'http://'+hostname+pathname,nextUrl:{pathname,hostname},cookies:{getAll:()=>[]}})
  for(const method of ['GET','HEAD']){const r=await mod.exports.proxy(req('/command-center-preview',method));assert.equal(r.kind,'next');assert.equal(r.options.headers['Cache-Control'],'no-store');assert.equal(r.options.headers['X-Robots-Tag'],'noindex, nofollow')}
  for(const method of ['POST','PATCH','DELETE','PUT','OPTIONS'])assert.equal((await mod.exports.proxy(req('/command-center-preview',method))).status,404)
  assert.equal((await mod.exports.proxy(req('/command-center-preview','GET','example.com'))).status,404)
  process.env.VERCEL_ENV='preview';assert.equal((await mod.exports.proxy(req('/command-center-preview'))).status,404);delete process.env.VERCEL_ENV
  process.env.NODE_ENV='production';assert.equal((await mod.exports.proxy(req('/command-center-preview'))).status,404)
  assert.equal(calls,0)
  for(const p of ['/events/123','/events-preview','/command-center-preview-evil','/command-center-preview/child','/api/events']){
   const r=await mod.exports.proxy(req(p))
   if(p==='/api/events'){assert.equal(r.status,401);assert.equal(r.options.headers['Cache-Control'],'private, no-store')}
   else assert.equal(r.kind,'redirect')
  }
  assert.equal(calls,5)
 }finally{for(const k of keys)if(old[k]===undefined)delete process.env[k];else process.env[k]=old[k]}
})

test('historical workflow allowlists are extended exactly, no other workflow changes',()=>{
 for(const p of [".github/workflows/organizer-events-recipe.yml",".github/workflows/organizer-dashboard-recipe.yml"]){
  const before=cp.execFileSync('git',['show',base+':'+p],{cwd:root,encoding:'utf8'})
  const current=cp.execFileSync('git',['show','29dff9c9b410b59e23a5b36c80d25373eef48ca3:'+p],{cwd:root,encoding:'utf8'})
  const marker="|^looga-dashboard/next\\.config\\.ts$'"
  const extension="|^looga-dashboard/app/\\(command-center\\)/command-center-preview/(page\\.tsx|command-center\\.css)$|^looga-dashboard/tests/command-center-(isolation|browser)\\.cjs$|^\\.github/workflows/organizer-command-center-recipe\\.yml$|^looga-dashboard/lib/register/INTEGRATION-REALE\\.md$"
  assert.ok(before.includes(marker))
  assert.equal(current,before.replace(marker,()=>extension+marker))
 }
})

const cc01='29dff9c9b410b59e23a5b36c80d25373eef48ca3'
const archive='9b987f80276c4584b3a047e2cc0a4fbb74289294'
const mapping={"EventCommandCenter":"CommandCenter","EventTicketing":"Ticketing","EventParticipants":"Participants","EventEntries":"Entries","EventTeam":"Team","EventStatistics":"Statistics","EventActions":"EventActions"}
const blob=(ref,p)=>cp.execFileSync('git',['show',ref+':'+p],{cwd:root,encoding:'utf8'})
test('CC04.02 exact incremental perimeter; no change to any gate, shell, business model or live route',()=>{
 assert.deepEqual(git('diff','--name-only','--no-renames',cc01,'52304796cdedae5b98a93bda0cfd41c2139688b2').split('\n').sort(),[".github/workflows/organizer-command-center-recipe.yml",".github/workflows/organizer-dashboard-recipe.yml",".github/workflows/organizer-events-recipe.yml","looga-dashboard/components/events/command-center/CommandCenter.tsx","looga-dashboard/components/events/command-center/Entries.tsx","looga-dashboard/components/events/command-center/EventActions.tsx","looga-dashboard/components/events/command-center/Participants.tsx","looga-dashboard/components/events/command-center/Statistics.tsx","looga-dashboard/components/events/command-center/Team.tsx","looga-dashboard/components/events/command-center/Ticketing.tsx","looga-dashboard/components/events/command-center/e14-reference.css","looga-dashboard/lib/events/command-center/README.md","looga-dashboard/tests/command-center-isolation.cjs"])
 for(const p of ['proxy.ts','app/(command-center)/command-center-preview/page.tsx','app/(command-center)/command-center-preview/command-center.css','lib/events/command-center/preview-access.ts','tests/command-center-browser.cjs'])assert.equal(blob('52304796cdedae5b98a93bda0cfd41c2139688b2','looga-dashboard/'+p),blob(cc01,'looga-dashboard/'+p))
 for(const p of ['.github/workflows/organizer-events-recipe.yml','.github/workflows/organizer-dashboard-recipe.yml']){
  const before=blob(cc01,p),marker="|^looga-dashboard/next\\.config\\.ts$'",extension="|^looga-dashboard/components/events/command-center/(CommandCenter|Ticketing|Participants|Entries|Team|Statistics|EventActions)\\.tsx$|^looga-dashboard/components/events/command-center/e14-reference\\.css$"
  assert.ok(before.includes(marker))
  assert.equal(blob('52304796cdedae5b98a93bda0cfd41c2139688b2',p),before.replace(marker,()=>extension+marker))
 }
 const before=blob(cc01,'.github/workflows/organizer-command-center-recipe.yml')
 assert.equal(blob('52304796cdedae5b98a93bda0cfd41c2139688b2','.github/workflows/organizer-command-center-recipe.yml'),before.replace('      - name: Type-check gate\n',()=>"      - name: Historical E14 model regression\n        run: node --test tests/events-*.cjs\n      - name: Type-check recovered components and full project\n        run: npx --no-install tsc --noEmit --incremental false\n      - name: Type-check gate\n"))
})
test('CC04.02 all seven historical components exactly recovered except local import renames',()=>{
 for(const [old,next] of Object.entries(mapping)){
  const original=blob(archive,'looga-dashboard/components/events/preview/'+old+'.tsx')
  const expected=Object.entries(mapping).reduce((s,[a,b])=>s.replaceAll("'./"+a+"'","'./"+b+"'"),original)
  const current=blob('cdda1e1618b07cf064a1c5c201fbc80810c47b15','looga-dashboard/components/events/command-center/'+next+'.tsx')
  assert.equal(current,expected,next)
  assert.doesNotMatch(current,/\b(?:fetch|XMLHttpRequest|sendBeacon|localStorage|sessionStorage|indexedDB|createClient|createServerClient)\s*\(|['"](?:\/api\/|\/events-preview|\/dashboard-preview)|@supabase|geniuspay/i)
  for(const m of current.matchAll(/^import.*?from ['"]([^'"]+)['"]/gm)){
   const spec=m[1]
   assert.ok(spec==='react'||spec==='recharts'||spec.startsWith('@/lib/events/')||Object.values(mapping).includes(spec.slice(2))&&spec.startsWith('./'),spec)
  }
  const parsed=ts.createSourceFile(next+'.tsx',current,ts.ScriptTarget.Latest,true,ts.ScriptKind.TSX)
  assert.equal(parsed.parseDiagnostics.length,0,next)
 }
 assert.equal(read('components/events/command-center/e14-reference.css'),blob(archive,'looga-dashboard/app/events-preview/events-preview.css'))
})
test('Recovered source mounted only in the isolated RC01 preview; historical routes remain retired',()=>{
 const scan=dir=>fs.readdirSync(dir,{withFileTypes:true}).flatMap(e=>e.isDirectory()?scan(path.join(dir,e.name)):[path.join(dir,e.name)])
 const appDir=path.join(root,'looga-dashboard')
 for(const dir of ['app','components','hooks','lib']){
  for(const file of scan(path.join(appDir,dir)).filter(f=>/\.(tsx?|css)$/.test(f)&&!f.startsWith(path.join(appDir,'components/events/command-center')+path.sep))){
   if(file===path.join(appDir,'app/(command-center)/command-center-preview/HybridTabs.tsx'))continue
   const source=fs.readFileSync(file,'utf8')
   assert.doesNotMatch(source,/from\s*['"][^'"]*components\/events\/command-center|import\s*\(\s*['"][^'"]*components\/events\/command-center|e14-reference\.css|from\s*['"][^'"]*\/command-center\/(?:CommandCenter|Ticketing|Participants|Entries|Team|Statistics|EventActions)['"]/i,file)
  }
 }
})

const cc02='52304796cdedae5b98a93bda0cfd41c2139688b2'
test('CC04.03 exact incremental scope; protected runtime and recovered components unchanged',()=>{
 assert.deepEqual(git('diff','--name-only','--no-renames',cc02,'86380c6be5a2f3eca222ca5e48fd5b8bcf7d115b').split('\n').sort(),[".github/workflows/organizer-command-center-recipe.yml",".github/workflows/organizer-dashboard-recipe.yml",".github/workflows/organizer-events-recipe.yml","looga-dashboard/lib/events/command-center/README.md","looga-dashboard/lib/events/command-center/contracts.ts","looga-dashboard/lib/events/command-center/fixtures.ts","looga-dashboard/lib/events/command-center/selectors.ts","looga-dashboard/tests/command-center-isolation.cjs","looga-dashboard/tests/command-center-metrics.cjs"])
 for(const p of ['.github/workflows/organizer-events-recipe.yml','.github/workflows/organizer-dashboard-recipe.yml']){
  const before=blob(cc02,p),marker="|^looga-dashboard/next\\.config\\.ts$'",extension="|^looga-dashboard/tests/command-center-metrics\\.cjs$"
  assert.equal(blob('86380c6be5a2f3eca222ca5e48fd5b8bcf7d115b',p),before.replace(marker,()=>extension+marker))
 }
 const p='.github/workflows/organizer-command-center-recipe.yml'
 assert.equal(blob('86380c6be5a2f3eca222ca5e48fd5b8bcf7d115b',p),blob(cc02,p).replace("      - name: Type-check recovered components and full project\n",()=>"      - name: Shared Command Center contracts and calculations\n        run: node --test tests/command-center-metrics.cjs\n      - name: Type-check recovered components and full project\n"))
})
test('CC04.03 pure contracts, selectors and fixtures only; no runtime transport',()=>{
 for(const file of ['contracts','selectors','fixtures']){
  const source=read('lib/events/command-center/'+file+'.ts')
  assert.doesNotMatch(source,/\b(?:fetch|XMLHttpRequest|sendBeacon|localStorage|sessionStorage|createClient|createServerClient)\s*\(|@supabase|geniuspay|process\.env|Date\.now\(/i)
  for(const m of source.matchAll(/^import.*?from ['"]([^'"]+)['"]/gm))assert.ok(/^\.\.?\//.test(m[1]),m[1])
 }
})

const cc04Base='99663276bdf991b798ae44964a40b36d598eed35'
test('CC04.04 exact changes only; gate and recovered components remain untouched',()=>{
 assert.deepEqual(git('diff','--name-only','--no-renames',cc04Base,'c77dcb1688c1e21e9e777669c64a284c243617f0').split('\n').sort(),[".github/workflows/organizer-dashboard-recipe.yml",".github/workflows/organizer-events-recipe.yml","looga-dashboard/app/(command-center)/command-center-preview/HybridTabs.tsx","looga-dashboard/app/(command-center)/command-center-preview/command-center.css","looga-dashboard/app/(command-center)/command-center-preview/page.tsx","looga-dashboard/lib/events/command-center/README.md","looga-dashboard/lib/events/command-center/navigation.ts","looga-dashboard/tests/command-center-browser.cjs","looga-dashboard/tests/command-center-isolation.cjs","looga-dashboard/tests/register-live-contract.cjs"])
 for(const p of ['proxy.ts','lib/events/command-center/preview-access.ts','lib/events/command-center/contracts.ts','lib/events/command-center/selectors.ts','lib/events/command-center/fixtures.ts','app/(auth)/register/page.tsx','app/(auth)/register/register.css','app/(register)/register-preview/page.tsx','app/(register)/register-preview/register-preview.css','lib/api/auth.ts','lib/supabase/client.ts'])assert.equal(p==='proxy.ts'?withoutTeamGate(read(p)):read(p),blob(cc04Base,'looga-dashboard/'+p))
 const page=read('app/(command-center)/command-center-preview/page.tsx')
 assert.match(page,/if \(!canViewCommandCenterPreview\([\s\S]*?\)\) notFound\(\)/)
 assert.ok(page.indexOf('notFound()')<page.indexOf('const scenarios = listCommandScenarios()'))
 assert.match(page,/export const dynamic = 'force-dynamic'/)
 assert.match(page,/robots: \{ index: false, follow: false \}/)
 const client=read('app/(command-center)/command-center-preview/HybridTabs.tsx')
 assert.doesNotMatch(client,/\b(?:fetch|XMLHttpRequest|sendBeacon|localStorage|sessionStorage|indexedDB|createClient|createServerClient)\s*\(|@supabase|geniuspay|<form|<a\s|<input|useRouter|window\.location/)
 assert.match(client,/role="tablist"/);assert.match(client,/role="tabpanel"/)
 for(const p of ['.github/workflows/organizer-events-recipe.yml','.github/workflows/organizer-dashboard-recipe.yml']){
  const before=blob(cc04Base,p),marker="|^looga-dashboard/next\\.config\\.ts$'",extension="|^looga-dashboard/app/\\(command-center\\)/command-center-preview/HybridTabs\\.tsx$"
  assert.equal(blob('c77dcb1688c1e21e9e777669c64a284c243617f0',p),before.replace(marker,()=>extension+marker))
 }
})
const nav={exports:{}}
new Function('module','exports',ts.transpileModule(read('lib/events/command-center/navigation.ts'),{compilerOptions:{module:ts.ModuleKind.CommonJS}}).outputText)(nav,nav.exports)
test('five spaces, lifecycle defaults and keyboard boundary behavior',()=>{
 const {spaces,accessSpaces,lifecycleContext,nextTabIndex}=nav.exports
 assert.deepEqual(spaces.map(s=>s.id),['overview','information','ticketing','participants','access'])
 assert.deepEqual(accessSpaces.map(s=>s.id),['entries','team'])
 assert.deepEqual(Object.fromEntries(Object.entries(lifecycleContext).map(([k,v])=>[k,[v.initial,v.readOnly]])),{draft:['overview',false],upcoming:['overview',false],live:['access',false],past:['overview',true],cancelled:['overview',true],unknown:['information',true]})
 assert.equal(nextTabIndex(0,5,'ArrowLeft'),4);assert.equal(nextTabIndex(4,5,'ArrowRight'),0);assert.equal(nextTabIndex(2,5,'Home'),0);assert.equal(nextTabIndex(2,5,'End'),4);assert.equal(nextTabIndex(2,5,'Tab'),null);assert.equal(nextTabIndex(-1,5,'Home'),null)
})
test('navigation projection never exposes buyers, payments or metrics',()=>{
 const {navigationScenario}=nav.exports
 assert.deepEqual(navigationScenario('x','label',{kind:'ready',event:{title:'test',category:'concert',location:'Abidjan',startsAt:'2026-12-02T19:00:00Z',endsAt:null,imageUrl:'https://example.invalid/image'},asOf:'2026-12-02T20:00:00Z',lifecycle:'live',metrics:{gross:99}}),{id:'x',label:'label',kind:'ready',title:'test',lifecycle:'live',category:'concert',location:'Abidjan',startsAt:'2026-12-02T19:00:00Z',endsAt:null,asOf:'2026-12-02T20:00:00Z'})
 for(const kind of ['empty','unavailable'])assert.deepEqual(navigationScenario('x','label',{kind,metrics:null}),{id:'x',label:'label',kind})
})

const cc05Base='c77dcb1688c1e21e9e777669c64a284c243617f0'
test('CC04.05 exact perimeter, gate, financial runtime, registration and workflows untouched',()=>{
 assert.deepEqual(git('diff','--name-only','--no-renames',cc05Base,'cdda1e1618b07cf064a1c5c201fbc80810c47b15').split('\n').sort(),["looga-dashboard/app/(command-center)/command-center-preview/HybridTabs.tsx","looga-dashboard/app/(command-center)/command-center-preview/command-center.css","looga-dashboard/app/(command-center)/command-center-preview/page.tsx","looga-dashboard/lib/events/command-center/README.md","looga-dashboard/lib/events/command-center/navigation.ts","looga-dashboard/tests/command-center-browser.cjs","looga-dashboard/tests/command-center-isolation.cjs"])
 for(const p of ['proxy.ts','lib/events/command-center/preview-access.ts','lib/events/command-center/contracts.ts','lib/events/command-center/selectors.ts','lib/events/command-center/fixtures.ts','lib/events/actions.ts','app/(auth)/register/page.tsx','app/(auth)/register/register.css','app/(register)/register-preview/page.tsx','app/(register)/register-preview/register-preview.css','lib/api/auth.ts','lib/supabase/client.ts'])assert.equal(p==='proxy.ts'?withoutTeamGate(read(p)):read(p),blob(cc05Base,'looga-dashboard/'+p))
 const previous=blob(cc05Base,'looga-dashboard/app/(command-center)/command-center-preview/page.tsx')
 const now=blob('cdda1e1618b07cf064a1c5c201fbc80810c47b15','looga-dashboard/app/(command-center)/command-center-preview/page.tsx')
 assert.equal(now,previous.replace('CC04.04</p>','CC04.05</p>').replace('Navigation hybride · cinq espaces.','En-tête événement · navigation hybride.'))
 const client=blob('cdda1e1618b07cf064a1c5c201fbc80810c47b15','looga-dashboard/app/(command-center)/command-center-preview/HybridTabs.tsx')
 assert.match(client,/action\.sensitive\?null:headerSecondaryTarget/)
 assert.match(client,/disabled=\{!target\}/)
 assert.doesNotMatch(client,/window\.open|navigator\.share|navigator\.clipboard|href=|\.submit\(|\.mutate\(/)
})
test('header contextual navigation and unknown dates never enable mutations',()=>{
 const {headerPrimary,headerSecondaryTarget,eventDateLabel,eventCategoryLabel}=nav.exports
 assert.deepEqual(Object.fromEntries(Object.entries(headerPrimary).map(([k,v])=>[k,v.space])),{draft:'information',upcoming:'overview',live:'access',past:'overview',cancelled:'overview',unknown:'information'})
 assert.equal(headerSecondaryTarget('draft','Supprimer le brouillon'),null)
 assert.equal(headerSecondaryTarget('upcoming','Annuler l’événement'),null)
 for(const s of ['past','cancelled','unknown'])for(const a of ['Modifier','Dupliquer','Exporter le bilan','Agents','Billetterie','Prévisualiser'])assert.equal(headerSecondaryTarget(s,a),null)
 assert.deepEqual(headerSecondaryTarget('live','Agents'),{space:'access',access:'team'})
 assert.deepEqual(headerSecondaryTarget('upcoming','Billetterie'),{space:'ticketing'})
 assert.equal(eventDateLabel(null),'À définir');assert.equal(eventDateLabel('bad'),'À définir')
 assert.match(eventDateLabel('2026-12-02T19:00:00Z'),/19:00/)
 assert.equal(eventCategoryLabel('concert'),'Concert');assert.equal(eventCategoryLabel(''),'Catégorie à définir')
})

const rc01Base='cdda1e1618b07cf064a1c5c201fbc80810c47b15'
test('RC01 exact perimeter; live routes, protection, E14 models and canonical contracts unchanged',()=>{
 assert.deepEqual(git('diff','--name-only','--no-renames',rc01Base,'21ae5c28a234463e43029115fdfcf0be71ec1a1d').split('\n').sort(),["looga-dashboard/app/(command-center)/command-center-preview/HybridTabs.tsx","looga-dashboard/app/(command-center)/command-center-preview/command-center.css","looga-dashboard/app/(command-center)/command-center-preview/page.tsx","looga-dashboard/components/events/command-center/Entries.tsx","looga-dashboard/components/events/command-center/Participants.tsx","looga-dashboard/components/events/command-center/Statistics.tsx","looga-dashboard/components/events/command-center/Team.tsx","looga-dashboard/components/events/command-center/Ticketing.tsx","looga-dashboard/lib/events/command-center/README.md","looga-dashboard/lib/events/command-center/fusion.ts","looga-dashboard/tests/command-center-browser.cjs","looga-dashboard/tests/command-center-isolation.cjs"])
 for(const p of ['proxy.ts','lib/events/command-center/preview-access.ts','lib/events/command-center/contracts.ts','lib/events/command-center/selectors.ts','lib/events/command-center/fixtures.ts','lib/events/command-center/navigation.ts','lib/events/metrics.ts','lib/events/entries-model.ts','lib/events/statistics-model.ts','lib/events/participants-model.ts','lib/events/team-model.ts','lib/events/ticketing-model.ts','components/events/command-center/CommandCenter.tsx','components/events/command-center/EventActions.tsx','components/events/EventLivePreview.tsx','app/(dashboard)/events/[id]/page.tsx','app/(auth)/register/page.tsx','app/(auth)/register/register.css'])assert.equal(blob('21ae5c28a234463e43029115fdfcf0be71ec1a1d','looga-dashboard/'+p),blob(rc01Base,'looga-dashboard/'+p))
 const client=blob('21ae5c28a234463e43029115fdfcf0be71ec1a1d','looga-dashboard/app/(command-center)/command-center-preview/HybridTabs.tsx')
 for(const name of ['Ticketing','Participants','Statistics','Entries','Team'])assert.match(client,new RegExp("import "+name+" from '@/components/events/command-center/"+name+"'"))
 assert.match(client,/import EventLivePreview from/)
 assert.match(client,/commandSnapshot\(\{kind:'ready',data:working\}\)/)
 assert.match(client,/if\(context.readOnly\)return/)
 const old=blob(rc01Base,'looga-dashboard/app/(command-center)/command-center-preview/HybridTabs.tsx')
 assert.equal(client.slice(client.indexOf('function EventHeader'),client.indexOf('function Overview')).trim(),old.slice(old.indexOf('function EventHeader'),old.indexOf('function EventSpaces')).trim())
 for(const file of ['app/(command-center)/command-center-preview/HybridTabs.tsx','lib/events/command-center/fusion.ts',...['Ticketing','Participants','Statistics','Entries','Team'].map(n=>'components/events/command-center/'+n+'.tsx')])assert.doesNotMatch(read(file),/\b(?:fetch|XMLHttpRequest|sendBeacon|localStorage|sessionStorage|indexedDB|createClient|createServerClient)\s*\(|@supabase|geniuspay/i)
})

const rc02Base='21ae5c28a234463e43029115fdfcf0be71ec1a1d'
test('RC02 exact scope, existing E14 views, canonical calculations and real paths preserved',()=>{
 assert.deepEqual(git('diff','--name-only','--no-renames',rc02Base,'7f6103dc7b104942a293da2742ed6081f0675245').split('\n').sort(),["looga-dashboard/app/(command-center)/command-center-preview/HybridTabs.tsx","looga-dashboard/app/(command-center)/command-center-preview/command-center.css","looga-dashboard/app/(command-center)/command-center-preview/page.tsx","looga-dashboard/components/events/command-center/Entries.tsx","looga-dashboard/components/events/command-center/EventActions.tsx","looga-dashboard/components/events/command-center/Participants.tsx","looga-dashboard/components/events/command-center/Team.tsx","looga-dashboard/lib/events/command-center/README.md","looga-dashboard/tests/command-center-browser.cjs","looga-dashboard/tests/command-center-isolation.cjs"])
 for(const p of ['lib/events/command-center/preview-access.ts','lib/events/command-center/contracts.ts','lib/events/command-center/selectors.ts','lib/events/command-center/fixtures.ts','lib/events/command-center/navigation.ts','lib/events/command-center/fusion.ts','lib/events/actions.ts','lib/events/metrics.ts','lib/events/entries-model.ts','lib/events/statistics-model.ts','lib/events/participants-model.ts','lib/events/team-model.ts','lib/events/ticketing-model.ts','components/events/command-center/CommandCenter.tsx','components/events/command-center/Ticketing.tsx','components/events/command-center/Statistics.tsx','components/events/command-center/e14-reference.css','components/events/EventLivePreview.tsx','app/(auth)/register/page.tsx','app/(auth)/register/register.css'])assert.equal(['components/events/command-center/Ticketing.tsx','components/events/command-center/Statistics.tsx'].includes(p)?blob('89b2441985cb363d92d54669b070762a1c051b31','looga-dashboard/'+p):p==='components/events/EventLivePreview.tsx'?withoutTemporalPreviewAdditions(read(p)):read(p),blob(rc02Base,'looga-dashboard/'+p))
 assert.match(read('proxy.ts'),/supabase\.auth\.getUser\(\)/)
 const client=read('app/(command-center)/command-center-preview/HybridTabs.tsx'),actions=read('components/events/command-center/EventActions.tsx')
 for(const name of ['Ticketing','Participants','Statistics','Entries','Team','EventActions'])assert.match(client,new RegExp("import "+name+" from '@/components/events/command-center/"+name+"'"))
 assert.match(client,/hybridNavigate=\{onNavigate\}/)
 assert.doesNotMatch(client,/eventActions\[/)
 assert.match(client,/if\(context.readOnly\)return/)
 assert.match(actions,/if\(hybridNavigate\)/)
 assert.match(actions,/action\.sensitive\?null:headerSecondaryTarget/)
 assert.match(actions,/disabled=\{!target\}/)
 assert.match(actions,/if\(target\)\{setMenu\(false\);hybridNavigate/)
 for(const file of ['app/(command-center)/command-center-preview/HybridTabs.tsx',...['EventActions','Participants','Entries','Team'].map(n=>'components/events/command-center/'+n+'.tsx')])assert.doesNotMatch(read(file),/\b(?:fetch|XMLHttpRequest|sendBeacon|localStorage|sessionStorage|indexedDB|createClient|createServerClient)\s*\(|@supabase|geniuspay|window\.open|navigator\.share|navigator\.clipboard/i)
})

const rc03Base='7f6103dc7b104942a293da2742ed6081f0675245'
test('RC03 is evidence only: no application, provider, finance, route, workflow or build configuration change',()=>{
 assert.deepEqual(git('diff','--name-only','--no-renames',rc03Base,'89b2441985cb363d92d54669b070762a1c051b31').split('\n').sort(),["looga-dashboard/lib/events/command-center/README.md","looga-dashboard/tests/command-center-browser.cjs","looga-dashboard/tests/command-center-isolation.cjs","looga-dashboard/tests/command-center-metrics.cjs"])
 for(const dir of ['looga-dashboard/app','looga-dashboard/components','looga-dashboard/lib/events','looga-dashboard/lib/wallet','looga-dashboard/proxy.ts','.github/workflows','looga-webapp','back-office','looga-scan','packages']){
  const changed=git('diff','--name-only','--no-renames',rc03Base,'89b2441985cb363d92d54669b070762a1c051b31','--',dir).split('\n').filter(Boolean)
  assert.deepEqual(changed,dir==='looga-dashboard/lib/events'?['looga-dashboard/lib/events/command-center/README.md']:[],dir)
 }
})

const rc0302Base='89b2441985cb363d92d54669b070762a1c051b31'
test('RC03.02 exact approved scope; all other files including real routes, finance, providers and guards unchanged',()=>{
 assert.deepEqual(git('diff','--name-only','--no-renames',rc0302Base,'1672ad037acca984cc0cda6a5f2efd5591c098f0').split('\n').sort(),["looga-dashboard/app/(command-center)/command-center-preview/HybridTabs.tsx","looga-dashboard/app/(command-center)/command-center-preview/command-center.css","looga-dashboard/app/(command-center)/command-center-preview/page.tsx","looga-dashboard/components/events/command-center/Entries.tsx","looga-dashboard/components/events/command-center/EventActions.tsx","looga-dashboard/components/events/command-center/Participants.tsx","looga-dashboard/components/events/command-center/Statistics.tsx","looga-dashboard/components/events/command-center/Team.tsx","looga-dashboard/components/events/command-center/Ticketing.tsx","looga-dashboard/lib/events/command-center/README.md","looga-dashboard/tests/command-center-browser.cjs","looga-dashboard/tests/command-center-isolation.cjs"])
 const client=read('app/(command-center)/command-center-preview/HybridTabs.tsx')
 assert.match(client,/compactOverview/);assert.match(client,/if\(context.readOnly\)return/)
 assert.match(read('components/events/command-center/Participants.tsx'),/pagination\("haut"\)/)
 assert.match(read('components/events/command-center/EventActions.tsx'),/action\.sensitive\?null:headerSecondaryTarget/)
})

const rc0303Base='1672ad037acca984cc0cda6a5f2efd5591c098f0'
test('RC03.03 evidence only: all application files, workflow definitions, runtime guards and financial contracts unchanged',()=>{
 assert.deepEqual(git('diff','--name-only','--no-renames',rc0303Base,'3a2468d71854033685715fe9476c386288129880').split('\n').sort(),["looga-dashboard/lib/events/command-center/README.md","looga-dashboard/tests/command-center-browser.cjs","looga-dashboard/tests/command-center-isolation.cjs"])
 const script=read('tests/command-center-browser.cjs')
 assert.match(script,/\[320,568\],\[360,640\],\[390,667\],\[667,375\],\[844,390\],\[768,1024\],\[1024,600\],\[1280,720\]/)
 assert.match(script,/assert\.deepEqual\(unexpected,\[\]\)/)
 assert.match(script,/RC0303-matrix\.json/)
})

const f01Base='3a2468d71854033685715fe9476c386288129880'
test('RC03.04 F01 exact scope: local logo CSS and evidence only',()=>{
 assert.deepEqual(git('diff','--name-only','--no-renames',f01Base,'20e354be08b211e014e9446cd5852f69c401f341').split('\n').sort(),["looga-dashboard/app/(command-center)/command-center-preview/command-center.css","looga-dashboard/lib/events/command-center/README.md","looga-dashboard/tests/command-center-browser.cjs","looga-dashboard/tests/command-center-isolation.cjs"])
 const css=read('app/(command-center)/command-center-preview/command-center.css')
 assert.match(css,/\.cc-event-art > span \{[^}]*white-space:nowrap/)
 const script=read('tests/command-center-browser.cjs')
 assert.match(script,/f01LogoFits/);assert.match(script,/f01TabVisible/);assert.match(script,/tabs-open\.png/);assert.match(script,/tabs-closed\.png/)
})

 test('RC04 real Command Center exact scope and authenticated event ownership',()=>{
 const base='168526eb5166af77671c03f2562fb55d24e0d116';const changes=git('diff','--name-only','--no-renames',base,'1a64fb334e7406bada97465565389166660dd0a8').trim().split('\n').filter(Boolean).sort();assert.deepEqual(changes,[".github/workflows/organizer-command-center-recipe.yml",".github/workflows/organizer-dashboard-recipe.yml",".github/workflows/organizer-events-recipe.yml","looga-dashboard/app/(dashboard)/events/[id]/LiveCommandTabs.tsx","looga-dashboard/app/(dashboard)/events/[id]/command-live.css","looga-dashboard/app/(dashboard)/events/[id]/page.tsx","looga-dashboard/components/events/AssignmentsSection.tsx","looga-dashboard/lib/events/command-center/README.md","looga-dashboard/tests/command-center-isolation.cjs","looga-dashboard/tests/command-center-live-browser.cjs","looga-dashboard/tests/team-isolation.cjs"]);
 const s=read('app/(dashboard)/events/[id]/page.tsx'),sales=read('lib/events/command-center/live-sales.ts');assert.match(s,/auth\.getUser\(\)/);assert.match(s,/\.eq\('organizer_id',organizer\.id\)/);assert.match(s,/loadLiveSales\(supabase,id\)/);assert.match(sales,/\.range\(from,from\+999\)/);assert.match(sales,/Number\.isSafeInteger/);assert.doesNotMatch(s,/mockProvider|loadFusionData|command-center-preview/);
 for(const p of ['proxy.ts','app/(dashboard)/events/events-list.css','app/api/events/[id]/assignments/route.ts','app/(dashboard)/team/TeamClient.tsx','app/(dashboard)/team/[id]/page.tsx'])assert.equal(p==='proxy.ts'?require('./org04-guard.cjs')(read(p)):p==='app/(dashboard)/events/events-list.css'?require('./cor-events-guard.cjs')(p,read(p)):blob('dc04efe','looga-dashboard/'+p),blob(base,'looga-dashboard/'+p));
 for(const p of ['app/(dashboard)/events/page.tsx','app/api/events/[id]/route.ts','app/api/events/[id]/stats/route.ts','app/api/events/[id]/scans/route.ts'])assert.match(read(p),/auth\.getUser\(\)/)
 assert.match(read('app/api/events/[id]/route.ts'),/userOwnsEvent\(admin,\s*user\.id,\s*id\)/)
 for(const p of ['app/api/events/[id]/stats/route.ts','app/api/events/[id]/scans/route.ts'])assert.match(read(p),/\.eq\('organizer_id',\s*organizer\.id\)/)
 })

test('RC04 workflow retains historical recipes and runs live sales and participant coverage',()=>{const now=fs.readFileSync(path.join(root,'.github/workflows/organizer-command-center-recipe.yml'),'utf8');assert.match(now,/tests\/live-sales\.cjs/);assert.match(now,/command-center-metrics\.cjs tests\/live-sales\.cjs/);assert.match(now,/tests\/live-participants\.cjs/);assert.match(now,/Live participant access, pagination, aggregates and export/);assert.equal(now.split('  command-center-live:').length,2);assert.match(now,/Functional real route recipe \(synthetic responses only\)/)})
