const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),cp=require('node:child_process'),ts=require('typescript')
const root=path.resolve(__dirname,'../..'),app=path.join(root,'looga-dashboard'),base='86380c6be5a2f3eca222ca5e48fd5b8bcf7d115b'
const read=p=>fs.readFileSync(path.join(app,p),'utf8')
const git=(...args)=>cp.execFileSync('git',args,{cwd:root,encoding:'utf8'})
const blob=p=>git('show',base+':'+p)
const pagePath='app/(auth)/register/page.tsx',source=read(pagePath)

// T02.01: remove only the exact independently tested new preview exception.
const teamImport="import { canViewTeamPreview, isTeamPreviewPath } from './lib/team/preview-access'\n\n"
const teamGate="  // T02.01: exact local-only route, before any authentication or business transport.\n  if (isTeamPreviewPath(request.nextUrl.pathname)) {\n    const enabled = (request.method === 'GET' || request.method === 'HEAD') && canViewTeamPreview({\n      nodeEnv: process.env.NODE_ENV,\n      enabled: process.env.LOOGA_TEAM_PREVIEW,\n      vercel: process.env.VERCEL,\n      vercelEnv: process.env.VERCEL_ENV,\n    }, request.nextUrl.hostname, request.headers.get('host'))\n    const headers = { 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex, nofollow' }\n    return enabled ? NextResponse.next({ request, headers }) : new NextResponse(null, { status: 404, headers })\n  }\n"
function withoutTeamGate(source){
 source=require('./org04-guard.cjs')(source)
 assert.equal(source.split(teamImport).length,2)
 assert.equal(source.split(teamGate).length,2)
 return source.replace(teamImport,'').replace(teamGate,'')
}
test('IV02-05 historical scope and intact preview',()=>{
 assert.deepEqual(git('diff','--name-only','--no-renames',base,'a121417b8b298493844f840d1a6d867b43e42484').trim().split('\n').sort(),[".github/workflows/organizer-dashboard-recipe.yml",".github/workflows/organizer-events-recipe.yml",".github/workflows/organizer-login-recipe.yml","looga-dashboard/app/(auth)/layout.tsx","looga-dashboard/app/(auth)/register/page.tsx","looga-dashboard/app/(auth)/register/register.css","looga-dashboard/lib/register/README.md","looga-dashboard/tests/command-center-isolation.cjs","looga-dashboard/tests/register-isolation.cjs","looga-dashboard/tests/register-live-browser.cjs","looga-dashboard/tests/register-live-contract.cjs"])
 for(const p of ['app/(register)/register-preview/page.tsx','app/(register)/register-preview/ProfileStep.tsx','app/(register)/register-preview/register-preview.css','proxy.ts','lib/register/preview-access.ts','lib/api/auth.ts','lib/supabase/client.ts','app/(login)/login/page.tsx'])assert.equal(p==='proxy.ts'?withoutTeamGate(read(p)):p==='lib/api/auth.ts'||p===pagePath?git('show','79dad8d:looga-dashboard/'+p):read(p),blob('looga-dashboard/'+p))
 assert.equal(git('show','a121417b8b298493844f840d1a6d867b43e42484:looga-dashboard/app/(command-center)/command-center-preview/page.tsx'),blob('looga-dashboard/app/(command-center)/command-center-preview/page.tsx'))
 for(const p of ['.github/workflows/organizer-events-recipe.yml','.github/workflows/organizer-dashboard-recipe.yml']){
  const marker="|^looga-dashboard/next\\.config\\.ts$'",extension="|^looga-dashboard/app/\\(auth\\)/(layout\\.tsx|register/(page\\.tsx|register\\.css))$|^looga-dashboard/tests/register-live-(contract|browser)\\.cjs$"
  assert.equal(git('show','a121417b8b298493844f840d1a6d867b43e42484:'+p),blob(p).replace(marker,()=>extension+marker))
 }
 const p='.github/workflows/organizer-login-recipe.yml'
 assert.equal(fs.readFileSync(path.join(root,p),'utf8'),blob(p).replace('branches: [feature/organizer-login, feature/pro-event-studio]','branches: [develop]').replace("          node --test tests/login-contract.cjs tests/organizer-fonts.cjs\n",()=>"          node --test tests/login-contract.cjs tests/organizer-fonts.cjs\n          node --test tests/register-live-contract.cjs tests/register-isolation.cjs\n").replace("          NODE_PATH=\"$RUNNER_TEMP/login-tools/node_modules\" LOGIN_OUTPUT=\"$RUNNER_TEMP/login-output\" node tests/login-browser.cjs\n",()=>"          NODE_PATH=\"$RUNNER_TEMP/login-tools/node_modules\" LOGIN_OUTPUT=\"$RUNNER_TEMP/login-output\" node tests/login-browser.cjs\n          NODE_PATH=\"$RUNNER_TEMP/login-tools/node_modules\" LOGIN_OUTPUT=\"$RUNNER_TEMP/login-output\" node tests/register-live-browser.cjs\n"))
})
const wizard=read('app/(auth)/register/Wizard.tsx'), route=read('app/auth/register/route.ts')
const sql=fs.readFileSync(path.join(root,'security/auth01/signup.sql'),'utf8')
function load(file){
 const exports={}
 new Function('exports','require',ts.transpileModule(fs.readFileSync(file+'.ts','utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText)(exports,k=>load(path.resolve(path.dirname(file),k)))
 return exports
}
const {parse,empty}=load(path.join(app,'lib/register/live'))
const password=String.fromCharCode(65,97,56,35)+'a'.repeat(4)
const draft={...empty,family:'Test',given:'Awa',birth:'2000-01-01',phone:'0102030405',email:'lab@example.invalid',brand:'Test Lab',city:'Assinie',kind:'solo',password,confirm:password}
test('AUTH01 three stages preserve isolated preview and public login',()=>{
 assert.match(source,/<Wizard/)
 assert.match(wizard,/Informations personnelles[\s\S]*Organisation[\s\S]*Sécurité/)
 assert.match(wizard,/href="\/login"/)
 assert.doesNotMatch(source+wizard,/preview-email|ProfileStep|simulation-verified|localStorage|sessionStorage/i)
 assert.doesNotMatch(wizard,/description/i)
 assert.match(wizard,/lock.current/)
 assert.match(wizard,/response.status !== 201/)
 for(const l of read('app/(auth)/register/register.css').split('\n').map(s=>s.trim()).filter(s=>s&&!s.startsWith('/*')&&!s.startsWith('@')&&s!=='}'))assert.ok(l.startsWith('.or-register-live'),l)
})
test('AUTH01 exact private profile payload and session before success',()=>{
 const x=parse(draft,null)
 assert.deepEqual(Object.keys(x).sort(),['email','password','profile'])
 assert.deepEqual(x.profile,{family:'Test',given:'Awa',birth:'2000-01-01',phone:'+2250102030405',brand:'Test Lab',kind:'solo',city:'Assinie',country:'CI',terms:undefined,privacy:undefined})
 let position=-1
 for(const marker of ['auth01_prepare','admin.createUser','signInWithPassword','auth01_contact','reply(201']){const next=route.indexOf(marker);assert.ok(next>position);position=next}
 assert.match(sql,/insert into acc01.personal/i)
 assert.match(sql,/insert into org07.profile/i)
 assert.match(sql,/insert into public.organizers/i)
})
test('AUTH01 phone mandatory and no out of scope fields',()=>{
 for(const patch of [{phone:''},{phone:'+225123'},{description:'test'},{role:'organizer'},{organization_id:'other'}])assert.ok(!parse({...draft,...patch},null))
})
test('AUTH01 eight characters, confirmation, strict policy and fail closed',()=>{
 assert.ok(parse(draft,null))
 for(const pw of [password.slice(0,7),'abcdefgh','ABCDEFGH','12345678'])assert.ok(!parse({...draft,password:pw,confirm:pw},null))
 assert.ok(!parse({...draft,confirm:'different'},null))
 assert.match(route,/result.error/)
 assert.match(route,/finally/)
 assert.doesNotMatch(route,/console\.|localStorage|sessionStorage/)
})
const cvBase='a121417b8b298493844f840d1a6d867b43e42484'
test('CV01-06 historical scope and current access guards',()=>{
 assert.deepEqual(git('diff','--name-only','--no-renames',cvBase,'99663276bdf991b798ae44964a40b36d598eed35').trim().split('\n').sort(),["looga-dashboard/app/(auth)/register/register.css","looga-dashboard/lib/register/README.md","looga-dashboard/tests/register-live-browser.cjs","looga-dashboard/tests/register-live-contract.cjs"])
 for(const p of [pagePath,'app/(auth)/layout.tsx','app/(register)/register-preview/page.tsx','app/(register)/register-preview/ProfileStep.tsx','app/(register)/register-preview/register-preview.css','proxy.ts','lib/api/auth.ts','lib/supabase/client.ts'])assert.equal(p==='proxy.ts'?withoutTeamGate(read(p)):p==='lib/api/auth.ts'||p===pagePath?git('show','79dad8d:looga-dashboard/'+p):read(p),git('show',cvBase+':looga-dashboard/'+p))
 assert.match(read('proxy.ts'),/canViewRegisterPreview/)
 assert.match(read('proxy.ts'),/isTeamPreviewPath/)
 assert.match(read('lib/api/auth.ts'),/is_suspended !== false/)
 assert.match(read('lib/api/auth.ts'),/data.organizer.user_id !== id/)
})
