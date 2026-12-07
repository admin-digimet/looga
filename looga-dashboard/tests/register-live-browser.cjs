const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs')
const axe=require.resolve('axe-core/axe.min.js')
const origin='http://127.0.0.1:3100'
;(async()=>{
 const browser=await chromium.launch({headless:true})
 try{
  for(const width of [320,360,390,767,768,820,1024,1280,1440,1536,1649,1920]){
   const page=await browser.newPage({viewport:{width,height:900}})
   const requests=[],external=[]
   await page.route('**/*',async route=>{
    const req=route.request(),url=new URL(req.url())
    if(url.pathname==='/auth/register-organizer'&&url.origin===origin){requests.push(req.postDataJSON());return route.fulfill({status:400,contentType:'application/json',body:JSON.stringify({error:'Inscription de test refusée'})})}
    if(url.origin!==origin){external.push(url.origin);return route.abort()}
    return route.continue()
   })
   await page.goto(origin+'/register')
   await page.getByRole('heading',{name:'Rejoins Looga.'}).waitFor()
   await page.evaluate(()=>document.fonts.ready)
   assert.equal(await page.locator('.or-brand-promises').isVisible(),width>=768)
   assert.equal(await page.locator('.or-register-preview').count(),0)
   assert.equal(await page.locator('form input').count(),7)
   assert.equal(await page.locator('form input[required]').count(),5)
   assert.equal(await page.getByRole('link',{name:'Se connecter'}).getAttribute('href'),'/login')
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'overflow '+width)
   const geometry=await page.locator('.or-slogan').evaluate(el=>{const r=el.getBoundingClientRect(),w=document.createTreeWalker(el,NodeFilter.SHOW_TEXT);for(let n=w.nextNode();n;n=w.nextNode()){for(const m of n.textContent.matchAll(/\S+/gu)){const range=document.createRange();range.setStart(n,m.index);range.setEnd(n,m.index+m[0].length);const rects=[...range.getClientRects()];if(rects.length!==1||rects.some(x=>x.left<r.left-1||x.right>r.right+1))return false}}return true})
   assert.ok(geometry,'slogan '+width)
   if(process.env.LOGIN_OUTPUT){fs.mkdirSync(process.env.LOGIN_OUTPUT,{recursive:true});await page.screenshot({path:process.env.LOGIN_OUTPUT+'/register-live-'+width+'.png',fullPage:true})}
   await page.locator('[name=name]').fill('Test fictif')
   await page.locator('[name=organization_name]').fill('Organisation test')
   await page.locator('[name=email]').fill('test@example.invalid')
   await page.locator('[name=password]').fill('fake-test-only')
   await page.locator('[name=confirmPassword]').fill('different')
   await page.getByRole('button',{name:'Créer mon compte'}).click()
   await page.getByRole('alert').getByText(/correspondent pas/).waitFor()
   assert.equal(requests.length,0)
   await page.locator('[name=confirmPassword]').fill('fake-test-only')
   await page.getByRole('button',{name:'Créer mon compte'}).click()
   await page.getByRole('alert').getByText('Inscription de test refusée').waitFor()
   assert.deepEqual(requests,[{name:'Test fictif',email:'test@example.invalid',password:'fake-test-only',organization_name:'Organisation test'}])
   assert.deepEqual(external,[])
   assert.ok(await page.getByRole('button',{name:'Créer mon compte'}).isEnabled())
   await page.addScriptTag({path:axe});const result=await page.evaluate(()=>window.axe.run())
   assert.deepEqual(result.violations.map(v=>({id:v.id,nodes:v.nodes.map(n=>({target:n.target,summary:n.failureSummary}))})),[])
   console.log('PASS real register Chromium, intercepted API, no external calls, axe: '+width+'px')
   await page.close()
  }
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
