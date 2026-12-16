const test=require('node:test')
const assert=require('node:assert/strict')
const fs=require('node:fs')
const path=require('node:path')
const cp=require('node:child_process')
const ts=require('typescript')
const root=path.resolve(__dirname,'../..')
const read=p=>fs.readFileSync(path.join(root,'looga-dashboard',p),'utf8')
const git=(...args)=>cp.execFileSync('git',args,{cwd:root,encoding:'utf8'})
function historical(p){
 if(p==='proxy.ts')return require('./org04-guard.cjs')(read(p))
 const apis=['app/api/team/route.ts','app/api/team/[id]/route.ts','app/api/events/[id]/assignments/route.ts']
 if(apis.includes(p))return git('show','dc04efe:looga-dashboard/'+p)
 if(p==='app/(dashboard)/events/events-list.css')return require('./cor-events-guard.cjs')(p,read(p))
 if(p==='app/(dashboard)/events/page.tsx'){
   assert.equal(require('./cor-events-guard.cjs')(p,read(p)),git('show','dc04efe:looga-dashboard/'+p))
   return git('show','168526e:looga-dashboard/'+p)
 }
 return read(p)
}
const base='20e354be08b211e014e9446cd5852f69c401f341'
const imp="import { canViewTeamPreview, isTeamPreviewPath } from './lib/team/preview-access'\n\n"
const gate="  // T02.01: exact local-only route, before any authentication or business transport.\n  if (isTeamPreviewPath(request.nextUrl.pathname)) {\n    const enabled = (request.method === 'GET' || request.method === 'HEAD') && canViewTeamPreview({\n      nodeEnv: process.env.NODE_ENV,\n      enabled: process.env.LOOGA_TEAM_PREVIEW,\n      vercel: process.env.VERCEL,\n      vercelEnv: process.env.VERCEL_ENV,\n    }, request.nextUrl.hostname, request.headers.get('host'))\n    const headers = { 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex, nofollow' }\n    return enabled ? NextResponse.next({ request, headers }) : new NextResponse(null, { status: 404, headers })\n  }\n"
const load=(p,requireMock)=>{const m={exports:{}};new Function('require','module','exports',ts.transpileModule(read(p),{compilerOptions:{module:ts.ModuleKind.CommonJS}}).outputText)(requireMock||(()=>assert.fail('Unexpected import')),m,m.exports);return m.exports}
const team=load('lib/team/preview-access.ts')
test('exact opt-in, method-independent host guard, deny all other environments',()=>{
 const ok={nodeEnv:'development',enabled:'1'}
 for(const h of ['localhost','127.0.0.1','[::1]'])for(const port of ['',':3100'])assert.equal(team.canViewTeamPreview(ok,h,h+port),true)
 assert.equal(team.canViewTeamPreview(ok,'::1','[::1]:3100'),true)
 for(const h of [undefined,'','example.invalid','localhost.example.invalid','127.0.0.2','0.0.0.0'])assert.equal(team.canViewTeamPreview(ok,h,'localhost'),false)
 for(const h of [undefined,null,'','example.invalid','localhost.example.invalid','127.0.0.2','localhost@evil.invalid','evil.invalid@localhost','localhost/path','localhost:abc','localhost,localhost'])assert.equal(team.canViewTeamPreview(ok,'localhost',h),false)
 for(const env of [{},{nodeEnv:'development'},{...ok,enabled:'0'},{...ok,enabled:'true'},{...ok,nodeEnv:'production'},{...ok,nodeEnv:'test'},{...ok,vercel:'1'},{...ok,vercel:''},{...ok,vercelEnv:'preview'},{...ok,vercelEnv:''}])assert.equal(team.canViewTeamPreview(env,'localhost','localhost'),false)
 assert.equal(team.isTeamPreviewPath('/team-preview'),true)
 for(const p of ['/team','/team/id','/team-preview/','/team-preview/child','/team-preview-evil','/TEAM-PREVIEW','/api/team-preview','/register-preview','/command-center-preview'])assert.equal(team.isTeamPreviewPath(p),false)
})
test('exact T02.01 scope; proxy byte-identical outside its new gate',()=>{
 const expected=[".github/workflows/organizer-dashboard-recipe.yml",".github/workflows/organizer-events-recipe.yml",".github/workflows/organizer-team-recipe.yml","looga-dashboard/app/(team-preview)/team-preview/page.tsx","looga-dashboard/app/(team-preview)/team-preview/team.css","looga-dashboard/lib/team/README.md","looga-dashboard/lib/team/preview-access.ts","looga-dashboard/proxy.ts","looga-dashboard/tests/command-center-isolation.cjs","looga-dashboard/tests/register-isolation.cjs","looga-dashboard/tests/register-live-contract.cjs","looga-dashboard/tests/team-browser.cjs","looga-dashboard/tests/team-isolation.cjs"]
 assert.deepEqual(git('diff','--name-only','--no-renames',base,'1a5d472be79666093551257a4bd50e1343e80684').trim().split('\n').sort(),expected)
 const src=require('./org04-guard.cjs')(read('proxy.ts'))
 assert.equal(src.split(imp).length,2);assert.equal(src.split(gate).length,2)
 assert.equal(src.replace(imp,'').replace(gate,''),git('show',base+':looga-dashboard/proxy.ts'))
 assert.ok(src.indexOf('if (isTeamPreviewPath')<src.indexOf('createServerClient('))
 for(const p of ['.github/workflows/organizer-events-recipe.yml','.github/workflows/organizer-dashboard-recipe.yml']){
  const old=git('show',base+':'+p),marker="|^looga-dashboard/next\\.config\\.ts$'",extension="|^looga-dashboard/app/\\(team-preview\\)/team-preview/(page\\.tsx|team\\.css)$|^looga-dashboard/lib/team/(preview-access\\.ts|README\\.md)$|^looga-dashboard/tests/team-(isolation|browser)\\.cjs$|^\\.github/workflows/organizer-team-recipe\\.yml$"
  assert.equal(old.split(marker).length,2)
  assert.equal(git('show','1a5d472be79666093551257a4bd50e1343e80684:'+p),old.replace(marker,()=>extension+marker))
 }
})
test('protected server entry; scoped CSS and no business transport',()=>{
 const p=read('app/(team-preview)/team-preview/page.tsx')
 assert.match(p,/export const dynamic = 'force-dynamic'/)
 assert.match(p,/robots: \{ index: false, follow: false \}/)
 assert.match(p,/if \(!canViewTeamPreview\([\s\S]*?\)\) notFound\(\)/)
 assert.doesNotMatch(p,/use client|<form|<input|<button|<a\s|fetch\s*\(|supabase|geniuspay|localStorage|sessionStorage/i)
 const ast=ts.createSourceFile('page.tsx',p,ts.ScriptTarget.Latest,true,ts.ScriptKind.TSX)
 assert.equal(ast.parseDiagnostics.length,0)
 assert.deepEqual(ast.statements.filter(ts.isImportDeclaration).map(n=>n.moduleSpecifier.text),['next','next/headers','next/navigation','@/lib/team/preview-access','@/components/team/TeamWorkspace','./team.css'])
 const css=read('app/(team-preview)/team-preview/team.css')
 const parsed=require('postcss').parse(css)
 parsed.walkAtRules(r=>assert.equal(r.name,'media'))
 parsed.walkRules(r=>{for(const s of r.selectors){assert.match(s.trim(),/^\.team-preview(?:\s|$)/);assert.doesNotMatch(s,/[+~|\\]/)}})
})
test('actual proxy: preview gates, existing routes and auth behavior',async()=>{
 let calls=0
 class NextResponse{static json(body,options){return new NextResponse(body,options)}constructor(body,options){this.kind='response';this.status=options.status;this.options=options}static next(options){return {kind:'next',options}}static redirect(url){return {kind:'redirect',url}}}
 const reg=load('lib/register/preview-access.ts'),cc=load('lib/events/command-center/preview-access.ts')
 const mod=load('proxy.ts',n=>n==='@supabase/ssr'?{createServerClient:()=>{calls++;return {auth:{getUser:async()=>({data:{user:null}})}}}}:n==='next/server'?{NextResponse}:n==='./lib/register/preview-access'?reg:n==='./lib/events/command-center/preview-access'?cc:n==='./lib/team/preview-access'?team:assert.fail(n))
 const keys=['NODE_ENV','LOOGA_TEAM_PREVIEW','LOOGA_REGISTER_PREVIEW','LOOGA_COMMAND_CENTER_PREVIEW','VERCEL','VERCEL_ENV'],old=Object.fromEntries(keys.map(k=>[k,process.env[k]]))
 const req=(pathname,method='GET',hostname='localhost',host=hostname)=>({method,url:'http://'+hostname+pathname,nextUrl:{pathname,hostname},headers:{get:n=>n==='host'?host:null},cookies:{getAll:()=>[]}})
 try{
  process.env.NODE_ENV='development';process.env.LOOGA_TEAM_PREVIEW='1';process.env.LOOGA_REGISTER_PREVIEW='1';process.env.LOOGA_COMMAND_CENTER_PREVIEW='1';delete process.env.VERCEL;delete process.env.VERCEL_ENV
  for(const method of ['GET','HEAD']){const r=await mod.proxy(req('/team-preview',method));assert.equal(r.kind,'next');assert.equal(r.options.headers['Cache-Control'],'no-store');assert.equal(r.options.headers['X-Robots-Tag'],'noindex, nofollow')}
  for(const method of ['POST','PUT','PATCH','DELETE','OPTIONS'])assert.equal((await mod.proxy(req('/team-preview',method))).status,404)
  assert.equal((await mod.proxy(req('/team-preview','GET','localhost','example.invalid'))).status,404)
  for(const p of ['/register-preview','/command-center-preview'])assert.equal((await mod.proxy(req(p))).kind,'next')
  process.env.VERCEL='1';for(const p of ['/team-preview','/register-preview','/command-center-preview'])assert.equal((await mod.proxy(req(p))).status,404);delete process.env.VERCEL
  process.env.NODE_ENV='production';assert.equal((await mod.proxy(req('/team-preview'))).status,404)
  assert.equal(calls,0)
  for(const p of ['/team','/team/id','/api/team','/payouts','/events','/team-preview-evil']){
   const r=await mod.proxy(req(p))
   if(p==='/api/team'){assert.equal(r.status,401);assert.equal(r.options.headers['Cache-Control'],'private, no-store')}
   else assert.equal(r.kind,'redirect')
  }
  assert.equal(calls,6)
 }finally{for(const k of keys)if(old[k]===undefined)delete process.env[k];else process.env[k]=old[k]}
})

test('accelerated changes limited to team; no real providers or routes',()=>{
 const initial='1a5d472be79666093551257a4bd50e1343e80684'
 const changed=git('diff','--name-only','--no-renames',initial,'18948674877e30c3d04a7d6c8e38647b5ad44ae1').trim().split('\n').filter(Boolean)
 const allowed=/^(?:looga-dashboard\/(?:app\/\(team-preview\)\/team-preview\/(?:page\.tsx|team\.css)|lib\/team\/(?:[a-z-]+\.ts|README\.md)|components\/team\/[A-Za-z]+\.tsx|tests\/team-[a-z-]+\.cjs)|\.github\/workflows\/organizer-team-recipe\.yml)$/
 assert.ok(changed.length>0)
 for(const p of changed)assert.match(p,allowed)
 assert.equal(read('lib/team/preview-access.ts'),git('show',initial+':looga-dashboard/lib/team/preview-access.ts'))
 for(const dir of ['lib/team','components/team'])for(const p of fs.readdirSync(path.join(root,'looga-dashboard',dir)).filter(p=>/\.tsx?$/.test(p))){
  const src=read(dir+'/'+p)
  assert.doesNotMatch(src,/\bfetch\s*\(|\bXMLHttpRequest\b|\baxios\b|@supabase|\/api\/|localStorage|sessionStorage|navigator\.sendBeacon/i,p)
  const ast=ts.createSourceFile(p,src,ts.ScriptTarget.Latest,true,p.endsWith('.tsx')?ts.ScriptKind.TSX:ts.ScriptKind.TS)
  assert.equal(ast.parseDiagnostics.length,0,p)
  for(const n of ast.statements.filter(ts.isImportDeclaration)){const spec=n.moduleSpecifier.text;assert.ok(spec==='react'||/^\.\/[A-Za-z-]+$/.test(spec)||/^@\/lib\/team\/[a-z-]+$/.test(spec),p+': '+spec)}
 }
})

test('T02.16 exact authorized scope; all other runtime and preview guards unchanged',()=>{
 const baseline='18948674877e30c3d04a7d6c8e38647b5ad44ae1'
 const expected=[
  '.github/workflows/organizer-team-recipe.yml',
  'looga-dashboard/app/(dashboard)/team/[id]/page.tsx',
  'looga-dashboard/app/api/events/[id]/assignments/route.ts',
  'looga-dashboard/app/api/team/[id]/route.ts',
  'looga-dashboard/app/api/team/route.ts',
  'looga-dashboard/lib/team/README.md',
  'looga-dashboard/tests/team-isolation.cjs',
  'looga-dashboard/tests/team-security-live.cjs'
 ]
 const changes=git('diff','--name-only','--no-renames',baseline,'0d0ab36eb499ed11dfe6086c2334aebb0ac4316c').trim().split('\n').filter(Boolean)
 for(const p of changes)assert.ok(expected.includes(p),'Unauthorized T02.16 change: '+p)
 for(const p of expected.filter(p=>p.includes('/app/')||p.endsWith('team-security-live.cjs')))assert.ok(changes.includes(p),'Missing T02.16 change: '+p)
 assert.equal(historical('proxy.ts'),git('show',baseline+':looga-dashboard/proxy.ts'))
 assert.equal(read('lib/team/preview-access.ts'),git('show',baseline+':looga-dashboard/lib/team/preview-access.ts'))
})

// T02.17 is documentation and isolated specification tests only.
test('T02.17 exact non-runtime scope and historical T02.16 evidence retained',()=>{
 const baseline='0d0ab36eb499ed11dfe6086c2334aebb0ac4316c'
 const changed=git('diff','--name-only','--no-renames',baseline,'4046cf54b1c1856433fb2e25d6e153302764e984').trim().split('\n').filter(Boolean).sort()
 assert.deepEqual(changed,[".github/workflows/organizer-team-recipe.yml","looga-dashboard/lib/team/README.md","looga-dashboard/lib/team/T02.17-CONTRATS.md","looga-dashboard/lib/team/T02.17-SQL-PROPOSITIONS.md","looga-dashboard/tests/team-contract-draft.cjs","looga-dashboard/tests/team-isolation.cjs"])
 for(const p of ['proxy.ts','lib/team/preview-access.ts','lib/team/contracts.ts','lib/team/provider.ts','app/api/team/route.ts','app/api/team/[id]/route.ts','app/api/events/[id]/assignments/route.ts','app/(dashboard)/team/[id]/page.tsx'])assert.equal(p.startsWith('app/(dashboard)/team/')?git('show','1c6a25f8a71bea4f295d8ce76609fd56016c0c15:looga-dashboard/'+p):historical(p),git('show',baseline+':looga-dashboard/'+p))
})

test('T02.18 exact local preview perimeter; real APIs and gates unchanged',()=>{
 const baseline='4046cf54b1c1856433fb2e25d6e153302764e984'
 const changed=git('diff','--name-only','--no-renames',baseline,'7c6e31fafa1b21cfc21c9b3b0ee6a8a3f2054c2c').trim().split('\n').filter(Boolean).sort()
 assert.deepEqual(changed,[".github/workflows/organizer-team-recipe.yml","looga-dashboard/app/(team-preview)/team-preview/team.css","looga-dashboard/components/team/InvitationPreview.tsx","looga-dashboard/components/team/TeamWorkspace.tsx","looga-dashboard/lib/team/README.md","looga-dashboard/lib/team/T02.18-INVITATIONS.md","looga-dashboard/lib/team/invitation-preview.ts","looga-dashboard/tests/team-invitation-browser.cjs","looga-dashboard/tests/team-invitation-preview.cjs","looga-dashboard/tests/team-isolation.cjs"])
 for(const p of ['proxy.ts','lib/team/preview-access.ts','lib/team/contracts.ts','lib/team/provider.ts','app/api/team/route.ts','app/api/team/[id]/route.ts','app/api/events/[id]/assignments/route.ts','app/(dashboard)/team/[id]/page.tsx'])assert.equal(p.startsWith('app/(dashboard)/team/')?git('show','1c6a25f8a71bea4f295d8ce76609fd56016c0c15:looga-dashboard/'+p):historical(p),git('show',baseline+':looga-dashboard/'+p))
 for(const p of ['lib/team/invitation-preview.ts','components/team/InvitationPreview.tsx'])assert.doesNotMatch(read(p),/\bfetch\s*\(|XMLHttpRequest|@supabase|\/api\/|localStorage|sessionStorage|navigator\.sendBeacon/i)
})

test('T02.19 exact local Scan preview scope; no real runtime or gate change',()=>{
 const baseline='7c6e31fafa1b21cfc21c9b3b0ee6a8a3f2054c2c'
 const changed=git('diff','--name-only','--no-renames',baseline,'fdf7d05231e628f5d1a23a8df13b832386df5b64').trim().split('\n').filter(Boolean).sort()
 assert.deepEqual(changed,[".github/workflows/organizer-team-recipe.yml","looga-dashboard/app/(team-preview)/team-preview/team.css","looga-dashboard/components/team/ScanPreview.tsx","looga-dashboard/components/team/TeamWorkspace.tsx","looga-dashboard/lib/team/README.md","looga-dashboard/lib/team/T02.19-SCAN.md","looga-dashboard/lib/team/scan-preview.ts","looga-dashboard/tests/team-isolation.cjs","looga-dashboard/tests/team-scan-browser.cjs","looga-dashboard/tests/team-scan-preview.cjs"])
 for(const p of ['proxy.ts','lib/team/preview-access.ts','lib/team/contracts.ts','lib/team/provider.ts','lib/team/invitation-preview.ts','components/team/InvitationPreview.tsx','app/api/team/route.ts','app/api/team/[id]/route.ts','app/api/events/[id]/assignments/route.ts','app/(dashboard)/team/[id]/page.tsx'])assert.equal(p.startsWith('app/(dashboard)/team/')?git('show','1c6a25f8a71bea4f295d8ce76609fd56016c0c15:looga-dashboard/'+p):historical(p),git('show',baseline+':looga-dashboard/'+p))
 for(const p of ['lib/team/scan-preview.ts','components/team/ScanPreview.tsx'])assert.doesNotMatch(read(p),/\bfetch\s*\(|XMLHttpRequest|@supabase|\/api\/|localStorage|sessionStorage|navigator\.sendBeacon/i)
})

test('T02.20 exact isolated integration scope; historical routes and guards unchanged',()=>{
 const baseline='fdf7d05231e628f5d1a23a8df13b832386df5b64'
 const changed=git('diff','--name-only','--no-renames',baseline,'3593a02f7d809ef1d51ee482971866d10b416896').trim().split('\n').filter(Boolean).sort()
 assert.deepEqual(changed,[".github/workflows/organizer-team-recipe.yml","looga-dashboard/app/(team-preview)/team-preview/team.css","looga-dashboard/components/team/AgentIdentity.tsx","looga-dashboard/components/team/IntegrationPreview.tsx","looga-dashboard/components/team/TeamWorkspace.tsx","looga-dashboard/lib/team/README.md","looga-dashboard/lib/team/T02.20-INTEGRATION.md","looga-dashboard/lib/team/integration-preview.ts","looga-dashboard/tests/team-integration-browser.cjs","looga-dashboard/tests/team-integration-preview.cjs","looga-dashboard/tests/team-isolation.cjs"])
 for(const p of ['proxy.ts','lib/team/preview-access.ts','lib/team/contracts.ts','lib/team/provider.ts','lib/team/invitation-preview.ts','lib/team/scan-preview.ts','components/team/InvitationPreview.tsx','components/team/ScanPreview.tsx','app/api/team/route.ts','app/api/team/[id]/route.ts','app/api/events/[id]/assignments/route.ts','app/(dashboard)/team/page.tsx','app/(dashboard)/team/TeamClient.tsx','app/(dashboard)/team/[id]/page.tsx','lib/events/team-model.ts'])assert.equal(p.startsWith('app/(dashboard)/team/')?git('show','1c6a25f8a71bea4f295d8ce76609fd56016c0c15:looga-dashboard/'+p):historical(p),git('show',baseline+':looga-dashboard/'+p))
 for(const p of ['lib/team/integration-preview.ts','components/team/IntegrationPreview.tsx','components/team/AgentIdentity.tsx'])assert.doesNotMatch(read(p),/\bfetch\s*\(|XMLHttpRequest|@supabase|\/api\/|localStorage|sessionStorage|navigator\.sendBeacon/i)
})

test('Events reset visual follow-up preserves T02.20 and all other runtime',()=>{
 const baseline='3593a02f7d809ef1d51ee482971866d10b416896'
 const changed=git('diff','--name-only','--no-renames',baseline,'8f92000eeb151af34f5331697662b33def5e4114').trim().split('\n').filter(Boolean).sort()
 assert.deepEqual(changed,["looga-dashboard/app/(dashboard)/events/events-list.css","looga-dashboard/app/(dashboard)/events/page.tsx","looga-dashboard/tests/events-real-list.cjs","looga-dashboard/tests/team-isolation.cjs"])
})

test('T02.21 consolidated recipe and two local UI corrections only; real routes and reset preserved',()=>{
 const baseline='8f92000eeb151af34f5331697662b33def5e4114'
 const changed=git('diff','--name-only','--no-renames',baseline,'1c6a25f8a71bea4f295d8ce76609fd56016c0c15').trim().split('\n').filter(Boolean).sort()
 assert.deepEqual(changed,[".github/workflows/organizer-dashboard-recipe.yml",".github/workflows/organizer-events-recipe.yml",".github/workflows/organizer-team-recipe.yml","looga-dashboard/app/(team-preview)/team-preview/team.css","looga-dashboard/components/team/TeamPanel.tsx","looga-dashboard/lib/team/README.md","looga-dashboard/lib/team/T02.21-RECETTE.md","looga-dashboard/tests/team-consolidated-browser.cjs","looga-dashboard/tests/team-isolation.cjs"])
 for(const p of ['proxy.ts','app/(dashboard)/events/page.tsx','app/(dashboard)/events/events-list.css','app/(dashboard)/team/page.tsx','app/(dashboard)/team/[id]/page.tsx','app/api/team/route.ts','app/api/team/[id]/route.ts','app/api/events/[id]/assignments/route.ts','lib/team/preview-access.ts'])assert.equal(p.startsWith('app/(dashboard)/team/')?git('show','1c6a25f8a71bea4f295d8ce76609fd56016c0c15:looga-dashboard/'+p):historical(p),git('show',baseline+':looga-dashboard/'+p))
})

// T02.21 changes to historical workflows are confined to exact approved file alternatives.
test('T02.21 historical workflow guards extended only by approved literal paths',()=>{
 const prior='8f92000eeb151af34f5331697662b33def5e4114'
 const paths=git('ls-tree','-r','--name-only',prior).trim().split('\n').filter(p=>/^(looga-dashboard\/(components\/team\/|lib\/team\/|tests\/team-))/.test(p)||['looga-dashboard/app/(dashboard)/team/[id]/page.tsx','looga-dashboard/app/api/team/route.ts','looga-dashboard/app/api/team/[id]/route.ts','looga-dashboard/app/api/events/[id]/assignments/route.ts'].includes(p))
 const additions=[...new Set([...paths,'looga-dashboard/lib/team/T02.21-RECETTE.md','looga-dashboard/tests/team-consolidated-browser.cjs'])].sort()
 const escapeRegex=s=>s.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')
 for(const p of ['.github/workflows/organizer-events-recipe.yml','.github/workflows/organizer-dashboard-recipe.yml']){
  const lines=git('show',prior+':'+p).split('\n'),i=lines.findIndex(l=>l.includes("if grep -Ev '^")),end=lines[i].indexOf("' \"$RUNNER_TEMP/")
  assert.ok(i>=0&&end>=0)
  lines[i]=lines[i].slice(0,end)+additions.map(x=>'|^'+escapeRegex(x)+'$').join('')+lines[i].slice(end)
  assert.equal(git('show','1c6a25f8a71bea4f295d8ce76609fd56016c0c15:'+p),lines.join('\n'))
 }
})

test('V05 exact visual-only scope; historical server queries and client mutation handlers unchanged',()=>{
 const baseline='1c6a25f8a71bea4f295d8ce76609fd56016c0c15',changed=git('diff','--name-only','--no-renames',baseline,'168526eb5166af77671c03f2562fb55d24e0d116').trim().split('\n').filter(Boolean).sort()
 assert.deepEqual(changed,[".github/workflows/organizer-dashboard-recipe.yml",".github/workflows/organizer-events-recipe.yml",".github/workflows/organizer-team-recipe.yml","looga-dashboard/app/(dashboard)/team/TeamClient.tsx","looga-dashboard/app/(dashboard)/team/[id]/page.tsx","looga-dashboard/app/(dashboard)/team/page.tsx","looga-dashboard/app/(dashboard)/team/team-live.css","looga-dashboard/lib/team/VISUAL-INTEGRATION.md","looga-dashboard/tests/team-isolation.cjs","looga-dashboard/tests/team-visual-browser.cjs"])
 for(const p of ['proxy.ts','app/api/team/route.ts','app/api/team/[id]/route.ts','app/api/events/[id]/assignments/route.ts','app/(dashboard)/events/page.tsx','app/(dashboard)/events/events-list.css','lib/team/preview-access.ts'])assert.equal(historical(p),git('show',baseline+':looga-dashboard/'+p))
 const p='app/(dashboard)/team/TeamClient.tsx',old=git('show',baseline+':looga-dashboard/'+p),now=git('show','168526e:looga-dashboard/'+p)
 for(const [start,end] of [['  async function handleSubmit','  return ('],['  const fetchStaff =','  return (']]){const section=old.slice(old.indexOf(start),old.indexOf(end,old.indexOf(start)));assert.ok(now.includes(section),start+' changed')}
 const d='app/(dashboard)/team/[id]/page.tsx',oldDetail=git('show',baseline+':looga-dashboard/'+d),newDetail=git('show','168526e:looga-dashboard/'+d);assert.ok(newDetail.includes(oldDetail.slice(oldDetail.indexOf('  const { id } = await params'),oldDetail.indexOf('  if (scansError || assignmentsError)'))))
 for(const p of ['app/(dashboard)/team/TeamClient.tsx','app/(dashboard)/team/[id]/page.tsx'])assert.doesNotMatch(read(p),/mockProvider|InvitationPreview|ScanPreview|IntegrationPreview|team-preview/)
 const additions=["looga-dashboard/app/(dashboard)/team/TeamClient.tsx","looga-dashboard/app/(dashboard)/team/page.tsx","looga-dashboard/app/(dashboard)/team/team-live.css","looga-dashboard/lib/team/VISUAL-INTEGRATION.md","looga-dashboard/tests/team-visual-browser.cjs"];const escapeRegex=s=>s.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');for(const p of ['.github/workflows/organizer-events-recipe.yml','.github/workflows/organizer-dashboard-recipe.yml']){const lines=git('show',baseline+':'+p).split('\n'),i=lines.findIndex(l=>l.includes("if grep -Ev '^")),end=lines[i].indexOf("' \"$RUNNER_TEMP/");lines[i]=lines[i].slice(0,end)+additions.map(x=>'|^'+escapeRegex(x)+'$').join('')+lines[i].slice(end);assert.equal(git('show','168526eb5166af77671c03f2562fb55d24e0d116:'+p),lines.join('\n'))}
})
