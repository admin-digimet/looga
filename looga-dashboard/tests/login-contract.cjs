const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),cp=require('node:child_process')
const base='ce7e68db6db207b2440ed206e059c6bf12b67e53'
const read=p=>fs.readFileSync(p,'utf8')
test('scope includes login only, no wallet/register/API or shared layout changes',()=>{
 const paths=cp.execFileSync('git',['diff','--name-only','--no-renames',base,'af7ec56a1303229d39f5a443e53dd2423a768a46'],{encoding:'utf8'}).trim().split('\n')
 const allowed=new Set(['looga-dashboard/app/(auth)/login/page.tsx','looga-dashboard/app/(login)/login/page.tsx','looga-dashboard/app/(login)/login/login.css','looga-dashboard/lib/login/README.md','looga-dashboard/tests/login-contract.cjs','looga-dashboard/tests/login-browser.cjs','.github/workflows/organizer-login-recipe.yml'])
 assert.deepEqual([...paths].sort(),[...allowed].sort())
 const integrated=cp.execFileSync('git',['diff','--name-only','--no-renames','5c7881d3b252476b7cb5afba1fc4bd7d3285f9e4','b020a4a625c9032cda8b5151146c0acde8b2e2f9'],{encoding:'utf8'}).trim().split('\n')
 assert.deepEqual([...integrated].sort(),[...allowed].sort())
 for(const p of ['app/(login)/login/page.tsx','app/(login)/login/login.css']) assert.equal(cp.execFileSync('git',['show','b020a4a625c9032cda8b5151146c0acde8b2e2f9:looga-dashboard/'+p],{encoding:'utf8'}),cp.execFileSync('git',['show','af7ec56a1303229d39f5a443e53dd2423a768a46:looga-dashboard/'+p],{encoding:'utf8'}))
 assert.equal(read('app/(login)/login/page.tsx'),cp.execFileSync('git',['show','af7ec56a1303229d39f5a443e53dd2423a768a46:looga-dashboard/app/(login)/login/page.tsx'],{encoding:'utf8'}))
 assert.equal(fs.existsSync('app/(auth)/login/page.tsx'),false)
})
test('login preserves role gate, session handoff, and redirect order',()=>{
 const p=read('app/(login)/login/page.tsx')
 const markers=['await apiLogin(email, password)', "data.user.role !== 'organizer' || !data.organizer",'await supabase.auth.setSession','if (sessionError)',"router.push('/')",'router.refresh()']
 let pos=-1;for(const marker of markers){const next=p.indexOf(marker);assert.ok(next>pos,marker);pos=next}
 assert.match(p,/if \(submitting.current\) return/);assert.match(p,/access_token: data.token/);assert.match(p,/refresh_token: data.refresh_token/)
 assert.match(p,/autoComplete="username"/);assert.match(p,/autoComplete="current-password"/);assert.match(p,/role="alert"/);assert.match(p,/href="\/register"/)
 assert.doesNotMatch(p,/localStorage|sessionStorage|console\.log|href="#"/)
})

test('I01.10.01.02: slogan uses real panel width and leaves all other login styles unchanged',()=>{
 const p='app/(login)/login/login.css', original=cp.execFileSync('git',['show','39d943be6d8ab6de9a013e6cfb5f7fee37c1b920:looga-dashboard/'+p],{encoding:'utf8'}), css=read(p)
 const withoutSlogan=s=>s.replace(/@container \(max-width:400px\)\{\.ol-slogan\{[^{}]*\}\}\n/g,'').replace(/\.ol-(?:brand-content|slogan)\{[^{}]*\}/g,'')
 assert.equal(withoutSlogan(css),withoutSlogan(original))
 assert.match(css,/\.ol-brand-content\{[^}]*container-type:inline-size/)
 assert.match(css,/\.ol-slogan\{[^}]*font-size:min\(54px,6\.2cqi\)[^}]*overflow-wrap:normal;word-break:normal;hyphens:none/)
 assert.match(css,/@container \(max-width:400px\)\{\.ol-slogan\{font-size:min\(36px,7\.5cqi\)\}\}/)
})
