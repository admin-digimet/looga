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

test('preview requires exact explicit local opt-in; hosted, prod and other hosts fail closed',()=>{
 const ok={nodeEnv:'development',enabled:'1'}
 for(const host of ['localhost','127.0.0.1','[::1]','::1'])assert.equal(canViewRegisterPreview(ok,host),true)
 for(const env of [{},{nodeEnv:'development'},{...ok,enabled:'true'},{...ok,enabled:'0'},{...ok,nodeEnv:'production'},{...ok,nodeEnv:'test'},{...ok,vercel:'1'},{...ok,vercel:''},{...ok,vercelEnv:'preview'},{...ok,vercelEnv:'production'},{...ok,vercelEnv:''}])assert.equal(canViewRegisterPreview(env,'localhost'),false)
 for(const host of [undefined,'','example.com','localhost.example.com','127.0.0.2','0.0.0.0'])assert.equal(canViewRegisterPreview(ok,host),false)
 assert.equal(isRegisterPreviewPath('/register-preview'),true)
 for(const p of ['/register','/login','/payouts','/wallet-preview','/register-preview/','/register-preview/child','/api/register-preview','/register-preview-evil','/REGISTER-PREVIEW'])assert.equal(isRegisterPreviewPath(p),false)
})
test('proxy has exactly one isolated exception, preserving every original auth decision',()=>{
 const source=read('proxy.ts')
 const imp="import { canViewRegisterPreview, isRegisterPreviewPath } from './lib/register/preview-access'\n\n"
 const gate="  // I01.10.02: exact, local-only, simulation route; no Supabase call.\n  if (isRegisterPreviewPath(request.nextUrl.pathname)) {\n    const enabled = canViewRegisterPreview({\n      nodeEnv: process.env.NODE_ENV,\n      enabled: process.env.LOOGA_REGISTER_PREVIEW,\n      vercel: process.env.VERCEL,\n      vercelEnv: process.env.VERCEL_ENV,\n    }, request.nextUrl.hostname)\n    const headers = { 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex, nofollow' }\n    return enabled ? NextResponse.next({ request, headers }) : new NextResponse(null, { status: 404, headers })\n  }\n"
 assert.ok(source.includes(imp));assert.ok(source.includes(gate))
 assert.equal(source.replace(imp,'').replace(gate,''),git('show',base+':looga-dashboard/proxy.ts'))
 assert.ok(source.indexOf('if (isRegisterPreviewPath')<source.indexOf('createServerClient('))
 assert.match(gate,/status: 404/);assert.match(gate,/no-store/);assert.match(gate,/noindex, nofollow/)
})
test('page independently gated; no data entry or real transport; all CSS scoped',()=>{
 const p=read('app/(register)/register-preview/page.tsx')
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
 assert.equal(git('diff','--name-only',base,'HEAD','--','looga-dashboard/app/(auth)','looga-dashboard/app/(login)','looga-dashboard/app/(dashboard)','looga-dashboard/app/api','looga-dashboard/lib/api','looga-dashboard/lib/supabase','looga-dashboard/lib/wallet','looga-dashboard/components/wallet','looga-dashboard/hooks/wallet','looga-dashboard/app/globals.css','looga-webapp','looga-client','looga-scan','back-office','packages').trim(),'')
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
 const changed=git('diff','--name-only','--no-renames','cfe08a25141af1269479f0467f381eb26274b476','HEAD').trim().split('\n').filter(Boolean).sort()
 assert.deepEqual(changed,expected)
 assert.equal(git('diff','--name-only','cfe08a25141af1269479f0467f381eb26274b476','HEAD','--','looga-dashboard/proxy.ts','looga-dashboard/app/(auth)','looga-dashboard/app/(login)','looga-dashboard/app/(register)','looga-dashboard/app/(dashboard)','looga-dashboard/app/api','looga-dashboard/app/globals.css','looga-dashboard/components','looga-dashboard/hooks','looga-dashboard/lib/api','looga-dashboard/lib/supabase','looga-dashboard/lib/wallet','looga-dashboard/lib/register/preview-access.ts','looga-dashboard/lib/register/model.ts','looga-dashboard/lib/register/types.ts','looga-dashboard/lib/register/validation.ts','looga-dashboard/package-lock.json','looga-webapp','looga-client','looga-scan','back-office','packages').trim(),'')
})
