// Browser smoke tests of live route code using isolated test adapter in CI.
const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path')
const out=process.env.RECIPE_OUTPUT||'recipe-output',origin=process.env.RECIPE_ORIGIN||'http://127.0.0.1:3100'
async function main(){
 fs.mkdirSync(out,{recursive:true});const browser=await chromium.launch({headless:true}),report=[]
 try{
 for(const width of [360,390,768,1024,1440]){
 const page=await browser.newPage({viewport:{width,height:900},deviceScaleFactor:1}),errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 try{
 await page.goto(origin+'/events',{waitUntil:'networkidle'})
 await page.getByRole('heading',{name:'Mes événements',exact:true}).waitFor()
 const rail=page.locator('.looga-pro-sidebar'),nav=rail.getByRole('navigation',{name:'Rubriques principales',includeHidden:true})
 const mobile=rail.locator('.lp-mobile-toggle'),toggle=rail.locator('.lp-rail-toggle')
 const railWidth=async()=>Math.round((await rail.boundingBox()).width)
 const verify=async()=>{
  for(const [label,href] of [['Vue d’ensemble','/'],['Événements','/events'],['Mon équipe','/team'],['Reversements','/payouts'],['Paramètres','/settings']]){
   const link=nav.getByRole('link',{name:label,exact:true})
   assert.equal(await link.getAttribute('href'),href)
   assert.equal(await link.getAttribute('aria-current'),href==='/events'?'page':null)
  }
  assert.equal(await rail.getByRole('link',{name:'Mon compte',exact:true}).getAttribute('href'),'/settings')
  assert.equal(await rail.getByRole('button',{name:'Déconnexion',exact:true}).isVisible(),true)
 }
 if(width<768){
  assert.equal(await nav.isVisible(),false)
  await mobile.click();await nav.waitFor({state:'visible'});await verify()
  await page.screenshot({path:path.join(out,width+'-menu-open.png'),fullPage:true})
  await nav.getByRole('link',{name:'Événements',exact:true}).focus()
  await page.keyboard.press('Escape');await nav.waitFor({state:'hidden'})
  assert.equal(await mobile.evaluate(el=>document.activeElement===el),true)
  assert.equal(await mobile.getAttribute('aria-expanded'),'false')
  const main=page.locator('.looga-pro-content')
  const topBefore=await rail.boundingBox()
  await mobile.click()
  const drawer=rail.getByRole('dialog',{name:'Menu organisateur'})
  await drawer.waitFor({state:'visible'})
  assert.equal(await main.evaluate(el=>el.inert),true)
  assert.equal(await main.evaluate(el=>getComputedStyle(el).overflowY),'hidden')
  // Visibility alone does not guarantee the CSS entrance animation has finished.
  await drawer.evaluate(async el=>{await Promise.all(el.getAnimations().map(a=>a.finished.catch(()=>{})))})
  const drawerBox=await drawer.boundingBox()
  assert.ok(drawerBox&&drawerBox.width<width&&Math.abs(drawerBox.x)<0.5, 'Drawer geometry after animation: '+JSON.stringify(drawerBox))

  assert.equal((await rail.boundingBox()).height,topBefore.height)
  await drawer.getByRole('button',{name:'Fermer le menu latéral'}).click()
  await drawer.waitFor({state:'hidden'})
  await page.waitForFunction(()=>document.querySelector('.looga-pro-content')?.inert===false)
  assert.equal(await main.evaluate(el=>el.inert),false)
  await mobile.click();await drawer.waitFor({state:'visible'})
  await page.mouse.click(width-5,400);await drawer.waitFor({state:'hidden'})
  await mobile.click();await drawer.waitFor({state:'visible'})
  await drawer.evaluate(el=>{const start=new Touch({identifier:1,target:el,clientX:190,clientY:200}),end=new Touch({identifier:1,target:el,clientX:70,clientY:200});el.dispatchEvent(new TouchEvent('touchstart',{bubbles:true,touches:[start]}));el.dispatchEvent(new TouchEvent('touchend',{bubbles:true,changedTouches:[end]}))})
  await drawer.waitFor({state:'hidden'})
  await mobile.click();await drawer.waitFor({state:'visible'})
  await nav.getByRole('link',{name:'Événements',exact:true}).click()
  await drawer.waitFor({state:'hidden'})

 }else{
  await verify()
  if(width<=1100){assert.equal(await railWidth(),72);assert.equal(await toggle.isVisible(),false)}
  else{
   assert.equal(await railWidth(),220)
   await toggle.click();assert.equal(await railWidth(),72);await verify()
   await page.screenshot({path:path.join(out,width+'-rail-collapsed.png'),fullPage:true})
   await toggle.focus();await page.keyboard.press('Enter');assert.equal(await railWidth(),220)
  }
 }

 await page.getByRole('heading',{name:'CI Festival',exact:true}).waitFor()
 assert.equal(await page.locator('.real-event-card').count(),2)
 assert.equal(await page.locator('.real-create').getAttribute('href'),'/events/new')
 assert.equal(await page.locator('.real-featured .real-manage').getAttribute('href'),'/events/ci-event-1')
 assert.equal(await page.locator('.real-events').evaluate(el=>el.scrollWidth<=el.clientWidth+1),true)
 assert.equal(await page.getByText(/mode démonstration|scénarios de test|prévisualisation isolée/i).count(),0)
 await page.screenshot({path:path.join(out,width+'-events.png'),fullPage:true})
 await page.getByLabel('Rechercher un événement').fill('Brunch')
 await page.getByRole('button',{name:'Filtrer',exact:true}).click()
 await page.getByRole('heading',{name:'CI Brunch',exact:true}).waitFor()
 assert.equal(await page.locator('.real-event-card').count(),1)
 await page.goto(origin+'/',{waitUntil:'networkidle'})
 assert.equal(new URL(page.url()).pathname,'/')
 await page.getByRole('heading',{name:'Performance financière',exact:true}).waitFor()
 assert.equal(await page.getByRole('heading',{name:'Vue d’ensemble',exact:true}).count(),1)
 assert.equal(await page.getByText(/selon le modèle existant|données à rapprocher avant affichage/i).count(),0)

 assert.equal(await page.locator('.dash-fintech-header').count(),1)
 const refresh=page.getByRole('button',{name:'Actualiser',exact:true})
 await refresh.waitFor({state:'visible'})
 const stamp=page.locator('.dash-refresh-bar time')
 await stamp.waitFor({state:'visible'})
 const oldStamp=await stamp.getAttribute('datetime')
 await refresh.click()
 await page.waitForFunction(old=>{const stamp=document.querySelector('.dash-refresh-bar time')?.getAttribute('datetime');return !!stamp&&stamp!==old&&Date.parse(stamp)>Date.parse(old)},oldStamp)
 await refresh.waitFor({state:'visible'})
 await page.waitForFunction(()=>document.querySelector('.dash-refresh-button')?.disabled===false)
 assert.equal(await page.locator('.dash-fintech-header').count(),1)
 assert.equal(await page.locator('.dash-adaptive-amount').innerText().then(x=>x.replace(/\s/g,'')),'1400')

 const actions=page.locator('.dash-slot-actions'),upcoming=page.locator('.dash-slot-events')
 const actionLinks=actions.locator('.dash-context-row')
 assert.equal(await actionLinks.count(),4)
 for(const href of ['/events/new','/events','/team','/payouts'])assert.equal(await actions.locator('a[href="'+href+'"]').count(),1)
 if(width<768){
  const boxes=await Promise.all(['period','finance','balance','events','alerts','actions','chart','activity'].map(s=>page.locator('.dash-slot-'+s).boundingBox()))
  for(let i=1;i<boxes.length;i++)assert.ok(boxes[i].y>=boxes[i-1].y+boxes[i-1].height-1,'Mobile section order: '+i)
  assert.equal(await upcoming.locator('.dash-upcoming-row:visible').count(),0)
  const allUpcoming=upcoming.locator('.dash-upcoming-mobile-link')
  assert.equal(await allUpcoming.isVisible(),true)
  assert.equal(await allUpcoming.getAttribute('href'),'/events?status=upcoming')
  const rects=await Promise.all([0,1,2,3].map(i=>actionLinks.nth(i).boundingBox()))
  assert.ok(Math.abs(rects[0].y-rects[1].y)<1&&Math.abs(rects[2].y-rects[3].y)<1&&rects[2].y>rects[0].y)
  assert.ok(rects.every(r=>r.height>=44))
  assert.equal(await actionLinks.first().evaluate(el=>getComputedStyle(el).backgroundColor),'rgb(255, 92, 26)')
  assert.equal(await page.locator('.pro-dashboard').evaluate(el=>getComputedStyle(el).getPropertyValue('--dash-card-pad').trim()),'14px')
 }else{
  assert.equal(await upcoming.locator('.dash-upcoming-mobile-link').isVisible(),false)
  assert.equal(await upcoming.locator('.dash-upcoming-desktop-link').isVisible(),true)
  assert.equal(await actionLinks.first().evaluate(el=>getComputedStyle(el).flexDirection),'row')
 }

 const alertPanel=page.getByRole('region',{name:'Alertes contextuelles'})
 await alertPanel.getByText('Stock de billets bientôt épuisé',{exact:true}).waitFor()
 const activity=page.getByRole('group',{name:'Catégorie d’activité'})
 await activity.getByRole('button',{name:'Événements',exact:true}).click()
 assert.equal(await activity.getByRole('button',{name:'Événements',exact:true}).getAttribute('aria-pressed'),'true')
 for(const label of ['Ventes','Finances','Équipe'])assert.equal(await activity.getByRole('button',{name:label,exact:true}).isDisabled(),true)
 const journal=page.locator('.dash-slot-activity')
 assert.equal(await journal.locator('.dash-activity-row').count(),5)
 assert.equal(await journal.getByRole('heading',{name:'Aujourd’hui',exact:true}).count(),1)
 assert.equal(await journal.getByRole('heading',{name:'Hier',exact:true}).count(),1)
 assert.equal(await journal.locator('time').first().innerText(),'18:15')
 await journal.getByRole('button',{name:'Voir tout',exact:true}).click()
 assert.equal(await journal.locator('.dash-activity-row').count(),8)
 await journal.getByRole('button',{name:'Voir moins',exact:true}).click()
 assert.equal(await journal.locator('.dash-activity-row').count(),5)
 if(width<768){
  assert.equal(await activity.evaluate(el=>getComputedStyle(el).flexWrap),'nowrap')
  assert.equal(await activity.evaluate(el=>getComputedStyle(el).overflowX),'auto')
  const showAlerts=alertPanel.getByRole('button',{name:/Voir toutes les alertes/})
  await showAlerts.click()
  const modal=page.getByRole('dialog',{name:'Notifications',exact:true})
  await modal.waitFor({state:'visible'})
  await page.keyboard.press('Escape');await modal.waitFor({state:'hidden'})
 }else assert.equal(await alertPanel.locator('.dash-alert-see-all').isVisible(),false)

 const presentation=page.getByRole('group',{name:'Présentation du graphique'})
 await presentation.getByRole('button',{name:'Dans le temps',exact:true}).click()
 await page.getByText('Historique temporel indisponible.',{exact:true}).waitFor()
 await page.getByText('Voir les valeurs détaillées',{exact:true}).click()
 await page.getByText('Les données par date ne sont pas encore disponibles.',{exact:true}).waitFor()
 await presentation.getByRole('button',{name:'Par événement',exact:true}).click()
 const detail=page.locator('.dash-chart-details')
 // React may preserve the native details open state across the two chart views.
 // Ensure the detailed values are open, rather than blindly toggling them.
 await detail.locator('.dash-chart-table').waitFor({state:'attached'})
 if(!await detail.evaluate(el=>el.open))await detail.locator('summary').click()
 await page.waitForFunction(()=>document.querySelector('.dash-chart-details')?.open===true)
 await detail.locator(width<768?'.dash-chart-mobile-list':'table').waitFor({state:'visible'})
 assert.equal(await detail.locator('table').isVisible(),width>=768)
 assert.equal(await detail.locator('.dash-chart-mobile-list').isVisible(),width<768)
 assert.equal(await detail.locator(width<768?'.dash-chart-mobile-list li':'tbody tr').count(),2)
 assert.ok((await detail.innerText()).includes('2099'))
 assert.equal(await page.locator('.dash-situation-action svg').count(),1)
 assert.equal(await page.locator('.dash-situation-action').innerText(),'')
 assert.ok((await page.locator('.dash-adaptive-amount').innerText()).replace(/\s/g,'')==='1400')
 // Wait for the actual SVG labels after ResponsiveContainer mounts.
 const ticks=page.locator('.dash-slot-chart svg text[data-revenue-axis-tick]')
 await ticks.first().waitFor({state:'visible'})
 const chartTicks=await ticks.evaluateAll(els=>els.map(el=>({value:Number(el.getAttribute('data-revenue-axis-tick')),label:el.textContent})))
 assert.ok(chartTicks.length>=2,'Expected multiple rendered axis ticks: '+JSON.stringify(chartTicks))
 const tickFormat=new Intl.NumberFormat('fr-FR',{maximumFractionDigits:20})
 for(const tick of chartTicks){
  assert.ok(Number.isFinite(tick.value),'Invalid axis value: '+JSON.stringify(tick))
  assert.equal(tick.label,tickFormat.format(tick.value),'Incorrect displayed axis value')
  assert.ok(!/[KM]/.test(tick.label),'Unexpected abbreviated axis label')
 }
 assert.ok(chartTicks.some(t=>t.value>=1000),'Expected a thousands-scale axis tick')



 const periods=page.getByRole('group',{name:'Choisir la période'})
 assert.equal(await periods.getByRole('button',{name:'Tout',exact:true}).getAttribute('aria-pressed'),'true')
 for(const label of ['7J','30J','90J','Année'])assert.equal(await periods.getByRole('button',{name:label,exact:true}).isDisabled(),true)
 const metrics=page.getByRole('group',{name:'Indicateur financier'})
 await metrics.getByRole('button',{name:'Revenus nets',exact:true}).click()
 await page.getByText('Revenus nets indisponibles',{exact:true}).waitFor()
 await metrics.getByRole('button',{name:'Chiffre d’affaires',exact:true}).click()

 const bell=page.getByRole('button',{name:'Ouvrir les notifications',exact:true})
 await bell.click()
 const notices=page.getByRole('dialog',{name:'Notifications',exact:true})
 await notices.waitFor({state:'visible'})
 await notices.getByText('Stock de billets bientôt épuisé',{exact:true}).waitFor()
 assert.equal(await notices.getByRole('link',{name:'Gérer l’événement',exact:true}).getAttribute('href'),'/events/ci-event-2')
 await page.keyboard.press('Escape')
 await notices.waitFor({state:'hidden'})
 assert.equal(await bell.evaluate(el=>document.activeElement===el),true)

 assert.equal(await page.locator('.pro-dashboard').evaluate(el=>el.scrollWidth<=el.clientWidth+1),true)
 await page.screenshot({path:path.join(out,width+'-dashboard.png'),fullPage:true})
 assert.equal(await page.getByText(/scénarios de test|données fictives|prévisualisation isolée/i).count(),0)
 await page.goto(origin+'/account',{waitUntil:'networkidle'})
 await page.getByRole('heading',{name:'Mon compte',exact:true}).waitFor()
 await page.getByRole('heading',{name:'CI Personnel',exact:true}).waitFor()
 assert.equal(await page.locator('.account-avatar').innerText(),'CP')
 assert.equal(await page.getByText('ci@example.invalid',{exact:true}).count(),1)
 assert.equal(await page.getByText('Vérifié',{exact:true}).count(),1)
 assert.equal(await page.getByText('Non renseigné',{exact:true}).count(),1)
 assert.equal(await page.locator('.pro-account input,.pro-account form').count(),0)
 assert.equal(await page.locator('.pro-account').getByRole('button',{name:'Se déconnecter',exact:true}).isVisible(),true)
 assert.equal(await page.locator('.pro-account').evaluate(el=>el.scrollWidth<=el.clientWidth+1),true)
 await page.screenshot({path:path.join(out,width+'-account.png'),fullPage:true})
 for(const route of ['/events-preview','/dashboard-preview']){
 const response=await page.goto(origin+route,{waitUntil:'domcontentloaded'})
 assert.equal(response.status(),404,route+' must be retired')
 }
 assert.deepEqual(errors,[])
 report.push({width,status:'passed'})
 }catch(e){report.push({width,status:'failed',error:String(e),stack:e instanceof Error?e.stack:undefined});await page.screenshot({path:path.join(out,width+'-failure.png'),fullPage:true}).catch(()=>{})}
 finally{await page.close()}
 }
 }finally{await browser.close();fs.writeFileSync(path.join(out,'report.json'),JSON.stringify(report,null,2))}
 assert.ok(report.every(r=>r.status==='passed'),JSON.stringify(report))
}
main().catch(e=>{console.error(e);process.exitCode=1})
