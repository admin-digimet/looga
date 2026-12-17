const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs')
const {verifyOrganizerFonts}=require('./organizer-fonts-browser.cjs')
const axe=require.resolve('axe-core/axe.min.js')
;(async()=>{
 const browser=await chromium.launch({headless:true});try{
 for(const width of [320,360,390,767,768,820,1024,1280,1440,1536,1649,1920]){
  const page=await browser.newPage({viewport:{width,height:900}})
  let requests=0
  await page.route('**/auth/v1/token**',async route=>{requests++;await route.fulfill({status:401,headers:{'access-control-allow-origin':'*','content-type':'application/json'},body:'{"error":"test"}'})})
  await page.goto('http://127.0.0.1:3100/login');await page.getByRole('heading',{name:'Bon retour.'}).waitFor()
  assert.equal(await page.locator('.ol-features').isVisible(),width>=768)
  await page.evaluate(()=>document.fonts.ready)
  await verifyOrganizerFonts(page)
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
  const typography=await page.locator('.ol-slogan').evaluate(el=>{
   const bounds=el.getBoundingClientRect(), words=[]
   const walker=document.createTreeWalker(el,NodeFilter.SHOW_TEXT)
   for(let node=walker.nextNode();node;node=walker.nextNode()){
    for(const match of node.textContent.matchAll(/\S+/gu)){
     const range=document.createRange();range.setStart(node,match.index);range.setEnd(node,match.index+match[0].length)
     const rects=Array.from(range.getClientRects()).filter(r=>r.width>0&&r.height>0)
     words.push({word:match[0],rects:rects.map(r=>({left:r.left,right:r.right,top:r.top,bottom:r.bottom})),fits:rects.every(r=>r.left>=bounds.left-1&&r.right<=bounds.right+1)})
    }
   }
   const lineTops=[...new Set(words.flatMap(w=>w.rects.map(r=>Math.round(r.top))))]
   return {words,lines:lineTops.length,width:bounds.width,fontSize:parseFloat(getComputedStyle(el).fontSize)}
  })
  assert.deepEqual(typography.words.map(w=>w.word),['TOUT','POUR','TES','ÉVÉNEMENTS.'])
  assert.ok(typography.words.every(w=>w.rects.length===1&&w.fits),'Broken or overflowing slogan word at '+width+'px: '+JSON.stringify(typography))
  assert.ok(typography.lines<=3,'Unexpected slogan line count at '+width+'px')
  if(typography.width>400)assert.equal(typography.lines,2,'Wide panel slogan must use two lines at '+width+'px: '+JSON.stringify(typography))
  console.log('PASS slogan geometry: '+width+'px, '+typography.lines+' lines, '+typography.fontSize+'px')
  if(process.env.LOGIN_OUTPUT){fs.mkdirSync(process.env.LOGIN_OUTPUT,{recursive:true});await page.screenshot({path:process.env.LOGIN_OUTPUT+'/login-clean-'+width+'.png',fullPage:true})}
  await page.getByLabel('Adresse email').fill('test@example.invalid')
  await page.getByLabel('Mot de passe',{exact:true}).fill('fake-test-only')
  await page.getByRole('button',{name:'Afficher le mot de passe'}).click()
  assert.equal(await page.locator('#ol-password').getAttribute('type'),'text')
  await page.getByRole('button',{name:'Masquer le mot de passe'}).click()
  assert.equal(await page.locator('#ol-password').getAttribute('type'),'password')
  await page.getByRole('button',{name:'Se connecter',exact:true}).click()
  const alert=page.locator('.ol-login .ol-alert[role="alert"]');await alert.getByText(/Email ou mot de passe incorrect/).waitFor();assert.match(await alert.innerText(),/Email ou mot de passe incorrect/)
  assert.equal(requests,1);assert.equal(await page.getByRole('link',{name:'S’inscrire'}).getAttribute('href'),'/register')
  await page.addScriptTag({path:axe});const result=await page.evaluate(()=>window.axe.run());assert.deepEqual(result.violations.map(v=>({id:v.id,nodes:v.nodes.map(n=>({target:n.target,summary:n.failureSummary}))})),[])
  if(process.env.LOGIN_OUTPUT){fs.mkdirSync(process.env.LOGIN_OUTPUT,{recursive:true});await page.screenshot({path:process.env.LOGIN_OUTPUT+'/login-'+width+'.png',fullPage:true})}
  console.log('PASS login Chromium + axe: '+width+'px');await page.close()
 }
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
