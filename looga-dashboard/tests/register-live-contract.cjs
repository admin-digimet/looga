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
test('IV02-05 exact authorized diff; no change to preview, real APIs, Supabase or Command Center runtime',()=>{
 assert.deepEqual(git('diff','--name-only','--no-renames',base,'a121417b8b298493844f840d1a6d867b43e42484').trim().split('\n').sort(),[".github/workflows/organizer-dashboard-recipe.yml",".github/workflows/organizer-events-recipe.yml",".github/workflows/organizer-login-recipe.yml","looga-dashboard/app/(auth)/layout.tsx","looga-dashboard/app/(auth)/register/page.tsx","looga-dashboard/app/(auth)/register/register.css","looga-dashboard/lib/register/README.md","looga-dashboard/tests/command-center-isolation.cjs","looga-dashboard/tests/register-isolation.cjs","looga-dashboard/tests/register-live-browser.cjs","looga-dashboard/tests/register-live-contract.cjs"])
 for(const p of ['app/(register)/register-preview/page.tsx','app/(register)/register-preview/ProfileStep.tsx','app/(register)/register-preview/register-preview.css','proxy.ts','lib/register/preview-access.ts','lib/api/auth.ts','lib/supabase/client.ts','app/(login)/login/page.tsx'])assert.equal(p==='proxy.ts'?withoutTeamGate(read(p)):read(p),blob('looga-dashboard/'+p))
 assert.equal(git('show','a121417b8b298493844f840d1a6d867b43e42484:looga-dashboard/app/(command-center)/command-center-preview/page.tsx'),blob('looga-dashboard/app/(command-center)/command-center-preview/page.tsx'))
 for(const p of ['.github/workflows/organizer-events-recipe.yml','.github/workflows/organizer-dashboard-recipe.yml']){
  const marker="|^looga-dashboard/next\\.config\\.ts$'",extension="|^looga-dashboard/app/\\(auth\\)/(layout\\.tsx|register/(page\\.tsx|register\\.css))$|^looga-dashboard/tests/register-live-(contract|browser)\\.cjs$"
  assert.equal(git('show','a121417b8b298493844f840d1a6d867b43e42484:'+p),blob(p).replace(marker,()=>extension+marker))
 }
 const p='.github/workflows/organizer-login-recipe.yml'
 assert.equal(fs.readFileSync(path.join(root,p),'utf8'),blob(p).replace('branches: [feature/organizer-login, feature/pro-event-studio]','branches: [develop]').replace("          node --test tests/login-contract.cjs tests/organizer-fonts.cjs\n",()=>"          node --test tests/login-contract.cjs tests/organizer-fonts.cjs\n          node --test tests/register-live-contract.cjs tests/register-isolation.cjs\n").replace("          NODE_PATH=\"$RUNNER_TEMP/login-tools/node_modules\" LOGIN_OUTPUT=\"$RUNNER_TEMP/login-output\" node tests/login-browser.cjs\n",()=>"          NODE_PATH=\"$RUNNER_TEMP/login-tools/node_modules\" LOGIN_OUTPUT=\"$RUNNER_TEMP/login-output\" node tests/login-browser.cjs\n          NODE_PATH=\"$RUNNER_TEMP/login-tools/node_modules\" LOGIN_OUTPUT=\"$RUNNER_TEMP/login-output\" node tests/register-live-browser.cjs\n"))
})
test('real submission logic byte identical; same fields and required attributes',()=>{
 const old=blob('looga-dashboard/'+pagePath),logic=s=>s.slice(0,s.indexOf('  return (\n')).replace("import './register.css'\n",'')
 assert.equal(logic(source),logic(old))
 const names=[...source.matchAll(/<input[^>]+name="([^"]+)"[^>]*\/>/g)].map(m=>[m[1],/\brequired\b/.test(m[0])]).sort((a,b)=>a[0].localeCompare(b[0]))
 assert.deepEqual(names,[['confirmPassword',true],['description',false],['email',true],['name',true],['organization_name',true],['password',true],['phone',false]].sort((a,b)=>a[0].localeCompare(b[0])))
 assert.doesNotMatch(source,/preview-email|ProfileStep|simulation-verified|localStorage|sessionStorage/)
 assert.match(source,/href="\/login"/)
 for(const l of read('app/(auth)/register/register.css').split('\n').map(s=>s.trim()).filter(s=>s&&!s.startsWith('/*')&&!s.startsWith('@')&&s!=='}'))assert.ok(l.startsWith('.or-register-live'),l)
})
function harness(){
 const state=[],calls=[],nodes=[],mod={exports:{}}
 let index=0,fail=false
 const jsx=(type,props)=>({type,props})
 const deps={
  react:{useState(initial){const i=index++;if(!(i in state))state[i]=initial;return [state[i],v=>{state[i]=typeof v==='function'?v(state[i]):v}]}},
  'react/jsx-runtime':{jsx,jsxs:jsx},
  'next/link':()=>null,
  'next/navigation':{useRouter:()=>({push:p=>calls.push(['push',p]),refresh:()=>calls.push(['refresh'])})},
  '@/lib/supabase/client':{createClient:()=>({auth:{setSession:async p=>{calls.push(['session',p]);return {error:null}}}})},
  '@/lib/api/auth':{apiRegisterOrganizer:async p=>{calls.push(['api',p]);if(fail)throw new Error('Erreur simulée');return {token:'test-access',refresh_token:'test-refresh'}}},
  './register.css':{}
 }
 const js=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.ReactJSX,target:ts.ScriptTarget.ES2020,esModuleInterop:true}}).outputText
 new Function('module','exports','require',js)(mod,mod.exports,p=>{assert.ok(p in deps,p);return deps[p]})
 function walk(n){if(Array.isArray(n))return n.forEach(walk);if(n&&typeof n==='object'&&n.props){nodes.push(n);walk(n.props.children)}}
 function render(){index=0;nodes.length=0;walk(mod.exports.default());return nodes}
 function fill(values){for(const [name,value] of Object.entries(values)){const node=render().find(n=>n.type==='input'&&n.props.name===name);assert.ok(node,name);node.props.onChange({target:{name,value}})}}
 async function submit(){await render().find(n=>n.type==='form').props.onSubmit({preventDefault(){}})}
 return {fill,submit,render,calls,state,setFail:()=>{fail=true}}
}
const valid={name:'Test fictif',organization_name:'Organisation test',email:'test@example.invalid',password:'fake-test-only',confirmPassword:'fake-test-only'}
test('mocked success preserves exact payload and session before navigation',async()=>{
 const h=harness();h.fill(valid);await h.submit()
 assert.deepEqual(h.calls,[['api',{name:valid.name,email:valid.email,password:valid.password,organization_name:valid.organization_name}],['session',{access_token:'test-access',refresh_token:'test-refresh'}],['push','/'],['refresh']])
})
test('optional phone and description passed only when present',async()=>{
 const h=harness();h.fill({...valid,phone:'+2250700000000',description:'Fictif'});await h.submit();assert.equal(h.calls[0][1].phone,'+2250700000000');assert.equal(h.calls[0][1].description,'Fictif')
})
test('local validation and API error preserve behavior without real calls',async()=>{
 const h=harness();h.fill({...valid,confirmPassword:'different'});await h.submit();assert.equal(h.calls.length,0);assert.match(h.state[1],/correspondent pas/)
 h.fill({password:'abc',confirmPassword:'abc'});await h.submit();assert.equal(h.calls.length,0);assert.match(h.state[1],/6 caractères/)
 h.fill(valid);h.setFail();await h.submit();assert.equal(h.calls.length,1);assert.equal(h.state[1],'Erreur simulée');assert.equal(h.state[2],false);assert.ok(h.render().some(n=>n.props.role==='alert'))
})

const cvBase='a121417b8b298493844f840d1a6d867b43e42484'
test('CV01-06 exact incremental scope; registration page, layout, preview, APIs and all other runtime byte-identical',()=>{
 assert.deepEqual(git('diff','--name-only','--no-renames',cvBase,'99663276bdf991b798ae44964a40b36d598eed35').trim().split('\n').sort(),["looga-dashboard/app/(auth)/register/register.css","looga-dashboard/lib/register/README.md","looga-dashboard/tests/register-live-browser.cjs","looga-dashboard/tests/register-live-contract.cjs"])
 for(const p of [pagePath,'app/(auth)/layout.tsx','app/(register)/register-preview/page.tsx','app/(register)/register-preview/ProfileStep.tsx','app/(register)/register-preview/register-preview.css','proxy.ts','lib/api/auth.ts','lib/supabase/client.ts'])assert.equal(p==='proxy.ts'?withoutTeamGate(read(p)):read(p),git('show',cvBase+':looga-dashboard/'+p))
})
