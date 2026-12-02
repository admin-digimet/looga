// Browser recipe, invoked separately from the node unit-test glob.
const {chromium}=require('playwright')
const assert=require('node:assert/strict')
const fs=require('node:fs')
const path=require('node:path')
const out=process.env.RECIPE_OUTPUT||'recipe-output'
const origin=process.env.RECIPE_ORIGIN||'http://127.0.0.1:3100'
async function main(){
 fs.mkdirSync(out,{recursive:true})
 const browser=await chromium.launch({headless:true})
 const report=[]
 try{
 for(const width of [360,390,768,1024,1440]){
 const page=await browser.newPage({viewport:{width,height:900},deviceScaleFactor:1})
 const errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 const check=async name=>{
 await page.evaluate(()=>document.fonts.ready)
 await page.screenshot({path:path.join(out,width+'-'+name+'.png'),fullPage:true,animations:'disabled'})
 const sizes=await page.evaluate(()=>({scroll:document.documentElement.scrollWidth,client:document.documentElement.clientWidth}))
 assert.ok(sizes.scroll<=sizes.client+1,width+' '+name+' horizontal overflow: '+JSON.stringify(sizes))
 }
 try{
 await page.goto(origin+'/events-preview?status=upcoming',{waitUntil:'networkidle'})
 await page.getByRole('heading',{name:'Mes événements',exact:true}).waitFor()
 await check('list')
 // E14.18.05: verify navigation without visiting real dashboard routes.
 const rail=page.locator('.events-preview-rail')
 const nav=page.getByRole('navigation',{name:'Rubriques principales',includeHidden:true})
 const mobile=page.locator('.ep-mobile-toggle')
 const toggle=page.locator('.ep-rail-toggle')
 const widthOfRail=async()=>Math.round((await rail.boundingBox()).width)
 const verifyLinks=async()=>{
  for(const [label,href] of [['Vue d’ensemble','/'],['Événements','/events-preview'],['Mon équipe','/team'],['Reversements','/payouts'],['Paramètres','/settings']]){
   const link=nav.getByRole('link',{name:label,exact:true})
   assert.equal(await link.getAttribute('href'),href)
   assert.equal(await link.getAttribute('title'),label)
   assert.equal(await link.getAttribute('aria-current'),label==='Événements'?'page':null)
  }
  assert.equal(await rail.getByRole('link',{name:'Mon compte',exact:true}).getAttribute('href'),'/settings')
 }
 if(width<768){
  assert.equal(await nav.isVisible(),false)
  assert.equal(await mobile.getAttribute('aria-expanded'),'false')
  assert.equal(await toggle.isVisible(),false)
  await mobile.click()
  await nav.waitFor({state:'visible'})
  assert.equal(await mobile.getAttribute('aria-expanded'),'true')
  await verifyLinks()
  await check('navigation-mobile-open')
  await nav.getByRole('link',{name:'Événements',exact:true}).focus()
  await page.keyboard.press('Escape')
  await nav.waitFor({state:'hidden'})
  assert.equal(await mobile.getAttribute('aria-expanded'),'false')
  assert.equal(await mobile.evaluate(el=>document.activeElement===el),true)
  await mobile.focus()
  await page.keyboard.press('Enter')
  await nav.waitFor({state:'visible'})
  await mobile.click()
  await nav.waitFor({state:'hidden'})
  await check('navigation-mobile-closed')
 }else{
  await nav.waitFor({state:'visible'})
  await verifyLinks()
  assert.equal(await mobile.isVisible(),false)
  const label=nav.locator('a').first().locator('span')
  if(width<=1100){
   assert.equal(await widthOfRail(),72)
   assert.equal(await toggle.isVisible(),false)
   assert.equal(await label.isVisible(),false)
   await check('navigation-tablet-compact')
  }else{
   assert.equal(await widthOfRail(),220)
   assert.equal(await label.isVisible(),true)
   assert.equal(await toggle.getAttribute('aria-expanded'),'true')
   await toggle.click()
   assert.equal(await toggle.getAttribute('aria-expanded'),'false')
   assert.equal(await widthOfRail(),72)
   assert.equal(await label.isVisible(),false)
   await verifyLinks()
   await check('navigation-desktop-collapsed')
   await toggle.focus()
   await page.keyboard.press('Enter')
   assert.equal(await toggle.getAttribute('aria-expanded'),'true')
   assert.equal(await widthOfRail(),220)
   assert.equal(await label.isVisible(),true)
   await check('navigation-desktop-expanded')
  }
 }
 assert.equal(new URL(page.url()).pathname,'/events-preview')
 await page.getByRole('button',{name:'Plus d’actions pour Babi Music Festival'}).click()
 await check('menu')
 await page.getByRole('button',{name:'Billetterie',exact:true}).click()
 await page.getByRole('heading',{name:'Billetterie',exact:true}).waitFor()
 await check('ticketing')
 await page.getByRole('button',{name:'Voir les réservations'}).first().click()
 await page.getByRole('heading',{name:'Participants',exact:true}).waitFor()
 await page.getByRole('button',{name:/Détail babi-r/}).first().click()
 await page.getByRole('dialog').waitFor()
 await check('reservation-dialog')
 await page.keyboard.press('Escape')
 await page.getByRole('dialog').waitFor({state:'hidden'})
 await page.getByRole('button',{name:'Statistiques',exact:true}).click()
 await page.getByRole('heading',{name:'Statistiques',exact:true}).waitFor()
 await check('statistics')
 await page.getByRole('button',{name:'Retour à Mes événements',exact:false}).click()
 await page.locator('#ep-scenario').selectOption('S09')
 await page.getByRole('button',{name:'Suivre les entrées'}).click()
 await page.getByRole('heading',{name:'Entrées',exact:true}).waitFor()
 await check('entries')
 await page.getByRole('button',{name:'Équipe',exact:true}).click()
 await page.getByRole('heading',{name:'Équipe',exact:true}).waitFor()
 await check('team')
 await page.getByRole('button',{name:'Retirer l’agent'}).first().click()
 await page.getByRole('dialog').waitFor()
 await check('team-confirm')
 await page.keyboard.press('Escape')
 await page.getByRole('dialog').waitFor({state:'hidden'})
 assert.deepEqual(errors,[])
 report.push({width,status:'passed',navigation:'passed',navigationMode:width<768?'mobile':width<=1100?'compact':'desktop'})
 }catch(e){report.push({width,status:'failed',error:String(e)});await page.screenshot({path:path.join(out,width+'-failure.png'),fullPage:true}).catch(()=>{})}
 finally{await page.close()}
 }
 }finally{await browser.close();fs.writeFileSync(path.join(out,'report.json'),JSON.stringify(report,null,2))}
 assert.ok(report.every(r=>r.status==='passed'),JSON.stringify(report))
}
main().catch(e=>{console.error(e);process.exitCode=1})
