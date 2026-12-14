const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const cp = require('node:child_process')
const ts = require('typescript')
const root = path.resolve(__dirname, '..', '..')
const app = path.join(root, 'looga-dashboard')
const base = '4fdc4646cb82c525fe828d791a60f56386c9d878'
const read = p => fs.readFileSync(path.join(app,p),'utf8')
const git = (...args) => cp.execFileSync('git',args,{cwd:root,encoding:'utf8'})
const m={exports:{}}
new Function('module','exports',ts.transpileModule(read('lib/register/preview-access.ts'),{compilerOptions:{module:ts.ModuleKind.CommonJS}}).outputText)(m,m.exports)
const {canViewRegisterPreview,isRegisterPreviewPath}=m.exports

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

test('preview requires exact explicit local opt-in; hosted, prod and other hosts fail closed',()=>{
 const ok={nodeEnv:'development',enabled:'1'}
 for(const host of ['localhost','127.0.0.1','[::1]','::1'])assert.equal(canViewRegisterPreview(ok,host),true)
 for(const env of [{},{nodeEnv:'development'},{...ok,enabled:'true'},{...ok,enabled:'0'},{...ok,nodeEnv:'production'},{...ok,nodeEnv:'test'},{...ok,vercel:'1'},{...ok,vercel:''},{...ok,vercelEnv:'preview'},{...ok,vercelEnv:'production'},{...ok,vercelEnv:''}])assert.equal(canViewRegisterPreview(env,'localhost'),false)
 for(const host of [undefined,'','example.com','localhost.example.com','127.0.0.2','0.0.0.0'])assert.equal(canViewRegisterPreview(ok,host),false)
 assert.equal(isRegisterPreviewPath('/register-preview'),true)
 for(const p of ['/register','/login','/payouts','/wallet-preview','/register-preview/','/register-preview/child','/api/register-preview','/register-preview-evil','/REGISTER-PREVIEW'])assert.equal(isRegisterPreviewPath(p),false)
})
test('historical register and font exceptions remain byte-identical after exact CC04.01 addition',()=>{
 const current=withoutTeamGate(read('proxy.ts'))
 const ccImport="import { canViewCommandCenterPreview, isCommandCenterPreviewPath } from './lib/events/command-center/preview-access'\n"
 const ccGate="  // CC04.01: exact local-only route; no authentication or business transport.\n  if (isCommandCenterPreviewPath(request.nextUrl.pathname)) {\n    const enabled = (request.method === 'GET' || request.method === 'HEAD') && canViewCommandCenterPreview({\n      nodeEnv: process.env.NODE_ENV,\n      enabled: process.env.LOOGA_COMMAND_CENTER_PREVIEW,\n      vercel: process.env.VERCEL,\n      vercelEnv: process.env.VERCEL_ENV,\n    }, request.nextUrl.hostname)\n    const headers = { 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex, nofollow' }\n    return enabled ? NextResponse.next({ request, headers }) : new NextResponse(null, { status: 404, headers })\n  }\n"
 assert.ok(current.includes(ccImport));assert.ok(current.includes(ccGate))
 const source=current.replace(ccImport,'').replace(ccGate,'')
 assert.equal(source,git('show','22120219a8ddf3c0c96337d62a6b1b2904ac9290:looga-dashboard/proxy.ts'))
 const imp="import { canViewRegisterPreview, isRegisterPreviewPath } from './lib/register/preview-access'\n\n"
 const gate="  // I01.10.02: exact, local-only, simulation route; no Supabase call.\n  if (isRegisterPreviewPath(request.nextUrl.pathname)) {\n    const enabled = canViewRegisterPreview({\n      nodeEnv: process.env.NODE_ENV,\n      enabled: process.env.LOOGA_REGISTER_PREVIEW,\n      vercel: process.env.VERCEL,\n      vercelEnv: process.env.VERCEL_ENV,\n    }, request.nextUrl.hostname)\n    const headers = { 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex, nofollow' }\n    return enabled ? NextResponse.next({ request, headers }) : new NextResponse(null, { status: 404, headers })\n  }\n"
 assert.ok(source.includes(imp));assert.ok(source.includes(gate))
 const fontDeclaration="const PUBLIC_ORGANIZER_FONTS = new Set([\n  '/fonts/organizer/dm-sans-5.3.0-latin-400-normal.woff2',\n  '/fonts/organizer/dm-sans-5.3.0-latin-500-normal.woff2',\n  '/fonts/organizer/dm-sans-5.3.0-latin-600-normal.woff2',\n  '/fonts/organizer/dm-sans-5.3.0-latin-700-normal.woff2',\n  '/fonts/organizer/syne-5.2.6-latin-400-normal.woff2',\n  '/fonts/organizer/syne-5.2.6-latin-600-normal.woff2',\n  '/fonts/organizer/syne-5.2.6-latin-700-normal.woff2',\n  '/fonts/organizer/syne-5.2.6-latin-800-normal.woff2',\n])\n\n"
 const fontException="  // I01.10.04.02: public, versioned font bytes only; never bypass application routes.\n  if ((request.method === 'GET' || request.method === 'HEAD') &&\n      PUBLIC_ORGANIZER_FONTS.has(request.nextUrl.pathname)) {\n    return NextResponse.next({\n      headers: {\n        'Cache-Control': 'public, max-age=31536000, immutable',\n        'X-Content-Type-Options': 'nosniff',\n      },\n    })\n  }\n"
 assert.ok(source.includes(fontDeclaration));assert.ok(source.includes(fontException))
 assert.equal(source.replace(fontDeclaration,'').replace(fontException,''),git('show','ec400003470bcb79783b56b9d7876f3531fb7f53:looga-dashboard/proxy.ts'))
 assert.equal(source.replace(fontDeclaration,'').replace(fontException,'').replace(imp,'').replace(gate,''),git('show',base+':looga-dashboard/proxy.ts'))
 assert.ok(source.indexOf('if (isRegisterPreviewPath')<source.indexOf('createServerClient('))
 assert.match(gate,/status: 404/);assert.match(gate,/no-store/);assert.match(gate,/noindex, nofollow/)
})
test('historical shell independently gated; no data entry or real transport; all CSS scoped',()=>{
 const p=git('show','277704bff0af5cbc9baddcf4517e270c3c986c83:looga-dashboard/app/(register)/register-preview/page.tsx')
 assert.match(p,/export const dynamic = 'force-dynamic'/)
 assert.match(p,/robots: \{ index: false, follow: false \}/)
 assert.match(p,/if \(!canViewRegisterPreview\([\s\S]*?\)\) notFound\(\)/)
 assert.doesNotMatch(p,/['"]use client['"]|<form|<input|fetch\s*\(|apiRegisterOrganizer|supabase|geniuspay|localStorage|sessionStorage/i)
 const css=read('app/(register)/register-preview/register-preview.css').replace(/\/\*[\s\S]*?\*\//g,'')
 for(const match of css.matchAll(/([^{}]+)\{/g)){
  const selector=match[1].trim()
  if(selector.startsWith('@')){assert.match(selector,/^@(?:media|container)\s*\(/);continue}
  for(const part of selector.split(','))assert.match(part.trim(),/^\.or-register-preview(?:\s|$)/)
 }
 assert.match(p,/<button type="button" className="or-continue" disabled/)
 assert.equal((p.match(/<button\b/g)||[]).length,1)
 assert.match(p,/<a href="\/login">Se connecter<\/a>/)
 assert.match(p,/initialRegisterState\(\)/)
})
test('exact lot perimeter and protected runtime unchanged',()=>{
 const expected=[".github/workflows/organizer-dashboard-recipe.yml",".github/workflows/organizer-events-recipe.yml",".github/workflows/organizer-register-recipe.yml","looga-dashboard/app/(register)/register-preview/page.tsx","looga-dashboard/app/(register)/register-preview/register-preview.css","looga-dashboard/lib/register/README.md","looga-dashboard/lib/register/preview-access.ts","looga-dashboard/proxy.ts","looga-dashboard/tests/register-isolation.cjs"]
 const changed=git('diff','--name-only','--no-renames',base,'2aad3f94c3a02ef1e528fa7baa7f8d5310debed3').trim().split('\n').filter(Boolean).sort()
 assert.deepEqual(changed,expected)
 assert.equal(git('diff','--name-only',base,'86380c6be5a2f3eca222ca5e48fd5b8bcf7d115b','--','looga-dashboard/app/(auth)','looga-dashboard/app/(login)','looga-dashboard/app/(dashboard)','looga-dashboard/app/api','looga-dashboard/lib/api','looga-dashboard/lib/supabase','looga-dashboard/lib/wallet','looga-dashboard/components/wallet','looga-dashboard/hooks/wallet','looga-dashboard/app/globals.css','looga-webapp','looga-client','looga-scan','back-office','packages').trim(),'')
})

test('I01.10.03 exact incremental perimeter; previous gate, page, and all protected runtime unchanged',()=>{
 const expected=[".github/workflows/organizer-dashboard-recipe.yml",".github/workflows/organizer-events-recipe.yml",".github/workflows/organizer-register-recipe.yml","looga-dashboard/lib/register/README.md","looga-dashboard/lib/register/model.ts","looga-dashboard/lib/register/types.ts","looga-dashboard/lib/register/validation.ts","looga-dashboard/tests/register-isolation.cjs","looga-dashboard/tests/register-model.cjs"]
 const changed=git('diff','--name-only','--no-renames','2aad3f94c3a02ef1e528fa7baa7f8d5310debed3','0085d9b0c370eb5a4ca58f5cdb9cc5b99c642176').trim().split('\n').filter(Boolean).sort()
 assert.deepEqual(changed,expected)
 assert.equal(git('diff','--name-only','2aad3f94c3a02ef1e528fa7baa7f8d5310debed3','0085d9b0c370eb5a4ca58f5cdb9cc5b99c642176','--','looga-dashboard/proxy.ts','looga-dashboard/app','looga-dashboard/components','looga-dashboard/hooks','looga-dashboard/lib/api','looga-dashboard/lib/supabase','looga-dashboard/lib/wallet','looga-dashboard/lib/register/preview-access.ts','looga-webapp','looga-client','looga-scan','back-office','packages').trim(),'')
})

test('I01.10.04 exact incremental perimeter and unchanged guard, model, protected runtime',()=>{
 const expected=[".github/workflows/organizer-dashboard-recipe.yml",".github/workflows/organizer-events-recipe.yml",".github/workflows/organizer-register-recipe.yml","looga-dashboard/app/(register)/register-preview/page.tsx","looga-dashboard/app/(register)/register-preview/register-preview.css","looga-dashboard/lib/register/README.md","looga-dashboard/tests/register-browser.cjs","looga-dashboard/tests/register-isolation.cjs"]
 const changed=git('diff','--name-only','--no-renames','0085d9b0c370eb5a4ca58f5cdb9cc5b99c642176','277704bff0af5cbc9baddcf4517e270c3c986c83').trim().split('\n').filter(Boolean).sort()
 assert.deepEqual(changed,expected)
 const oldPage=git('show','0085d9b0c370eb5a4ca58f5cdb9cc5b99c642176:looga-dashboard/app/(register)/register-preview/page.tsx')
 const guard=s=>s.slice(s.indexOf('export const dynamic'),s.indexOf('  return (')>=0?s.indexOf('  return ('):s.length).split('  const { stage }')[0]
 assert.equal(guard(read('app/(register)/register-preview/page.tsx')).trim(),guard(oldPage).trim())
 assert.equal(git('diff','--name-only','0085d9b0c370eb5a4ca58f5cdb9cc5b99c642176','277704bff0af5cbc9baddcf4517e270c3c986c83','--','looga-dashboard/proxy.ts','looga-dashboard/app/(auth)','looga-dashboard/app/(login)','looga-dashboard/app/(dashboard)','looga-dashboard/app/api','looga-dashboard/app/globals.css','looga-dashboard/app/layout.tsx','looga-dashboard/components','looga-dashboard/hooks','looga-dashboard/lib/api','looga-dashboard/lib/supabase','looga-dashboard/lib/wallet','looga-dashboard/lib/register/preview-access.ts','looga-dashboard/lib/register/model.ts','looga-dashboard/lib/register/types.ts','looga-dashboard/lib/register/validation.ts','looga-webapp','looga-client','looga-scan','back-office','packages').trim(),'')
})

test('I01.10.04.01 exact font stabilization scope; no protected business runtime changes',()=>{
 const expected=[".github/workflows/organizer-dashboard-recipe.yml",".github/workflows/organizer-events-recipe.yml",".github/workflows/organizer-login-recipe.yml",".github/workflows/organizer-register-recipe.yml",".github/workflows/organizer-wallet-recipe.yml","looga-dashboard/app/fonts.css","looga-dashboard/app/layout.tsx","looga-dashboard/lib/register/README.md","looga-dashboard/package-lock.json","looga-dashboard/package.json","looga-dashboard/tests/login-browser.cjs","looga-dashboard/tests/organizer-fonts-baseline.cjs","looga-dashboard/tests/organizer-fonts-browser.cjs","looga-dashboard/tests/organizer-fonts.cjs","looga-dashboard/tests/register-browser.cjs","looga-dashboard/tests/register-isolation.cjs","looga-dashboard/tests/wallet-isolation.cjs"]
 const changed=git('diff','--name-only','--no-renames','277704bff0af5cbc9baddcf4517e270c3c986c83','5e34fd915d2bdf1941e9523e527ec2a27f7ff848').trim().split('\n').filter(Boolean).sort()
 assert.deepEqual(changed,expected)
 assert.equal(git('diff','--name-only','277704bff0af5cbc9baddcf4517e270c3c986c83','5e34fd915d2bdf1941e9523e527ec2a27f7ff848','--','looga-dashboard/proxy.ts','looga-dashboard/app/(auth)','looga-dashboard/app/(login)','looga-dashboard/app/(register)','looga-dashboard/app/(dashboard)','looga-dashboard/app/api','looga-dashboard/app/globals.css','looga-dashboard/components','looga-dashboard/hooks','looga-dashboard/lib/api','looga-dashboard/lib/supabase','looga-dashboard/lib/wallet','looga-dashboard/lib/register/preview-access.ts','looga-dashboard/lib/register/model.ts','looga-dashboard/lib/register/types.ts','looga-dashboard/lib/register/validation.ts','looga-webapp','looga-client','looga-scan','back-office','packages').trim(),'')
})

test('I01.10.04.02 exact incremental font optimization scope and preserved protected runtime',()=>{
 const expected=["looga-dashboard/app/fonts.css","looga-dashboard/app/layout.tsx","looga-dashboard/lib/register/README.md","looga-dashboard/tests/organizer-fonts-browser.cjs","looga-dashboard/tests/organizer-fonts.cjs","looga-dashboard/tests/register-isolation.cjs"]
 const changed=git('diff','--name-only','--no-renames','5e34fd915d2bdf1941e9523e527ec2a27f7ff848','cfe08a25141af1269479f0467f381eb26274b476').trim().split('\n').filter(Boolean).sort()
 assert.deepEqual(changed,expected)
 assert.equal(git('diff','--name-only','5e34fd915d2bdf1941e9523e527ec2a27f7ff848','cfe08a25141af1269479f0467f381eb26274b476','--','looga-dashboard/proxy.ts','looga-dashboard/app/(auth)','looga-dashboard/app/(login)','looga-dashboard/app/(register)','looga-dashboard/app/(dashboard)','looga-dashboard/app/api','looga-dashboard/app/globals.css','looga-dashboard/components','looga-dashboard/hooks','looga-dashboard/lib/api','looga-dashboard/lib/supabase','looga-dashboard/lib/wallet','looga-dashboard/lib/register/preview-access.ts','looga-dashboard/lib/register/model.ts','looga-dashboard/lib/register/types.ts','looga-dashboard/lib/register/validation.ts','looga-dashboard/package.json','looga-dashboard/package-lock.json','looga-webapp','looga-client','looga-scan','back-office','packages').trim(),'')
})

test('I01.10.04.02 selective preload exact incremental perimeter; no protected runtime changes',()=>{
 const expected=[".github/workflows/organizer-dashboard-recipe.yml",".github/workflows/organizer-events-recipe.yml","looga-dashboard/.gitignore","looga-dashboard/app/fonts.css","looga-dashboard/app/layout.tsx","looga-dashboard/lib/register/README.md","looga-dashboard/package.json","looga-dashboard/scripts/prepare-organizer-fonts.cjs","looga-dashboard/tests/organizer-fonts-baseline.cjs","looga-dashboard/tests/organizer-fonts-browser.cjs","looga-dashboard/tests/organizer-fonts.cjs","looga-dashboard/tests/register-isolation.cjs"]
 const changed=git('diff','--name-only','--no-renames','cfe08a25141af1269479f0467f381eb26274b476','ec400003470bcb79783b56b9d7876f3531fb7f53').trim().split('\n').filter(Boolean).sort()
 assert.deepEqual(changed,expected)
 assert.equal(git('diff','--name-only','cfe08a25141af1269479f0467f381eb26274b476','ec400003470bcb79783b56b9d7876f3531fb7f53','--','looga-dashboard/proxy.ts','looga-dashboard/app/(auth)','looga-dashboard/app/(login)','looga-dashboard/app/(register)','looga-dashboard/app/(dashboard)','looga-dashboard/app/api','looga-dashboard/app/globals.css','looga-dashboard/components','looga-dashboard/hooks','looga-dashboard/lib/api','looga-dashboard/lib/supabase','looga-dashboard/lib/wallet','looga-dashboard/lib/register/preview-access.ts','looga-dashboard/lib/register/model.ts','looga-dashboard/lib/register/types.ts','looga-dashboard/lib/register/validation.ts','looga-dashboard/package-lock.json','looga-webapp','looga-client','looga-scan','back-office','packages').trim(),'')
})

test('public font exception admits exactly eight paths for GET/HEAD, preserving all other auth decisions',async()=>{
 const fonts=["/fonts/organizer/dm-sans-5.3.0-latin-400-normal.woff2","/fonts/organizer/dm-sans-5.3.0-latin-500-normal.woff2","/fonts/organizer/dm-sans-5.3.0-latin-600-normal.woff2","/fonts/organizer/dm-sans-5.3.0-latin-700-normal.woff2","/fonts/organizer/syne-5.2.6-latin-400-normal.woff2","/fonts/organizer/syne-5.2.6-latin-600-normal.woff2","/fonts/organizer/syne-5.2.6-latin-700-normal.woff2","/fonts/organizer/syne-5.2.6-latin-800-normal.woff2"]
 const css=read('app/fonts.css')
 assert.deepEqual([...css.matchAll(/url\("(\/fonts\/organizer\/[^"]+)"\)/g)].map(m=>m[1]).sort(),fonts.slice().sort())
 let calls=0,user=null
 const NextResponse={
  next:options=>({kind:'next',options}),
  redirect:url=>({kind:'redirect',url}),
 }
 const mockRequire=name=>{
  if(name==='@supabase/ssr')return {createServerClient:()=>{calls++;return {auth:{getUser:async()=>({data:{user}})}}}}
  if(name==='next/server')return {NextResponse}
  if(name==='./lib/team/preview-access')return teamMod.exports
  if(name==='./lib/register/preview-access')return m.exports
  if(name==='./lib/events/command-center/preview-access'){const cc={exports:{}};new Function('module','exports',ts.transpileModule(read('lib/events/command-center/preview-access.ts'),{compilerOptions:{module:ts.ModuleKind.CommonJS}}).outputText)(cc,cc.exports);return cc.exports}
  throw Error(name)
 }
 const mod={exports:{}}
 new Function('require','module','exports',ts.transpileModule(read('proxy.ts'),{compilerOptions:{module:ts.ModuleKind.CommonJS}}).outputText)(mockRequire,mod,mod.exports)
 const make=(pathname,method)=>({method,url:'http://localhost:3100'+pathname,nextUrl:{pathname,hostname:'localhost'},cookies:{getAll:()=>[]}})
 for(const pathname of fonts)for(const method of ['GET','HEAD']){
  const before=calls,r=await mod.exports.proxy(make(pathname,method))
  assert.equal(r.kind,'next');assert.equal(calls,before)
  assert.equal(r.options.headers['Cache-Control'],'public, max-age=31536000, immutable')
  assert.equal(r.options.headers['X-Content-Type-Options'],'nosniff')
 }
 for(const pathname of ['/','/events','/account','/settings','/payouts','/api/wallet','/fonts/organizer','/fonts/organizer/unknown.woff2','/fonts/organizer/dm-sans-5.3.0-LICENSE.txt',fonts[0]+'/child',fonts[0]+'-evil',fonts[0].toUpperCase(),'/fonts/other/'+fonts[0].split('/').pop()]){
  const before=calls,r=await mod.exports.proxy(make(pathname,'GET'))
  assert.equal(r.kind,'redirect',pathname);assert.equal(r.url.pathname,'/login');assert.equal(calls,before+1)
 }
 for(const method of ['POST','PUT','DELETE','PATCH','OPTIONS']){
  const before=calls,r=await mod.exports.proxy(make(fonts[0],method))
  assert.equal(r.kind,'redirect');assert.equal(calls,before+1)
 }
 for(const pathname of ['/login','/register','/auth/callback']){
  const before=calls,r=await mod.exports.proxy(make(pathname,'GET'))
  assert.equal(r.kind,'next');assert.equal(calls,before+1)
 }
 user={id:'fake-only'}
 assert.equal((await mod.exports.proxy(make('/payouts','GET'))).kind,'next')
 assert.equal((await mod.exports.proxy(make('/login','GET'))).url.pathname,'/')
})
test('I01.10.04.02 exact proxy follow-up perimeter; all other runtime and protections unchanged',()=>{
 const expected=["looga-dashboard/lib/register/README.md","looga-dashboard/proxy.ts","looga-dashboard/tests/organizer-fonts-browser.cjs","looga-dashboard/tests/register-isolation.cjs"]
 const changed=git('diff','--name-only','--no-renames','ec400003470bcb79783b56b9d7876f3531fb7f53','678a89168e0ddd6460b3357fa4814fad7ae56809').trim().split('\n').filter(Boolean).sort()
 assert.deepEqual(changed,expected)
 assert.equal(git('diff','--name-only','ec400003470bcb79783b56b9d7876f3531fb7f53','678a89168e0ddd6460b3357fa4814fad7ae56809','--','looga-dashboard/app','looga-dashboard/components','looga-dashboard/hooks','looga-dashboard/lib/api','looga-dashboard/lib/supabase','looga-dashboard/lib/wallet','looga-dashboard/lib/register/preview-access.ts','looga-dashboard/lib/register/model.ts','looga-dashboard/lib/register/types.ts','looga-dashboard/lib/register/validation.ts','looga-dashboard/package.json','looga-dashboard/package-lock.json','looga-webapp','looga-client','looga-scan','back-office','packages').trim(),'')
})

test('CSS experiment is opt-in in CI only; default configuration and all runtime preserved',()=>{
 const oldConfig=git('show','678a89168e0ddd6460b3357fa4814fad7ae56809:looga-dashboard/next.config.ts')
 const current=read('next.config.ts')
 const option="  // I01.10.04.02: experimental delivery only, never enabled by default.\n  ...(process.env.CI === \"true\" && process.env.LOOGA_INLINE_CSS_EXPERIMENT === \"1\"\n    ? { experimental: { inlineCss: true } }\n    : {}),\n"
 assert.equal(current.replace(option,''),oldConfig)
 const js=ts.transpileModule(current,{compilerOptions:{module:ts.ModuleKind.CommonJS,esModuleInterop:true}}).outputText
 const resolveConfig=env=>{
  const mod={exports:{}}
  new Function('require','module','exports','process',js)(require,mod,mod.exports,{env,cwd:()=>app})
  return mod.exports.default
 }
 const normal=resolveConfig({})
 assert.deepEqual(resolveConfig({LOOGA_INLINE_CSS_EXPERIMENT:'1'}),normal)
 assert.deepEqual(resolveConfig({CI:'true'}),normal)
 assert.deepEqual(resolveConfig({CI:'true',LOOGA_INLINE_CSS_EXPERIMENT:'0'}),normal)
 assert.deepEqual(resolveConfig({CI:'true',LOOGA_INLINE_CSS_EXPERIMENT:'1'}),{...normal,experimental:{inlineCss:true}})
 const expected=[".github/workflows/organizer-dashboard-recipe.yml",".github/workflows/organizer-events-recipe.yml","looga-dashboard/lib/events/css-render-recipe.cjs","looga-dashboard/lib/register/README.md","looga-dashboard/next.config.ts","looga-dashboard/tests/register-isolation.cjs"]
 const changed=git('diff','--name-only','--no-renames','678a89168e0ddd6460b3357fa4814fad7ae56809','67b9f0714ec5262c96848bdad58ad411143a60a2').trim().split('\n').filter(Boolean).sort()
 assert.deepEqual(changed,expected)
 assert.equal(git('diff','--name-only','678a89168e0ddd6460b3357fa4814fad7ae56809','67b9f0714ec5262c96848bdad58ad411143a60a2','--','looga-dashboard/app','looga-dashboard/proxy.ts','looga-dashboard/components','looga-dashboard/hooks','looga-dashboard/lib/api','looga-dashboard/lib/supabase','looga-dashboard/lib/wallet','looga-dashboard/lib/register/preview-access.ts','looga-dashboard/lib/register/model.ts','looga-dashboard/lib/register/types.ts','looga-dashboard/lib/register/validation.ts','looga-dashboard/package.json','looga-dashboard/package-lock.json','looga-dashboard/scripts/prepare-organizer-fonts.cjs','looga-webapp','looga-client','looga-scan','back-office','packages').trim(),'')
})

test('I01.10.05 profile isolated in local gated page; frozen protections and exact scope',()=>{
 const old=git('show','67b9f0714ec5262c96848bdad58ad411143a60a2:looga-dashboard/app/(register)/register-preview/page.tsx')
 const page=git('show','2aef2362ebf94fa2d5399eda250010d7c77ebc90:looga-dashboard/app/(register)/register-preview/page.tsx')
 const expectedPage=old.replace("import './register-preview.css'","import ProfileStep from './ProfileStep'\nimport './register-preview.css'").replace(/          <section className="or-stage-slot"[\s\S]*?(?=          <p className="or-login-link")/,"          <ProfileStep />\n")
 assert.equal(page,expectedPage)
 const profile=git('show','2aef2362ebf94fa2d5399eda250010d7c77ebc90:looga-dashboard/app/(register)/register-preview/ProfileStep.tsx')
 assert.match(profile,/^'use client'/)
 assert.match(profile,/initialRegisterState/)
 assert.match(profile,/transitionRegister\(draft, \{ type: 'edit-profile'/)
 assert.match(profile,/validateProfile\(draft.profile, today\(\)\)/)
 assert.match(profile,/event.preventDefault\(\)/)
 assert.match(profile,/noValidate autoComplete="off"/)
 assert.doesNotMatch(profile,/\b(?:fetch|XMLHttpRequest|sendBeacon|localStorage|sessionStorage|indexedDB|document\.cookie|apiRegisterOrganizer|createClient|router\.push)\b|\bname=|\baction=|type: ['"](?:email-challenge|email-result|continue|complete-simulation)['"]/)
 const css=read('app/(register)/register-preview/register-preview.css')
 assert.ok(css.startsWith(git('show','67b9f0714ec5262c96848bdad58ad411143a60a2:looga-dashboard/app/(register)/register-preview/register-preview.css')))
 const workflow=git('show','22120219a8ddf3c0c96337d62a6b1b2904ac9290:.github/workflows/organizer-events-recipe.yml')
 assert.match(workflow,/css-render-ab:\n    if: github.event_name == 'workflow_dispatch'/)
 const expected=[".github/workflows/organizer-dashboard-recipe.yml",".github/workflows/organizer-events-recipe.yml","looga-dashboard/app/(register)/register-preview/ProfileStep.tsx","looga-dashboard/app/(register)/register-preview/page.tsx","looga-dashboard/app/(register)/register-preview/register-preview.css","looga-dashboard/lib/register/OPTIMISATIONS-REPORTEES.md","looga-dashboard/lib/register/README.md","looga-dashboard/tests/register-browser.cjs","looga-dashboard/tests/register-isolation.cjs"]
 assert.deepEqual(git('diff','--name-only','--no-renames','67b9f0714ec5262c96848bdad58ad411143a60a2','2aef2362ebf94fa2d5399eda250010d7c77ebc90').trim().split('\n').filter(Boolean).sort(),expected)
 assert.equal(git('diff','--name-only','67b9f0714ec5262c96848bdad58ad411143a60a2','2aef2362ebf94fa2d5399eda250010d7c77ebc90','--','looga-dashboard/proxy.ts','looga-dashboard/app/(auth)','looga-dashboard/app/(login)','looga-dashboard/app/(dashboard)','looga-dashboard/app/api','looga-dashboard/app/layout.tsx','looga-dashboard/app/fonts.css','looga-dashboard/app/globals.css','looga-dashboard/components','looga-dashboard/hooks','looga-dashboard/lib/api','looga-dashboard/lib/supabase','looga-dashboard/lib/wallet','looga-dashboard/lib/register/preview-access.ts','looga-dashboard/lib/register/model.ts','looga-dashboard/lib/register/types.ts','looga-dashboard/lib/register/validation.ts','looga-dashboard/next.config.ts','looga-dashboard/package.json','looga-dashboard/package-lock.json','looga-dashboard/scripts/prepare-organizer-fonts.cjs','looga-webapp','looga-client','looga-scan','back-office','packages').trim(),'')
})

test('performance register follow-up changes only documentation and its scope test',()=>{
 const expected=["looga-dashboard/lib/register/OPTIMISATIONS-REPORTEES.md","looga-dashboard/tests/register-isolation.cjs"]
 assert.deepEqual(git('diff','--name-only','--no-renames','2aef2362ebf94fa2d5399eda250010d7c77ebc90','fabbfa8b5c9f1d34c8a4c82374a452e337b74058').trim().split('\n').filter(Boolean).sort(),expected)
})

test('I01.10.06 strictly local email simulation, original gate and model intact',()=>{
 const oldPage=git('show','fabbfa8b5c9f1d34c8a4c82374a452e337b74058:looga-dashboard/app/(register)/register-preview/page.tsx')
 const expectedPage=oldPage.replace("import { initialRegisterState } from '@/lib/register/model'\n","").replace("import type { RegisterStage } from '@/lib/register/types'\n","").replace(/  const \{ stage \} = initialRegisterState\(\)[\s\S]*?(?=  return \()/,"").replace(/          <ol className="or-steps"[\s\S]*?          <\/ol>\n/,"")
 assert.equal(read('app/(register)/register-preview/page.tsx'),expectedPage)
 const profile=git('show','91f0048de360872320334956642d5ed31896c5b2:looga-dashboard/app/(register)/register-preview/ProfileStep.tsx'),adapter=read('lib/register/preview-email.ts')
 for(const code of [profile,adapter])assert.doesNotMatch(code,/\b(?:fetch|XMLHttpRequest|sendBeacon|localStorage|sessionStorage|indexedDB|document\.cookie|apiRegisterOrganizer|createClient|router\.push)\b|\bname=|\baction=/)
 assert.match(profile,/createPreviewEmailAdapter/)
 assert.match(profile,/type: 'email-challenge'/)
 assert.match(profile,/type: 'email-result'/)
 assert.match(profile,/type: 'continue'/)
 assert.doesNotMatch(profile,/type: 'complete-simulation'/)
 assert.match(profile,/event.preventDefault\(\)/)
 assert.match(profile,/Simulation locale : aucun e-mail envoyé/)
 assert.match(adapter,/REGISTER_POLICY.emailMaxAttemptsPerCode/)
 assert.match(adapter,/REGISTER_POLICY.emailResendDelaySeconds/)
 assert.match(adapter,/REGISTER_POLICY.emailCodeLifetimeSeconds/)
 assert.ok(read('app/(register)/register-preview/register-preview.css').startsWith(git('show','fabbfa8b5c9f1d34c8a4c82374a452e337b74058:looga-dashboard/app/(register)/register-preview/register-preview.css')))
 const expected=[".github/workflows/organizer-dashboard-recipe.yml",".github/workflows/organizer-events-recipe.yml",".github/workflows/organizer-register-recipe.yml","looga-dashboard/app/(register)/register-preview/ProfileStep.tsx","looga-dashboard/app/(register)/register-preview/page.tsx","looga-dashboard/app/(register)/register-preview/register-preview.css","looga-dashboard/lib/register/README.md","looga-dashboard/lib/register/preview-email.ts","looga-dashboard/tests/register-browser.cjs","looga-dashboard/tests/register-email.cjs","looga-dashboard/tests/register-isolation.cjs"]
 assert.deepEqual(git('diff','--name-only','--no-renames','fabbfa8b5c9f1d34c8a4c82374a452e337b74058','91f0048de360872320334956642d5ed31896c5b2').trim().split('\n').filter(Boolean).sort(),expected)
 assert.equal(git('diff','--name-only','fabbfa8b5c9f1d34c8a4c82374a452e337b74058','91f0048de360872320334956642d5ed31896c5b2','--','looga-dashboard/proxy.ts','looga-dashboard/app/(auth)','looga-dashboard/app/(login)','looga-dashboard/app/(dashboard)','looga-dashboard/app/api','looga-dashboard/app/layout.tsx','looga-dashboard/app/fonts.css','looga-dashboard/app/globals.css','looga-dashboard/components','looga-dashboard/hooks','looga-dashboard/lib/api','looga-dashboard/lib/supabase','looga-dashboard/lib/wallet','looga-dashboard/lib/register/preview-access.ts','looga-dashboard/lib/register/model.ts','looga-dashboard/lib/register/types.ts','looga-dashboard/lib/register/validation.ts','looga-dashboard/lib/register/OPTIMISATIONS-REPORTEES.md','looga-dashboard/next.config.ts','looga-dashboard/package.json','looga-dashboard/package-lock.json','looga-dashboard/scripts/prepare-organizer-fonts.cjs','looga-webapp','looga-client','looga-scan','back-office','packages').trim(),'')
})

test('I01.10.06 browser clock correction is test-only and precedes hydration',()=>{
 const browser=read('tests/register-browser.cjs')
 assert.equal((browser.match(/page\.clock\.install/g)||[]).length,1)
 assert.ok(browser.indexOf('page.clock.install')<browser.indexOf("page.goto('http://127.0.0.1:3100/register-preview')"))
 assert.match(browser,/page\.clock\.fastForward\(60000\)/)
 assert.match(browser,/page\.clock\.fastForward\(600000\)/)
 const expected=["looga-dashboard/lib/register/README.md","looga-dashboard/tests/register-browser.cjs","looga-dashboard/tests/register-isolation.cjs"]
 assert.deepEqual(git('diff','--name-only','--no-renames','91f0048de360872320334956642d5ed31896c5b2','48713435a7d2dec68a52125fd197a35a65e58714').trim().split('\n').filter(Boolean).sort(),expected)
 assert.equal(git('diff','--name-only','91f0048de360872320334956642d5ed31896c5b2','48713435a7d2dec68a52125fd197a35a65e58714','--','looga-dashboard/app','looga-dashboard/proxy.ts','looga-dashboard/lib/register/preview-email.ts','looga-dashboard/lib/register/model.ts','looga-dashboard/lib/register/types.ts','looga-dashboard/lib/register/validation.ts','looga-dashboard/lib/register/preview-access.ts','looga-dashboard/next.config.ts','looga-dashboard/package.json','looga-dashboard/package-lock.json','looga-dashboard/lib/api','looga-dashboard/lib/supabase','looga-dashboard/lib/wallet','looga-webapp','looga-client','looga-scan','back-office','packages','.github/workflows').trim(),'')
})

test('I01.10.06 temporal browser scenario isolated from all twelve native font measurements',()=>{
 const browser=read('tests/register-browser.cjs')
 assert.match(browser,/const widths=\[320,360,390,767,768,820,1024,1280,1440,1536,1649,1920\]/)
 assert.match(browser,/const cases=\[\.\.\.widths\.map\(width=>\(\{width,timed:false\}\)\),\{width:390,timed:true\}\]/)
 assert.match(browser,/if\(timed\)await page\.clock\.install/)
 assert.match(browser,/if\(!timed\)await verifyOrganizerFonts\(page\)/)
 assert.match(browser,/page\.clock\.fastForward\(60000\)/)
 assert.match(browser,/page\.clock\.fastForward\(600000\)/)
 const expected=["looga-dashboard/lib/register/README.md","looga-dashboard/tests/register-browser.cjs","looga-dashboard/tests/register-isolation.cjs"]
 assert.deepEqual(git('diff','--name-only','--no-renames','48713435a7d2dec68a52125fd197a35a65e58714','db796b352d0e0ceb26723136460be8e76d345b0a').trim().split('\n').filter(Boolean).sort(),expected)
 assert.equal(git('diff','--name-only','48713435a7d2dec68a52125fd197a35a65e58714','db796b352d0e0ceb26723136460be8e76d345b0a','--','looga-dashboard/app','looga-dashboard/proxy.ts','looga-dashboard/lib/register/preview-email.ts','looga-dashboard/lib/register/model.ts','looga-dashboard/lib/register/types.ts','looga-dashboard/lib/register/validation.ts','looga-dashboard/lib/register/preview-access.ts','looga-dashboard/next.config.ts','looga-dashboard/package.json','looga-dashboard/package-lock.json','looga-dashboard/lib/api','looga-dashboard/lib/supabase','looga-dashboard/lib/wallet','looga-webapp','looga-client','looga-scan','back-office','packages','.github/workflows').trim(),'')
})

test('I01.10.07 organization preview uses existing model and does not change protected runtime',()=>{
 const source=git('show','d9b0aaa2c43ce917f43c83bfb13f44fbd114d08f:looga-dashboard/app/(register)/register-preview/ProfileStep.tsx')
 assert.match(source,/type: 'edit-organization'/)
 assert.match(source,/validateOrganization\(draft.profile, draft.organization\)/)
 assert.match(source,/effectivePublicName\(draft.profile, organization\)/)
 assert.match(source,/countryCodes.includes\(draft.organization.countryCode\)/)
 assert.match(source,/organization.kind === 'independent' && organization.useOwnName/)
 assert.match(source,/draft.stage === 'security'/)
 assert.doesNotMatch(source,/type: 'complete-simulation'/)
 assert.doesNotMatch(source,/\b(?:fetch|XMLHttpRequest|sendBeacon|localStorage|sessionStorage|indexedDB|document\.cookie|apiRegisterOrganizer|createClient|router\.push)\b|\bname=|\baction=/)
 assert.ok(read('app/(register)/register-preview/register-preview.css').startsWith(git('show','db796b352d0e0ceb26723136460be8e76d345b0a:looga-dashboard/app/(register)/register-preview/register-preview.css')))
 for(const workflow of ['.github/workflows/organizer-events-recipe.yml','.github/workflows/organizer-dashboard-recipe.yml']){
  const previous=git('show','db796b352d0e0ceb26723136460be8e76d345b0a:'+workflow)
  assert.equal(git('show','d9b0aaa2c43ce917f43c83bfb13f44fbd114d08f:'+workflow),previous.replace("      - 'looga-dashboard/app/fonts.css'\n","      - 'looga-dashboard/app/fonts.css'\n      - 'looga-dashboard/app/(register)/**'\n"))
 }
 const expected=[".github/workflows/organizer-dashboard-recipe.yml",".github/workflows/organizer-events-recipe.yml","looga-dashboard/app/(register)/register-preview/ProfileStep.tsx","looga-dashboard/app/(register)/register-preview/register-preview.css","looga-dashboard/lib/register/OPTIMISATIONS-REPORTEES.md","looga-dashboard/lib/register/README.md","looga-dashboard/tests/register-browser.cjs","looga-dashboard/tests/register-isolation.cjs"]
 assert.deepEqual(git('diff','--name-only','--no-renames','db796b352d0e0ceb26723136460be8e76d345b0a','d9b0aaa2c43ce917f43c83bfb13f44fbd114d08f').trim().split('\n').filter(Boolean).sort(),expected)
 assert.equal(git('diff','--name-only','db796b352d0e0ceb26723136460be8e76d345b0a','d9b0aaa2c43ce917f43c83bfb13f44fbd114d08f','--','looga-dashboard/app/(register)/register-preview/page.tsx','looga-dashboard/app/(auth)','looga-dashboard/app/(login)','looga-dashboard/app/(dashboard)','looga-dashboard/app/api','looga-dashboard/proxy.ts','looga-dashboard/app/layout.tsx','looga-dashboard/app/fonts.css','looga-dashboard/app/globals.css','looga-dashboard/components','looga-dashboard/hooks','looga-dashboard/lib/register/preview-email.ts','looga-dashboard/lib/register/model.ts','looga-dashboard/lib/register/types.ts','looga-dashboard/lib/register/validation.ts','looga-dashboard/lib/register/preview-access.ts','looga-dashboard/next.config.ts','looga-dashboard/package.json','looga-dashboard/package-lock.json','looga-dashboard/lib/api','looga-dashboard/lib/supabase','looga-dashboard/lib/wallet','looga-webapp','looga-client','looga-scan','back-office','packages').trim(),'')
})

test('I01.10.08 security is local, model-authoritative and clears the draft on completion',()=>{
 const source=read('app/(register)/register-preview/ProfileStep.tsx')
 assert.match(source,/type: 'edit-security'/)
 assert.match(source,/type: 'complete-simulation'/)
 assert.match(source,/passwordLengthStatus\(security.password\)/)
 assert.match(source,/result.state.kind === 'simulation-complete'/)
 assert.match(source,/setCompletion\(result.state\)/)
 assert.match(source,/setDraft\(initialRegisterState\(\)\)/)
 assert.match(source,/security.termsAccepted/)
 assert.match(source,/Aucun compte ni consentement juridique réel/)
 assert.doesNotMatch(source,/\b(?:fetch|XMLHttpRequest|sendBeacon|localStorage|sessionStorage|indexedDB|document\.cookie|apiRegisterOrganizer|createClient|router\.push)\b|\bname=|\baction=/)
 assert.ok(read('app/(register)/register-preview/register-preview.css').startsWith(git('show','d9b0aaa2c43ce917f43c83bfb13f44fbd114d08f:looga-dashboard/app/(register)/register-preview/register-preview.css')))
 const expected=["looga-dashboard/app/(register)/register-preview/ProfileStep.tsx","looga-dashboard/app/(register)/register-preview/register-preview.css","looga-dashboard/lib/register/OPTIMISATIONS-REPORTEES.md","looga-dashboard/lib/register/README.md","looga-dashboard/tests/register-browser.cjs","looga-dashboard/tests/register-isolation.cjs"]
 assert.deepEqual(git('diff','--name-only','--no-renames','d9b0aaa2c43ce917f43c83bfb13f44fbd114d08f','f2b84b5aa185a20244277b7586bbc87cff078048').trim().split('\n').filter(Boolean).sort(),expected)
 assert.equal(git('diff','--name-only','d9b0aaa2c43ce917f43c83bfb13f44fbd114d08f','f2b84b5aa185a20244277b7586bbc87cff078048','--','looga-dashboard/app/(register)/register-preview/page.tsx','looga-dashboard/app/(auth)','looga-dashboard/app/(login)','looga-dashboard/app/(dashboard)','looga-dashboard/app/api','looga-dashboard/proxy.ts','looga-dashboard/app/layout.tsx','looga-dashboard/app/fonts.css','looga-dashboard/app/globals.css','looga-dashboard/components','looga-dashboard/hooks','looga-dashboard/lib/register/preview-email.ts','looga-dashboard/lib/register/model.ts','looga-dashboard/lib/register/types.ts','looga-dashboard/lib/register/validation.ts','looga-dashboard/lib/register/preview-access.ts','looga-dashboard/next.config.ts','looga-dashboard/package.json','looga-dashboard/package-lock.json','looga-dashboard/lib/api','looga-dashboard/lib/supabase','looga-dashboard/lib/wallet','looga-webapp','looga-client','looga-scan','back-office','packages','.github/workflows').trim(),'')
})

test('I01.10.09 navigation uses existing transitions and preserves all protected runtime',()=>{
 const source=read('app/(register)/register-preview/ProfileStep.tsx')
 assert.match(source,/transitionRegister\(draft, \{ type: 'back' \}/)
 assert.match(source,/verifiedForEmail\(draft.verification, draft.profile.email\)/)
 assert.match(source,/recoverEarlierErrors\(result.errors\)/)
 assert.match(source,/focusOnStage.current/)
 assert.match(source,/setShowPassword\(false\)/)
 assert.match(source,/setShowConfirmation\(false\)/)
 assert.doesNotMatch(source,/\b(?:fetch|XMLHttpRequest|sendBeacon|localStorage|sessionStorage|indexedDB|document\.cookie|apiRegisterOrganizer|createClient|router\.push)\b|\bname=|\baction=/)
 assert.ok(read('app/(register)/register-preview/register-preview.css').startsWith(git('show','f2b84b5aa185a20244277b7586bbc87cff078048:looga-dashboard/app/(register)/register-preview/register-preview.css')))
 const expected=["looga-dashboard/app/(register)/register-preview/ProfileStep.tsx","looga-dashboard/app/(register)/register-preview/register-preview.css","looga-dashboard/lib/register/OPTIMISATIONS-REPORTEES.md","looga-dashboard/lib/register/README.md","looga-dashboard/tests/register-browser.cjs","looga-dashboard/tests/register-isolation.cjs"]
 assert.deepEqual(git('diff','--name-only','--no-renames','f2b84b5aa185a20244277b7586bbc87cff078048','f4b40ea1930765e082bcbb815c67c31096f2540b').trim().split('\n').filter(Boolean).sort(),expected)
 assert.equal(git('diff','--name-only','f2b84b5aa185a20244277b7586bbc87cff078048','f4b40ea1930765e082bcbb815c67c31096f2540b','--','looga-dashboard/app/(register)/register-preview/page.tsx','looga-dashboard/app/(auth)','looga-dashboard/app/(login)','looga-dashboard/app/(dashboard)','looga-dashboard/app/api','looga-dashboard/proxy.ts','looga-dashboard/app/layout.tsx','looga-dashboard/app/fonts.css','looga-dashboard/app/globals.css','looga-dashboard/components','looga-dashboard/hooks','looga-dashboard/lib/register/preview-email.ts','looga-dashboard/lib/register/model.ts','looga-dashboard/lib/register/types.ts','looga-dashboard/lib/register/validation.ts','looga-dashboard/lib/register/preview-access.ts','looga-dashboard/next.config.ts','looga-dashboard/package.json','looga-dashboard/package-lock.json','looga-dashboard/lib/api','looga-dashboard/lib/supabase','looga-dashboard/lib/wallet','looga-webapp','looga-client','looga-scan','back-office','packages','.github/workflows').trim(),'')
})

test('I01.10.10 welcome only uses minimal projection and preserves protected runtime',()=>{
 const source=read('app/(register)/register-preview/ProfileStep.tsx')
 const previous=git('show','f4b40ea1930765e082bcbb815c67c31096f2540b:looga-dashboard/app/(register)/register-preview/ProfileStep.tsx')
 const strip=s=>s.replace(/  if \(completion\) return[\s\S]*?(?=  if \(draft.stage === 'security'\))/, '')
 assert.equal(strip(source),strip(previous))
 const welcome=source.match(/  if \(completion\) return[\s\S]*?(?=  if \(draft.stage === 'security'\))/)?.[0]
 assert.ok(welcome)
 assert.match(welcome,/completion\.firstName/)
 assert.match(welcome,/completion\.publicName/)
 assert.match(welcome,/completion\.initials/)
 assert.match(welcome,/setCompletion\(null\)/)
 assert.doesNotMatch(welcome,/draft\.|\b(?:fetch|localStorage|sessionStorage|router\.push)\b/)
 assert.ok(read('app/(register)/register-preview/register-preview.css').startsWith(git('show','f4b40ea1930765e082bcbb815c67c31096f2540b:looga-dashboard/app/(register)/register-preview/register-preview.css')))
 const expected=["looga-dashboard/app/(register)/register-preview/ProfileStep.tsx","looga-dashboard/app/(register)/register-preview/register-preview.css","looga-dashboard/lib/register/README.md","looga-dashboard/tests/register-browser.cjs","looga-dashboard/tests/register-isolation.cjs"]
 assert.deepEqual(git('diff','--name-only','--no-renames','f4b40ea1930765e082bcbb815c67c31096f2540b','342a18bad9ad05f087ee3528a922cf845bfd914a').trim().split('\n').filter(Boolean).sort(),expected)
})

test('I01.10.11 functional recipe only; exact test/documentation perimeter, all runtime unchanged',()=>{
 const expected=["looga-dashboard/lib/register/OPTIMISATIONS-REPORTEES.md","looga-dashboard/lib/register/README.md","looga-dashboard/tests/register-browser.cjs","looga-dashboard/tests/register-isolation.cjs","looga-dashboard/tests/register-model.cjs"]
 assert.deepEqual(git('diff','--name-only','--no-renames','342a18bad9ad05f087ee3528a922cf845bfd914a','71d2b111e0041ae80dc48921424c0b07caeaf62b').trim().split('\n').filter(Boolean).sort(),expected)
 const browser=read('tests/register-browser.cjs')
 const model=read('tests/register-model.cjs')
 assert.match(browser,/second independent registration, keyboard, stale code/)
 assert.match(browser,/assert.deepEqual\(await storageSnapshot\(\),initialStorage\)/)
 assert.match(model,/new simulation is independent/)
})

test('I01.10.11 closure documentation only; I01.10.12 has an exact non-runtime perimeter',()=>{
 const closure='993eb57e83135c194fceca4f79a81ab052c1c1b2'
 assert.deepEqual(git('diff','--name-only','--no-renames','71d2b111e0041ae80dc48921424c0b07caeaf62b',closure).trim().split('\n').filter(Boolean),['looga-dashboard/lib/register/README.md'])
 assert.deepEqual(git('diff','--name-only','--no-renames',closure,'a170e35e1f8bcffc9540f90dca93ee30ed1b54d0').trim().split('\n').filter(Boolean).sort(),["looga-dashboard/lib/register/INTEGRATION-REALE.md","looga-dashboard/lib/register/README.md","looga-dashboard/tests/register-isolation.cjs"])
 const dossier=read('lib/register/INTEGRATION-REALE.md')
 assert.match(dossier,/NON ACTIVÉ/)
 assert.match(dossier,/BLOCKED-DB/)
 assert.match(dossier,/BLOCKED-BACKEND/)
 assert.match(dossier,/BLOCKED-ENV/)
})
