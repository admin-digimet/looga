const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs')
const axe=require.resolve('axe-core/axe.min.js')
const origin='http://127.0.0.1:3100'
async function verifyVisual(page,width,height){
 const fixed=width>=768&&height>=760
 const before=await page.evaluate(()=>{
  const q=s=>document.querySelector(s),style=s=>getComputedStyle(q(s)),r=s=>q(s).getBoundingClientRect().toJSON()
  return {brand:r('.or-brand'),content:r('.or-brand-content'),logo:r('.or-logo'),footer:r('.or-brand-footer'),main:r('.or-main'),heading:r('.or-heading h1'),headingSize:style('.or-heading h1').fontSize,headingWeight:style('.or-heading h1').fontWeight,fieldSize:style('.or-field input').fontSize,fieldWeight:style('.or-field input').fontWeight,placeholderWeight:getComputedStyle(q('.or-field input'),'::placeholder').fontWeight,labelWeight:style('.or-field').fontWeight,fieldGap:style('.or-field').rowGap,groupGap:style('.or-live-group').rowGap,formGap:style('.or-live-form').rowGap,fields:[...document.querySelectorAll('.or-field input')].map(e=>e.getBoundingClientRect().height),button:r('.or-continue'),overflow:style('.or-main').overflowY,mainScroll:q('.or-main').scrollHeight-q('.or-main').clientHeight,documentScroll:document.documentElement.scrollHeight-innerHeight,scrollWidth:document.documentElement.scrollWidth}
 })
 assert.equal(before.headingSize,width>=768?'40px':'32px')
 assert.equal(before.headingWeight,'800')
 assert.equal(before.fieldSize,'16px');assert.equal(before.fieldWeight,'400');assert.equal(before.placeholderWeight,'400');assert.equal(before.labelWeight,'600')
 assert.equal(before.fieldGap,'5px');assert.equal(before.groupGap,'8px');assert.equal(before.formGap,'16px')
 assert.ok(before.fields.every(h=>h>=44&&h<=45),JSON.stringify(before.fields))
 assert.ok(before.button.height>=54)
 assert.ok(before.scrollWidth<=width,'horizontal overflow '+width+'x'+height)
 if(fixed){
  assert.ok(Math.abs(before.brand.top-16)<=1&&Math.abs(before.brand.bottom-(height-16))<=1,JSON.stringify(before.brand))
  assert.ok(Math.abs((before.content.top+before.content.bottom-before.brand.top-before.brand.bottom)/2)<=2,'brand block not centered '+JSON.stringify(before))
  assert.ok(before.logo.bottom<=before.content.top&&before.content.bottom<=before.footer.top,'brand collision '+JSON.stringify(before))
  assert.equal(before.overflow,'auto')
  assert.ok(before.documentScroll<=1,'document should not scroll '+JSON.stringify(before))
 }else{
  assert.equal(before.overflow,'visible')
  assert.ok(before.documentScroll>0,'natural document scroll expected '+JSON.stringify(before))
  if(width<768)assert.equal(await page.locator('.or-brand-promises').isVisible(),false)
 }
 // Focus a bottom link with the keyboard; scrollIntoView is a second independent path.
 await page.locator('[name=confirmPassword]').focus()
 await page.keyboard.press('Tab')
 assert.equal(await page.evaluate(()=>document.activeElement?.getAttribute('type')),'submit')
 await page.keyboard.press('Tab')
 assert.equal(await page.evaluate(()=>document.activeElement?.getAttribute('href')),'/login')
 await page.getByRole('link',{name:'Se connecter'}).scrollIntoViewIfNeeded()
 const after=await page.evaluate(()=>{
  const brand=document.querySelector('.or-brand').getBoundingClientRect(),main=document.querySelector('.or-main'),link=document.querySelector('.or-login-link a').getBoundingClientRect()
  return {top:brand.top,scroll:main.scrollTop,doc:window.scrollY,linkTop:link.top,linkBottom:link.bottom,mainBottom:main.getBoundingClientRect().bottom}
 })
 assert.ok(after.linkTop>=0&&after.linkBottom<=Math.min(height,after.mainBottom)+1,'bottom link inaccessible '+JSON.stringify(after))
 if(fixed){
  assert.ok(Math.abs(after.top-before.brand.top)<=1&&after.doc<=1,'brand moved '+JSON.stringify(after))
  if(before.mainScroll>2)assert.ok(after.scroll>0,'form scroll not reached '+JSON.stringify(after))
 }else assert.ok(after.doc>0&&after.scroll===0,'expected natural scrolling '+JSON.stringify(after))
 if(process.env.LOGIN_OUTPUT){fs.mkdirSync(process.env.LOGIN_OUTPUT,{recursive:true});await page.screenshot({path:process.env.LOGIN_OUTPUT+'/register-cv-bottom-'+width+'x'+height+'.png'})}
 await page.evaluate(()=>{window.scrollTo(0,0);document.querySelector('.or-main').scrollTop=0})
 console.log('PASS CV01-06 visual geometry, typography, spacing and keyboard scroll '+width+'x'+height)
}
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
   await verifyVisual(page,width,900)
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
   // Preserve accessible alert and focus even when the form scrolls independently.
   await page.locator('.or-register-live .or-live-error[role="alert"]').scrollIntoViewIfNeeded()
   await page.addScriptTag({path:axe});const result=await page.evaluate(()=>window.axe.run())
   assert.deepEqual(result.violations.map(v=>({id:v.id,nodes:v.nodes.map(n=>({target:n.target,summary:n.failureSummary}))})),[])
   console.log('PASS real register Chromium, intercepted API, no external calls, axe: '+width+'px')
   await page.close()
  }
  // Real document scroll fallback at short heights, including landscape phones.
  for(const [width,height] of [[390,500],[767,420],[768,600],[1024,600],[1440,759],[1440,760],[1440,768],[1920,1080]]){
   const page=await browser.newPage({viewport:{width,height}})
   await page.route('**/*',route=>new URL(route.request().url()).origin===origin?route.continue():route.abort())
   await page.goto(origin+'/register')
   await page.getByRole('heading',{name:'Rejoins Looga.'}).waitFor()
   await page.evaluate(()=>document.fonts.ready)
   await verifyVisual(page,width,height)
   await page.addScriptTag({path:axe})
   assert.deepEqual(await page.evaluate(async()=> (await window.axe.run()).violations.map(v=>v.id)),[])
   console.log('PASS CV short/landscape/desktop viewport '+width+'x'+height)
   await page.close()
  }
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
