const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),cp=require('node:child_process')
const base='ce7e68db6db207b2440ed206e059c6bf12b67e53'
const read=p=>fs.readFileSync(p,'utf8')
test('scope includes login only, no wallet/register/API or shared layout changes',()=>{
 const paths=cp.execFileSync('git',['diff','--name-only','--no-renames',base,'HEAD'],{encoding:'utf8'}).trim().split('\n')
 const allowed=new Set(['looga-dashboard/app/(auth)/login/page.tsx','looga-dashboard/app/(login)/login/page.tsx','looga-dashboard/app/(login)/login/login.css','looga-dashboard/lib/login/README.md','looga-dashboard/tests/login-contract.cjs','looga-dashboard/tests/login-browser.cjs','.github/workflows/organizer-login-recipe.yml'])
 assert.ok(paths.length>0);assert.ok(paths.every(p=>allowed.has(p)),paths.join('\n'))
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
