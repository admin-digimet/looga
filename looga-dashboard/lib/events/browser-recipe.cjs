// Browser smoke tests of live route code using isolated test adapter in CI.
const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path')
const out=process.env.RECIPE_OUTPUT||'recipe-output',origin=process.env.RECIPE_ORIGIN||'http://127.0.0.1:3100'
async function main(){
 fs.mkdirSync(out,{recursive:true});const browser=await chromium.launch({headless:true}),report=[]
 try{
 for(const width of [320,360,390,430,768,1024,1280,1440,1920]){
 const navigationOnly=[320,430,1280,1920].includes(width)
 const page=await browser.newPage({viewport:{width,height:width===320?640:900},deviceScaleFactor:1}),errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 try{
 await page.goto(origin+'/events',{waitUntil:'networkidle'})
 await page.getByRole('heading',{name:'Mes événements',exact:true}).waitFor()
 const rail=page.locator('.looga-pro-sidebar'),nav=rail.getByRole('navigation',{name:'Rubriques principales',includeHidden:true})
 const mobile=rail.locator('.lp-mobile-toggle'),toggle=rail.locator('.lp-rail-toggle')
 const railWidth=async()=>Math.round((await rail.boundingBox()).width)
 const verify=async()=>{
  assert.equal(await rail.locator('a[aria-current="page"]').count(),1)
  assert.equal(await rail.getByRole('link',{name:'Looga Pro — Accueil',exact:true}).getAttribute('href'),'/')
  const eventLink=nav.getByRole('link',{name:'Événements',exact:true})
  assert.equal(await eventLink.evaluate(el=>getComputedStyle(el).backgroundColor),'rgb(255, 92, 26)')
  await eventLink.hover()
  assert.equal(await eventLink.evaluate(el=>getComputedStyle(el).backgroundColor),'rgb(255, 92, 26)')
  assert.ok(await eventLink.evaluate(el=>el.getBoundingClientRect().height>=44))
  for(const [label,href] of [['Vue d’ensemble','/'],['Événements','/events'],['Mon équipe','/team'],['Mon portefeuille','/payouts'],['Paramètres','/settings']]){
   const link=nav.getByRole('link',{name:label,exact:true})
   assert.equal(await link.getAttribute('href'),href)
   assert.equal(await link.getAttribute('aria-current'),href==='/events'?'page':null)
  }
  assert.equal(await rail.getByRole('link',{name:'Mon compte',exact:true}).getAttribute('href'),'/account')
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
  await page.waitForFunction(()=>document.querySelector('.looga-pro-content')?.inert===true)
  assert.equal(await main.evaluate(el=>el.inert),true)
  assert.equal(await main.evaluate(el=>getComputedStyle(el).overflowY),'hidden')
  // Visibility alone does not guarantee the CSS entrance animation has finished.
  await drawer.evaluate(async el=>{await Promise.all(el.getAnimations().map(a=>a.finished.catch(()=>{})))})
  const drawerBox=await drawer.boundingBox()
  assert.ok(drawerBox&&drawerBox.width<width&&Math.abs(drawerBox.x)<0.5, 'Drawer geometry after animation: '+JSON.stringify(drawerBox))

  assert.equal((await rail.boundingBox()).height,topBefore.height)
  const first=drawer.getByRole('button',{name:'Fermer le menu latéral'}),last=drawer.getByRole('button',{name:'Déconnexion',exact:true})
  await first.focus();await page.keyboard.press('Shift+Tab')
  assert.equal(await last.evaluate(el=>document.activeElement===el),true)
  await page.keyboard.press('Tab')
  assert.equal(await first.evaluate(el=>document.activeElement===el),true)
  // A vertical gesture must not accidentally dismiss the menu.
  await drawer.evaluate(el=>{const start=new Touch({identifier:2,target:el,clientX:150,clientY:200}),end=new Touch({identifier:2,target:el,clientX:60,clientY:340});el.dispatchEvent(new TouchEvent('touchstart',{bubbles:true,touches:[start]}));el.dispatchEvent(new TouchEvent('touchend',{bubbles:true,changedTouches:[end]}))})
  assert.equal(await drawer.isVisible(),true)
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

 // Real navigation and browser history, including an open drawer during Back.
 if(width<768){await mobile.click();await nav.waitFor({state:'visible'})}
 await rail.getByRole('link',{name:'Mon compte',exact:true}).click()
 await page.waitForURL('**/account')
 const chooseSection=async(scope,label)=>{const select=scope.locator('.preferences-mobile select');if(await select.isVisible())await select.selectOption({label});else await scope.locator('.preferences-desktop').getByRole('button',{name:label,exact:true}).click()}
 await page.getByRole('heading',{name:'Mon compte',exact:true}).waitFor()
 if(width<768){await nav.waitFor({state:'hidden'});await mobile.click();await nav.waitFor({state:'visible'})}
 assert.equal(await rail.locator('a[aria-current="page"]').count(),1)
 assert.equal(await rail.getByRole('link',{name:'Mon compte',exact:true}).getAttribute('aria-current'),'page')
 await page.goBack();await page.waitForURL('**/events')
 await page.getByRole('heading',{name:'Mes événements',exact:true}).waitFor()
 if(width<768){await nav.waitFor({state:'hidden'});await page.waitForFunction(()=>document.querySelector('.looga-pro-content')?.inert===false);await mobile.click();await nav.waitFor({state:'visible'})}
 await verify()
 if(width<768){await page.keyboard.press('Escape');await nav.waitFor({state:'hidden'});await page.waitForFunction(()=>document.querySelector('.looga-pro-content')?.inert===false)}
 assert.equal(await page.locator('.looga-pro-shell').evaluate(el=>el.scrollWidth<=el.clientWidth+1),true)
 if(navigationOnly){assert.deepEqual(errors,[]);await page.screenshot({path:path.join(out,width+'-navigation.png'),fullPage:true});report.push({width,scope:'navigation',status:'passed'});continue}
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
 const identity=page.locator('.dash-fintech-identity')
 assert.equal(await identity.getByRole('heading',{name:'CI Personnel',exact:true}).count(),1)
 assert.equal(await identity.getByRole('link',{name:'CP — Mon compte',exact:true}).getAttribute('href'),'/account')
 assert.equal(await identity.getByRole('link',{name:'Organisation CI — Paramètres de l’organisation',exact:true}).getAttribute('href'),'/settings')
 assert.equal(await identity.getByRole('link',{name:'CP — Mon compte',exact:true}).innerText(),'CP')
 assert.ok((await identity.getByRole('link',{name:'Organisation CI — Paramètres de l’organisation',exact:true}).innerText()).includes('Organisation CI'))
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
 await page.locator('.dash-deferred-chart').scrollIntoViewIfNeeded()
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

 const bell=page.getByRole('button',{name:/^\d+ alerte(?:s)? détectée(?:s)? — Ouvrir les notifications$/})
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
 await page.locator('.dash-fintech-identity').getByRole('link',{name:'CP — Mon compte',exact:true}).click()
 await page.waitForURL('**/account')
 await page.getByRole('heading',{name:'Mon compte',exact:true}).waitFor()
 await page.getByRole('heading',{name:'CI Personnel',exact:true}).waitFor()
 assert.equal(await page.locator('.account-avatar').innerText(),'CP')
 await chooseSection(page.locator('.pro-account'),'Coordonnées')
 assert.equal(await page.getByText('ci@example.invalid',{exact:true}).count(),1)
 assert.equal(await page.getByText('Vérifié',{exact:true}).count(),1)
 assert.equal(await page.getByText('Non renseigné',{exact:true}).count(),1)
 assert.equal(await page.locator('.pro-account input,.pro-account form').count(),0)
 await chooseSection(page.locator('.pro-account'),'Gestion du compte')
 assert.equal(await page.locator('.pro-account').getByRole('button',{name:'Se déconnecter',exact:true}).isVisible(),true)
 assert.equal(await page.locator('.pro-account').evaluate(el=>el.scrollWidth<=el.clientWidth+1),true)
 await page.screenshot({path:path.join(out,width+'-account.png'),fullPage:true})
 if(width<768)await mobile.click()
 const personal=rail.getByRole('group',{name:'Compte personnel'})
 const accountLink=personal.getByRole('link',{name:'Mon compte',exact:true})
 const settingsLink=nav.getByRole('link',{name:'Paramètres',exact:true})
 assert.equal(await accountLink.getAttribute('aria-current'),'page')
 assert.equal(await settingsLink.getAttribute('aria-current'),null)
 // Check real hover and pointer exit, not just aria-current.
 const orange='rgb(255, 92, 26)',dark='rgb(25, 25, 25)',hoverGray='rgb(48, 48, 48)'
 const assertNavColor=async(link,background,foreground)=>{
  const actual=await link.evaluate(el=>({background:getComputedStyle(el).backgroundColor,color:getComputedStyle(el).color}))
  assert.equal(actual.background,background)
  if(foreground)assert.equal(actual.color,foreground)
 }
 const assertActive=async(activeLink,inactiveLink)=>{
  assert.equal(await rail.locator('a[aria-current="page"]').count(),1)
  assert.equal(await activeLink.getAttribute('aria-current'),'page')
  assert.equal(await inactiveLink.getAttribute('aria-current'),null)
  await page.mouse.move(width-1,200)
  await assertNavColor(activeLink,orange,dark)
  await activeLink.hover()
  assert.equal(await activeLink.evaluate(el=>el.matches(':hover')),true)
  await assertNavColor(activeLink,orange,dark)
  await inactiveLink.hover()
  assert.equal(await inactiveLink.evaluate(el=>el.matches(':hover')),true)
  await assertNavColor(inactiveLink,hoverGray)
  await assertNavColor(activeLink,orange,dark)
 }
 await assertActive(accountLink,settingsLink)
 await settingsLink.click()
 await page.waitForURL('**/settings')
 if(width<768){await nav.waitFor({state:'hidden'});await mobile.click()}
 assert.equal(await accountLink.getAttribute('aria-current'),null)
 assert.equal(await settingsLink.getAttribute('aria-current'),'page')
 await assertActive(settingsLink,accountLink)
 assert.equal(await personal.getByRole('button',{name:'Déconnexion',exact:true}).evaluate(el=>getComputedStyle(el).color),'rgb(248, 113, 113)')
 if(width<768){await page.keyboard.press('Escape');await nav.waitFor({state:'hidden'})}

 const settings=page.locator('.pro-settings')
 await settings.getByRole('heading',{name:'Organisation CI',exact:true}).waitFor()
 assert.equal(await settings.locator('form').count(),0)
 assert.equal(await settings.getByText('CI Personnel',{exact:true}).count(),0)
 await settings.getByRole('button',{name:'Modifier',exact:true}).click()
 const nameField=settings.getByLabel('Nom de l’organisation',{exact:true})
 await nameField.fill('Nom non enregistré')
 await settings.getByRole('button',{name:'Annuler',exact:true}).click()
 assert.equal(await settings.locator('form').count(),0)
 await settings.getByRole('button',{name:'Modifier',exact:true}).click()
 assert.equal(await nameField.inputValue(),'Organisation CI')
 await settings.getByRole('button',{name:'Annuler',exact:true}).click()
 await chooseSection(settings,'Personnalisation')
 await settings.getByRole('button',{name:'Modifier',exact:true}).click()
 const logoField=settings.getByLabel('Modifier le logo',{exact:true})
 await logoField.setInputFiles({name:'logo.png',mimeType:'image/png',buffer:Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aP9sAAAAASUVORK5CYII=','base64')})
 await settings.getByAltText('Aperçu du logo').waitFor()
 await logoField.setInputFiles({name:'bad.svg',mimeType:'image/svg+xml',buffer:Buffer.from('<svg/>')})
 await settings.getByRole('alert').waitFor()
 await settings.getByAltText('Aperçu du logo').waitFor({state:'detached'})
 await settings.getByRole('button',{name:'Annuler',exact:true}).click()
 await chooseSection(settings,'Organisation')
 await settings.getByRole('button',{name:'Modifier',exact:true}).click()
 let patchCount=0
 await page.route('**/api/organizer',async route=>{
  patchCount++
  assert.deepEqual(route.request().postDataJSON(),{name:'Organisation modifiée'})
  await route.fulfill({status:patchCount===1?500:200,contentType:'application/json',body:patchCount===1?'{"error":"Enregistrement impossible."}':'{"ok":true}'})
 })
 await nameField.fill('X'.repeat(120))
 assert.equal(await settings.evaluate(el=>el.scrollWidth<=el.clientWidth+1),true)
 await nameField.fill('Organisation modifiée')
 await settings.getByRole('button',{name:'Enregistrer',exact:true}).click()
 await settings.getByText('Enregistrement impossible.',{exact:true}).waitFor()
 assert.equal(await nameField.inputValue(),'Organisation modifiée')
 await settings.getByRole('heading',{name:'Organisation CI',exact:true}).waitFor()
 await settings.getByRole('button',{name:'Enregistrer',exact:true}).click()
 await settings.getByRole('status').waitFor()
 assert.equal(patchCount,2)
 await settings.getByRole('heading',{name:'Organisation modifiée',exact:true}).waitFor()
 assert.equal(await settings.locator('form').count(),0)
 assert.equal(await settings.evaluate(el=>el.scrollWidth<=el.clientWidth+1),true)
 await page.screenshot({path:path.join(out,width+'-settings.png'),fullPage:true})
 for(const route of ['/events-preview','/dashboard-preview']){
 const response=await page.goto(origin+route,{waitUntil:'domcontentloaded'})
 assert.equal(response.status(),404,route+' must be retired')
 }
 assert.deepEqual(errors,[])
 report.push({width,status:'passed'})
 }catch(e){report.push({width,status:'failed',error:String(e),stack:e instanceof Error?e.stack:undefined});await page.screenshot({path:path.join(out,width+'-failure.png'),fullPage:true}).catch(()=>{})}
 finally{await page.close()}
 }

 // MOB.07.02 — independent browser contexts, four data scenarios at all nine widths.
 const cases=[
  {id:'empty',gross:'0',paid:'0',sold:'0',future:'0',fill:'—',next:null,actions:3},
  {id:'free',gross:'0',paid:'0',sold:'7',future:'1',fill:'7 %',next:'CI Gratuit',actions:4},
  {id:'paid',gross:'25000',paid:'5',sold:'5',future:'1',fill:'5 %',next:'CI Payant',actions:4},
  {id:'multiple',gross:'25000',paid:'5',sold:'12',future:'2',fill:'6 %',next:'CI Payant',actions:4}
 ]
 for(const width of [320,360,390,430,768,1024,1280,1440,1920])for(const scenario of cases){
  const page=await browser.newPage({viewport:{width,height:width===320?640:900},deviceScaleFactor:1}),errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  try{
   await page.context().addCookies([{name:'ci-dashboard-scenario',value:scenario.id,url:origin}])
   const response=await page.goto(origin+'/',{waitUntil:'networkidle'})
   assert.equal(response.status(),200)
   const dashboard=page.locator('.pro-dashboard'),finance=dashboard.locator('.dash-slot-finance'),events=dashboard.locator('.dash-slot-events'),actions=dashboard.locator('.dash-slot-actions')
   await finance.getByRole('heading',{name:'Performance financière',exact:true}).waitFor()
   const compact=t=>t.replace(/\s/g,'')
   assert.equal(compact(await finance.locator('.dash-adaptive-amount').innerText()),scenario.gross)
   assert.equal(compact(await finance.locator('.dash-cockpit-metrics .dash-kpi-value').first().innerText()),scenario.paid)
   assert.equal(compact(await finance.locator('.dash-cockpit-metrics .dash-kpi-caption').first().innerText()),scenario.sold+'billetsautotal')
   assert.equal(compact(await finance.locator('.dash-cockpit-metrics .dash-kpi-value').last().innerText()),compact(scenario.fill))
   assert.equal(await dashboard.locator('.dash-situation-events .dash-kpi-value').innerText(),scenario.future)
   assert.equal(await dashboard.locator('.dash-onboarding').count(),scenario.id==='empty'?1:0)
   assert.equal(await dashboard.getByText('CI Autre organisation',{exact:true}).count(),0)
   const rows=actions.locator('.dash-context-row')
   assert.equal(await rows.count(),scenario.actions)
   const expected=['/events/new',...(scenario.id==='empty'?[]:['/events']),'/team','/payouts']
   assert.deepEqual(await rows.evaluateAll(els=>els.map(e=>e.getAttribute('href'))),expected)
   assert.ok((await rows.evaluateAll(els=>els.map(e=>e.getBoundingClientRect().height))).every(h=>h>=44))
   assert.equal(await dashboard.locator('.dash-situation-action').getAttribute('href'),'/payouts')
   assert.equal(await dashboard.locator('.dash-situation-events').getAttribute('href'),'/events?status=upcoming')
   if(scenario.next){
    await events.getByRole('heading',{name:scenario.next,exact:true}).waitFor()
    assert.equal(await events.locator('.dash-upcoming-main a').getAttribute('href'),scenario.id==='free'?'/events/ci-event-2':'/events/ci-event-1')
    const upcoming=events.locator(width<768?'.dash-upcoming-mobile-link':'.dash-upcoming-desktop-link')
    assert.equal(await upcoming.isVisible(),true)
    assert.equal(await upcoming.getAttribute('href'),'/events?status=upcoming')
   }else{
    await events.getByText('Aucun événement à venir',{exact:true}).waitFor()
    assert.equal(await events.getByRole('link',{name:'Créer un événement',exact:true}).getAttribute('href'),'/events/new')
    assert.equal(await dashboard.locator('.dash-onboarding a[href="/events/new"]').count(),2)
   }
   if(scenario.gross==='0')await dashboard.locator('.dash-slot-chart').getByText('Aucune vente payante enregistrée.',{exact:true}).first().waitFor()
   if(width<768){
    const slots=['period','finance','balance','events','actions','chart','activity']
    const boxes=await Promise.all(slots.map(slot=>dashboard.locator('.dash-slot-'+slot).boundingBox()))
    for(let i=1;i<boxes.length;i++)assert.ok(boxes[i].y>=boxes[i-1].y+boxes[i-1].height-1,'Mobile section order: '+slots[i])
    assert.equal(await rows.first().evaluate(el=>getComputedStyle(el).backgroundColor),'rgb(255, 92, 26)')
   }else{
    const layout=dashboard.locator('.dash-layout-container')
    if(await layout.evaluate(el=>el.clientWidth>=1000)){
     const primary=await dashboard.locator('.dash-layout-primary').boundingBox(),secondary=await dashboard.locator('.dash-layout-secondary').boundingBox()
     assert.ok(primary&&secondary&&secondary.x>=primary.x+primary.width-1&&primary.width>secondary.width)
    }
   }
   assert.equal(await dashboard.evaluate(el=>el.scrollWidth<=el.clientWidth+1),true)
   assert.equal(await dashboard.getByText(/scénarios de test|données fictives|prévisualisation isolée/i).count(),0)
   assert.deepEqual(errors,[])
   await page.screenshot({path:path.join(out,width+'-dashboard-'+scenario.id+'.png'),fullPage:true})
   report.push({width,scope:'dashboard',scenario:scenario.id,status:'passed'})
  }catch(e){report.push({width,scope:'dashboard',scenario:scenario.id,status:'failed',error:String(e),stack:e instanceof Error?e.stack:undefined});await page.screenshot({path:path.join(out,width+'-dashboard-'+scenario.id+'-failure.png'),fullPage:true}).catch(()=>{})}
  finally{await page.close()}
 }

 // MOB.07.03 — exact chart data and geometry at all nine widths.
 for(const width of [320,360,390,430,768,1024,1280,1440,1920])for(const scenario of ['empty','paid','chart-six','chart-unavailable']){
  const page=await browser.newPage({viewport:{width,height:width===320?640:900},deviceScaleFactor:1}),errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  try{
   await page.context().addCookies([{name:'ci-dashboard-scenario',value:scenario,url:origin}])
   const response=await page.goto(origin+'/',{waitUntil:'networkidle'})
   assert.equal(response.status(),200)
   const dashboard=page.locator('.pro-dashboard'),chart=dashboard.locator('.dash-slot-chart'),amount=dashboard.locator('.dash-adaptive-amount')
   await chart.getByRole('heading',{name:'Performance des ventes',exact:true}).waitFor()
   const fmt=n=>new Intl.NumberFormat('fr-FR',{maximumFractionDigits:20}).format(n)
   const clean=t=>t.replace(/\s/g,'')
   const rows=scenario==='chart-six'?Array.from({length:6},(_,i)=>({title:'Festival international de musique et des arts contemporains — édition spéciale '+(i+1),date:'2099-12-'+(19+i),revenue:(6-i)*1000000000,sold:10+i})):scenario==='paid'?[{title:'CI Payant',date:'2099-12-19',revenue:25000,sold:5}]:[]
   assert.equal(clean(await amount.innerText()),scenario==='chart-unavailable'?'—':String(rows.reduce((sum,r)=>sum+r.revenue,0)))
   await page.evaluate(()=>document.fonts.ready)
   assert.ok(await amount.evaluate(el=>el.scrollWidth<=el.clientWidth+1),'Primary amount clipped')
   if(!rows.length){
    await chart.getByText(scenario==='chart-unavailable'?'Données de ventes indisponibles.':'Aucune vente payante enregistrée.',{exact:true}).first().waitFor()
    assert.equal(await chart.locator('.recharts-bar-rectangle').count(),0)
   }else{
    const deferred=chart.locator('.dash-deferred-chart')
    await deferred.waitFor()
    const before=await deferred.evaluate(el=>({state:el.getAttribute('data-chart-state'),height:el.getBoundingClientRect().height,top:el.getBoundingClientRect().top,viewport:innerHeight}))
    if(before.top>before.viewport+160)assert.equal(before.state,'deferred')
    assert.ok(before.height>=220)
    await deferred.scrollIntoViewIfNeeded()
    await page.waitForFunction(()=>document.querySelector('.dash-deferred-chart')?.getAttribute('data-chart-state')==='ready')
    console.log('CHART_DEFERRED '+JSON.stringify({width,scenario,before,after:'ready'}))
    const bars=chart.locator('.recharts-bar-rectangle path')
    await bars.first().waitFor({state:'visible'})
    assert.equal(await bars.count(),rows.length)
    const ticks=chart.locator('[data-revenue-axis-tick]')
    await ticks.first().waitFor({state:'visible'})
    for(const tick of await ticks.evaluateAll(els=>els.map(el=>({value:Number(el.getAttribute('data-revenue-axis-tick')),text:el.textContent})))){
     assert.ok(Number.isFinite(tick.value))
     assert.equal(tick.text,fmt(tick.value))
    }
    const categories=chart.locator('[data-revenue-category]')
    assert.equal(await categories.count(),rows.length)
    const geometry=await categories.evaluateAll(els=>els.map(el=>({id:el.getAttribute('data-revenue-category'),left:el.getBoundingClientRect().left,right:el.getBoundingClientRect().right})))
    assert.equal(new Set(geometry.map(g=>g.id)).size,rows.length,'Duplicate categories')
    for(let i=1;i<geometry.length;i++)assert.ok(geometry[i].left>=geometry[i-1].right-1,'Overlapping category labels: '+JSON.stringify(geometry))
    // Hover each real bar, scrolling only its own chart container if required.
    await page.waitForFunction(()=>Array.from(document.querySelectorAll('.dash-slot-chart .recharts-bar-rectangle path')).every(el=>el.getBoundingClientRect().height>0))
    for(let i=0;i<rows.length;i++){
     const row=rows[i]
     const bar=bars.nth(i)
     await bar.scrollIntoViewIfNeeded()
     const box=await bar.boundingBox()
     assert.ok(box&&box.width>0&&box.height>0,'Invalid bar geometry')
     await bar.hover()
     const tooltip=chart.locator('.recharts-tooltip-wrapper')
     try{
      await tooltip.getByText(row.title+' · '+new Intl.DateTimeFormat('fr-FR',{day:'numeric',month:'short',year:'numeric',timeZone:'Africa/Abidjan'}).format(new Date(row.date+'T00:00:00Z')),{exact:true}).waitFor({timeout:8000})
      await tooltip.getByText(fmt(row.revenue)+' FCFA',{exact:true}).waitFor({timeout:8000})
     }catch(e){throw Error('Tooltip index '+i+' expected '+row.title+' / '+fmt(row.revenue)+'; actual '+JSON.stringify(await tooltip.allTextContents())+'; bar '+JSON.stringify(box)+'; '+String(e))}

    }
   }
   const details=chart.locator('.dash-chart-details')
   if(!await details.evaluate(el=>el.open))await details.locator('summary').click()
   const list=details.locator(width<768?'.dash-chart-mobile-list li':'tbody tr')
   assert.equal(await list.count(),rows.length)
   for(let i=0;i<rows.length;i++){
    const row=rows[i],item=list.nth(i)
    await item.getByText(row.title,{exact:true}).waitFor()
    assert.ok(clean(await item.innerText()).includes(clean(fmt(row.revenue)+' FCFA')))
    assert.ok((await item.innerText()).includes(new Intl.DateTimeFormat('fr-FR',{day:'numeric',month:'short',year:'numeric',timeZone:'Africa/Abidjan'}).format(new Date(row.date+'T00:00:00Z'))))
    assert.ok((await item.innerText()).includes(String(row.sold)))
   }
   assert.equal(await dashboard.evaluate(el=>el.scrollWidth<=el.clientWidth+1),true)
   assert.deepEqual(errors,[])
   await page.screenshot({path:path.join(out,width+'-chart-'+scenario+'.png'),fullPage:true})
   report.push({width,scope:'chart',scenario,status:'passed'})
  }catch(e){report.push({width,scope:'chart',scenario,status:'failed',error:String(e),stack:e instanceof Error?e.stack:undefined});await page.screenshot({path:path.join(out,width+'-chart-'+scenario+'-failure.png'),fullPage:true}).catch(()=>{})}
  finally{await page.close()}
 }

 // MOB.07.04 — alert counts and chronological scan activity.
 for(const width of [320,360,390,430,768,1024,1280,1440,1920])for(const scenario of [{id:'alerts-zero',alerts:0,scans:0},{id:'alerts-one',alerts:1,scans:1},{id:'alerts-two',alerts:2,scans:5},{id:'alerts-many',alerts:4,scans:8}]){
  const page=await browser.newPage({viewport:{width,height:width===320?640:900},deviceScaleFactor:1,timezoneId:'America/New_York'}),errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  try{
   await page.context().addCookies([{name:'ci-dashboard-scenario',value:scenario.id,url:origin}])
   const response=await page.goto(origin+'/',{waitUntil:'networkidle'})
   assert.equal(response.status(),200)
   const dashboard=page.locator('.pro-dashboard'),panel=dashboard.locator('.dash-slot-alerts'),bell=dashboard.getByRole('button',{name:/^\d+ alerte(?:s)? détectée(?:s)? — Ouvrir les notifications$/}),activity=dashboard.locator('.dash-slot-activity')
   await activity.getByRole('heading',{name:'Activité récente',exact:true}).waitFor()
   assert.equal(await bell.locator('.dash-bell-count').count(),scenario.alerts?1:0)
   if(scenario.alerts)assert.equal(await bell.locator('.dash-bell-count').innerText(),String(scenario.alerts))
   assert.equal(await panel.count(),scenario.alerts?1:0)
   if(scenario.alerts){
    const cards=panel.locator('.dash-alert-item')
    assert.equal(await cards.count(),scenario.alerts)
    assert.equal(await panel.locator('.dash-alert-item:visible').count(),width<768?Math.min(2,scenario.alerts):scenario.alerts)
    assert.deepEqual(await cards.evaluateAll(els=>els.map(e=>e.getAttribute('data-priority'))),Array(scenario.alerts).fill('warning'))
    assert.deepEqual(await cards.locator('a').evaluateAll(els=>els.map(e=>e.getAttribute('href'))),Array.from({length:scenario.alerts},(_,i)=>'/events/alert-'+i))
   }
   await bell.click()
   const dialog=dashboard.getByRole('dialog',{name:'Notifications',exact:true})
   await dialog.waitFor({state:'visible'})
   assert.equal(await dialog.locator('.dash-alert-item').count(),scenario.alerts)
   if(!scenario.alerts)await dialog.getByText('Aucune alerte détectée.',{exact:true}).waitFor()
   else assert.deepEqual(await dialog.locator('.dash-alert-item a').evaluateAll(els=>els.map(e=>e.getAttribute('href'))),Array.from({length:scenario.alerts},(_,i)=>'/events/alert-'+i))
   await dialog.getByRole('button',{name:'Fermer',exact:true}).click()
   await dialog.waitFor({state:'hidden'})
   await page.waitForFunction(()=>document.activeElement?.id==='dash-notifications-trigger')
   if(width<768&&scenario.alerts){
    await panel.getByRole('button',{name:'Voir toutes les alertes ('+scenario.alerts+')',exact:true}).click()
    await dialog.waitFor({state:'visible'})
    assert.equal(await dialog.locator('.dash-alert-item').count(),scenario.alerts)
    await page.keyboard.press('Escape');await dialog.waitFor({state:'hidden'})
   }
   const rows=activity.locator('.dash-activity-row'),filters=activity.getByRole('group',{name:'Catégorie d’activité'})
   assert.equal(await rows.count(),Math.min(5,scenario.scans))
   if(!scenario.scans)await activity.getByText('Aucun scan enregistré.',{exact:true}).waitFor()
   const more=activity.getByRole('button',{name:'Voir tout',exact:true})
   assert.equal(await more.count(),scenario.scans>5?1:0)
   if(scenario.scans>5){await more.click();assert.equal(await rows.count(),8);await activity.getByText('Les 8 derniers contrôles disponibles sont affichés.',{exact:true}).waitFor()}
   const times=await rows.locator('time').evaluateAll(els=>els.map(el=>({date:el.getAttribute('datetime'),text:el.textContent})))
   const asOf=new Date(await dashboard.locator('.dash-fintech-date').getAttribute('datetime'))
   const key=d=>new Intl.DateTimeFormat('en-CA',{timeZone:'Africa/Abidjan',year:'numeric',month:'2-digit',day:'2-digit'}).format(d)
   const groups=[]
   for(let i=0;i<times.length;i++){
    const d=new Date(times[i].date)
    assert.equal(times[i].text,new Intl.DateTimeFormat('fr-FR',{timeZone:'Africa/Abidjan',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).format(d))
    if(i)assert.ok(Date.parse(times[i-1].date)>=d.getTime(),'Scans not ordered')
    const label=key(d)===key(asOf)?'Aujourd’hui':key(d)===key(new Date(asOf.getTime()-86400000))?'Hier':new Intl.DateTimeFormat('fr-FR',{timeZone:'Africa/Abidjan',day:'numeric',month:'long',year:'numeric'}).format(d)
    if(groups[groups.length-1]!==label)groups.push(label)
   }
   assert.deepEqual(await activity.locator('.dash-activity-day-label').allTextContents(),groups)
   assert.deepEqual(await rows.locator('.dash-activity-icon').evaluateAll(els=>els.map(el=>el.getAttribute('data-scan-status'))),Array.from({length:scenario.scans},(_,i)=>['valid','already_used','invalid'][i%3]))
   await filters.getByRole('button',{name:'Événements',exact:true}).click()
   assert.equal(await filters.getByRole('button',{name:'Événements',exact:true}).getAttribute('aria-pressed'),'true')
   for(const label of ['Ventes','Finances','Équipe'])assert.equal(await filters.getByRole('button',{name:label,exact:true}).isDisabled(),true)
   if(scenario.scans>5){await activity.getByRole('button',{name:'Voir moins',exact:true}).click();assert.equal(await rows.count(),5)}
   assert.equal(await dashboard.evaluate(el=>el.scrollWidth<=el.clientWidth+1),true)
   assert.deepEqual(errors,[])
   await page.screenshot({path:path.join(out,width+'-'+scenario.id+'.png'),fullPage:true})
   report.push({width,scope:'alerts-activity',scenario:scenario.id,status:'passed'})
  }catch(e){report.push({width,scope:'alerts-activity',scenario:scenario.id,status:'failed',error:String(e),stack:e instanceof Error?e.stack:undefined});await page.screenshot({path:path.join(out,width+'-'+scenario.id+'-failure.png'),fullPage:true}).catch(()=>{})}
  finally{await page.close()}
 }

 // MOB.07.05 — deterministic server latency and recoverable query failures, disposable CI only.
 for(const width of [320,360,390,430,768,1024,1280,1440,1920])for(const scenario of ['slow','events','tickets','ticket_scans']){
  const page=await browser.newPage({viewport:{width,height:width===320?640:900},deviceScaleFactor:1,reducedMotion:'reduce'}),errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  const cookie=async(name,value)=>page.context().addCookies([{name,value,url:origin}])
  try{
   const dashboard=page.locator('.pro-dashboard'),bar=dashboard.locator('.dash-refresh-bar'),stamp=bar.locator('time'),refresh=bar.locator('button')
   const finance=dashboard.locator('.dash-slot-finance'),activity=dashboard.locator('.dash-slot-activity'),events=dashboard.locator('.dash-slot-events')
   const complete=async()=>{await bar.getByText('Données actualisées',{exact:true}).waitFor();await stamp.waitFor();await page.waitForFunction(()=>document.querySelector('.dash-refresh-button')?.disabled===false)}
   const amount=()=>finance.locator('.dash-adaptive-amount').innerText().then(s=>s.replace(/\s/g,''))
   if(scenario==='slow'){
    // Observe a genuine route loading boundary during client-side navigation.
    await page.goto(origin+'/account',{waitUntil:'networkidle'})
    await cookie('ci-dashboard-slow','1')
    const rail=page.locator('.looga-pro-sidebar')
    if(width<768){await rail.locator('.lp-mobile-toggle').click()}
    await rail.getByRole('link',{name:'Vue d’ensemble',exact:true}).click()
    const skeleton=page.locator('.pro-dashboard[aria-busy=true]')
    await skeleton.waitFor({state:'visible'})
    assert.equal(await skeleton.locator('.dash-skeleton-panel').count(),9)
    assert.equal(await skeleton.locator('.dash-skeleton-line').first().evaluate(el=>getComputedStyle(el).animationName),'none')
    assert.equal(await skeleton.getByRole('status').textContent(),'Chargement de la vue d’ensemble')
    await page.screenshot({path:path.join(out,width+'-loading-skeleton.png'),fullPage:true})
    await skeleton.waitFor({state:'hidden'})
    await complete()
    assert.equal(await amount(),'1400')
    const old=await stamp.getAttribute('datetime')
    let requests=0
    const track=req=>{if(req.headers()['rsc']==='1'&&new URL(req.url()).pathname==='/')requests++}
    page.on('request',track)
    await refresh.click()
    await bar.getByText('Actualisation en cours…',{exact:true}).waitFor()
    assert.equal(await refresh.isDisabled(),true)
    assert.equal(await amount(),'1400')
    assert.equal(await stamp.getAttribute('datetime'),old)
    assert.equal(await dashboard.locator('.dash-fintech-header').count(),1)
    // Native user clicks on the disabled button must not trigger another refresh.
    const rect=await refresh.boundingBox()
    assert.ok(rect)
    await page.mouse.click(rect.x+rect.width/2,rect.y+rect.height/2,{clickCount:3})
    await page.waitForFunction(previous=>{const t=document.querySelector('.dash-refresh-bar time')?.getAttribute('datetime');return !!t&&Date.parse(t)>Date.parse(previous)&&document.querySelector('.dash-refresh-button')?.disabled===false},old)
    await complete()
    assert.equal(requests,1,'Duplicate refresh requests')
    page.off('request',track)
    await cookie('ci-dashboard-slow','0')
   }else{
    await page.goto(origin+'/',{waitUntil:'networkidle'})
    await complete()
    assert.equal(await amount(),'1400')
    const old=await stamp.getAttribute('datetime')
    await cookie('ci-dashboard-fault',scenario)
    await refresh.click()
    await bar.getByText('Actualisation partielle',{exact:true}).waitFor()
    assert.equal(await stamp.getAttribute('datetime'),old,'Last complete refresh changed after failure')
    assert.equal(await refresh.isDisabled(),false)
    let retry
    if(scenario==='events'){
     await finance.getByText('Données financières indisponibles : les événements n’ont pas pu être chargés.',{exact:true}).waitFor()
     assert.equal(await finance.locator('.dash-kpi-value').innerText(),'—')
     await events.getByText('Impossible de charger tous tes événements.',{exact:true}).waitFor()
     assert.equal(await dashboard.locator('.dash-onboarding').count(),0)
     retry=events.getByRole('button',{name:'Réessayer',exact:true})
    }else if(scenario==='tickets'){
     await finance.getByText('Les données de billetterie sont indisponibles.',{exact:true}).waitFor()
     assert.equal(await amount(),'—')
     await events.getByRole('heading',{name:'CI Festival',exact:true}).waitFor()
     await dashboard.locator('.dash-slot-chart').getByText('Données de ventes indisponibles.',{exact:true}).first().waitFor()
     retry=finance.getByRole('button',{name:'Réessayer',exact:true})
    }else{
     await activity.getByText('Activité indisponible.',{exact:true}).waitFor()
     assert.equal(await amount(),'1400')
     assert.equal(await activity.getByText('Aucun scan enregistré.',{exact:true}).count(),0)
     retry=activity.getByRole('button',{name:'Réessayer',exact:true})
    }
    await page.screenshot({path:path.join(out,width+'-refresh-'+scenario+'-partial.png'),fullPage:true})
    await cookie('ci-dashboard-fault','')
    await retry.click()
    await complete()
    await page.waitForFunction(previous=>{const t=document.querySelector('.dash-refresh-bar time')?.getAttribute('datetime');return !!t&&Date.parse(t)>Date.parse(previous)},old)
    assert.equal(await amount(),'1400')
    await events.getByRole('heading',{name:'CI Festival',exact:true}).waitFor()
    assert.equal(await activity.locator('.dash-activity-row').count(),5)
    assert.equal(await dashboard.locator('.dash-local-error').count(),0)
   }
   assert.equal(await dashboard.evaluate(el=>el.scrollWidth<=el.clientWidth+1),true)
   assert.deepEqual(errors,[])
   await page.screenshot({path:path.join(out,width+'-refresh-'+scenario+'.png'),fullPage:true})
   report.push({width,scope:'refresh',scenario,status:'passed'})
  }catch(e){report.push({width,scope:'refresh',scenario,status:'failed',error:String(e),stack:e instanceof Error?e.stack:undefined});await page.screenshot({path:path.join(out,width+'-refresh-'+scenario+'-failure.png'),fullPage:true}).catch(()=>{})}
  finally{await page.close()}
 }

 // MOB.07.06 — separate identities, broken images, contact states and isolated logout.
 for(const width of [320,360,390,430,768,1024,1280,1440,1920])for(const scenario of ['baseline','long','unknown','logout']){
  const page=await browser.newPage({viewport:{width,height:width===320?640:900},deviceScaleFactor:1}),errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  const cookie=async(name,value)=>page.context().addCookies([{name,value,url:origin}])
  try{
   await cookie('ci-identity',scenario)
   let brokenRequests=0
   await page.route(/\/ci-broken-(avatar|logo)\.png(?:\?.*)?$/,async route=>{brokenRequests++;await route.fulfill({status:404,contentType:'image/png',body:''})})
   await page.goto(origin+'/',{waitUntil:'networkidle'})
   const identity=page.locator('.dash-fintech-identity'),personal=scenario==='long'?'CI Personnel '+'P'.repeat(107):'CI Personnel',org=scenario==='long'?'Organisation CI '+'O'.repeat(104):'Organisation CI'
   const name=identity.locator('h1 a'),avatar=identity.locator('.dash-fintech-avatar')
   assert.equal(await name.innerText(),personal)
   assert.equal(await name.getAttribute('href'),'/account')
   assert.equal(await avatar.getAttribute('href'),'/account')
   assert.equal(await identity.locator('.dash-organization-link').getAttribute('href'),'/settings')
   assert.ok((await identity.locator('.dash-organization-link').innerText()).includes(org))
   const expectFallback=async(selector,initials)=>{try{await page.waitForFunction(({selector,initials})=>{const node=document.querySelector(selector);return node?.textContent?.trim()===initials&&!node.querySelector('img')},{selector,initials},{timeout:8000})}catch(e){throw Error('Image fallback '+selector+' expected '+initials+'; actual '+JSON.stringify(await page.locator(selector).evaluate(el=>({text:el.textContent,images:[...el.querySelectorAll('img')].map(i=>({src:i.src,complete:i.complete,naturalWidth:i.naturalWidth}))})))+'; '+String(e))}}
   await expectFallback('.dash-fintech-avatar','CP')
   assert.equal(await page.locator('.pro-dashboard').evaluate(el=>el.scrollWidth<=el.clientWidth+1),true)
   await name.click();await page.waitForURL('**/account')
   const account=page.locator('.pro-account')
   await account.getByRole('heading',{name:personal,exact:true}).waitFor()
   await expectFallback('.account-avatar','CP')
   assert.equal(await account.locator('form,input').count(),0)
   assert.equal(await account.getByText(org,{exact:true}).count(),0)
  
 const chooseSection=async(scope,label)=>{const select=scope.locator('.preferences-mobile select');if(await select.isVisible())await select.selectOption({label});else await scope.locator('.preferences-desktop').getByRole('button',{name:label,exact:true}).click()}

   await chooseSection(account,'Coordonnées')
   const contacts=account.locator('.account-contact-status')
   assert.deepEqual(await contacts.allTextContents(),scenario==='long'?['Vérifié','Non vérifié']:scenario==='unknown'?['Non vérifié','Vérification indisponible']:['Vérifié'])
   await chooseSection(account,'Sécurité')
   assert.equal(await account.getByText('E-mail',{exact:true}).count(),1)
   assert.equal(await account.evaluate(el=>el.scrollWidth<=el.clientWidth+1),true)
   if(scenario==='logout'){
    await chooseSection(account,'Gestion du compte')
    await cookie('ci-logout-fail','1')
    await account.getByRole('button',{name:'Se déconnecter',exact:true}).click()
    await account.getByText('Déconnexion impossible. Réessaie.',{exact:true}).waitFor()
    await cookie('ci-logout-fail','0')
    await account.getByRole('button',{name:'Se déconnecter',exact:true}).click()
    await page.waitForURL('**/login')
    await page.goto(origin+'/account',{waitUntil:'networkidle'})
    await page.waitForURL('**/login')
   }else{
    await page.goto(origin+'/',{waitUntil:'networkidle'})
    await page.locator('.dash-organization-link').click();await page.waitForURL('**/settings')
    const settings=page.locator('.pro-settings')
    await settings.getByRole('heading',{name:org,exact:true}).waitFor()
    await expectFallback('.settings-logo','O')
    assert.equal(await settings.getByText(personal,{exact:true}).count(),0)
    assert.equal(await settings.locator('form').count(),0)
    assert.equal(await settings.evaluate(el=>el.scrollWidth<=el.clientWidth+1),true)
    let patches=0
    await page.route('**/api/organizer',async route=>{patches++;assert.deepEqual(route.request().postDataJSON(),{name:'Organisation corrigée'});await route.fulfill({status:patches===1?500:200,contentType:'application/json',body:patches===1?'{"error":"Enregistrement impossible."}':'{"ok":true}'})})
    const modify=settings.getByRole('button',{name:'Modifier',exact:true}),field=settings.getByLabel('Nom de l’organisation',{exact:true}),save=settings.getByRole('button',{name:'Enregistrer',exact:true})
    await modify.click();await save.click();await modify.waitFor();assert.equal(patches,0)
    await modify.click();await field.fill('Organisation annulée');await settings.getByRole('button',{name:'Annuler',exact:true}).click()
    await modify.click();assert.equal(await field.inputValue(),org)
    await settings.getByRole('button',{name:'Annuler',exact:true}).click()
    await chooseSection(settings,'Personnalisation')
    await modify.click()
    const file=settings.getByLabel('Modifier le logo',{exact:true})
    await file.setInputFiles({name:'invalid.svg',mimeType:'image/svg+xml',buffer:Buffer.from('<svg/>')})
    await settings.getByRole('alert').waitFor()
    await file.setInputFiles({name:'too-large.png',mimeType:'image/png',buffer:Buffer.alloc(2*1024*1024+1)})
    await settings.getByRole('alert').waitFor()
    await settings.getByRole('button',{name:'Annuler',exact:true}).click()
    await chooseSection(settings,'Organisation');await modify.click()
    await field.fill('Organisation corrigée');await save.click()
    await settings.getByText('Enregistrement impossible.',{exact:true}).waitFor()
    assert.equal(await field.inputValue(),'Organisation corrigée')
    await save.click();await settings.getByRole('heading',{name:'Organisation corrigée',exact:true}).waitFor()
    assert.equal(patches,2)
    await page.goto(origin+'/account',{waitUntil:'networkidle'})
    await account.getByRole('heading',{name:personal,exact:true}).waitFor()
    assert.equal(await account.getByText('Organisation corrigée',{exact:true}).count(),0)
   }
   if(scenario==='long'){
    assert.ok(brokenRequests>=3,'Broken images must actually be requested')
    // Valid images on all three surfaces, then a late failure on an already hydrated page.
    await cookie('ci-identity','valid')
    const png=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aP9sAAAAASUVORK5CYII=','base64')
    await page.route(/\/ci-valid-(avatar|logo)\.png(?:\?.*)?$/,route=>route.fulfill({status:200,contentType:'image/png',body:png}))
    for(const [route,selector,initials] of [['/','.dash-fintech-avatar','CP'],['/account','.account-avatar','CP'],['/settings','.settings-logo','O']]){
     await page.goto(origin+route,{waitUntil:'networkidle'})
     await page.waitForFunction(sel=>{const image=document.querySelector(sel+' img');return image?.complete&&image.naturalWidth>0},selector)
     // Trigger a real late image load error after the client has hydrated.
     await page.locator(selector+' img').evaluate(img=>{img.src='/ci-broken-avatar.png?late=1'})
     await expectFallback(selector,initials)
    }
   }
   assert.deepEqual(errors,[])
   await page.screenshot({path:path.join(out,width+'-identity-'+scenario+'.png'),fullPage:true})
   report.push({width,scope:'identity',scenario,status:'passed'})
  }catch(e){report.push({width,scope:'identity',scenario,status:'failed',error:String(e),stack:e instanceof Error?e.stack:undefined});await page.screenshot({path:path.join(out,width+'-identity-'+scenario+'-failure.png'),fullPage:true}).catch(()=>{})}
  finally{await page.close()}
 }

 // MOB.07.07 — audit actual routes, reflow and keyboard interaction at every width.
 const axePath=require.resolve('axe-core/axe.min.js')
 for(const width of [320,360,390,430,768,1024,1280,1440,1920]){
  const page=await browser.newPage({viewport:{width,height:width===320?640:900},deviceScaleFactor:1,reducedMotion:'reduce'}),errors=[],audit=[]
  page.on('pageerror',e=>errors.push(e.message))
  await page.addInitScript(()=>{
   window.__lab={cls:0,lcp:null,interactions:[]}
   for(const type of ['layout-shift','largest-contentful-paint','event']){
    try{new PerformanceObserver(list=>{for(const e of list.getEntries()){
     if(type==='layout-shift'&&!e.hadRecentInput)window.__lab.cls+=e.value
     if(type==='largest-contentful-paint')window.__lab.lcp=e.startTime
     if(type==='event'&&e.interactionId)window.__lab.interactions.push({name:e.name,duration:e.duration,id:e.interactionId})
    }}).observe({type,buffered:true,...(type==='event'?{durationThreshold:16}:{})})}catch{}
   }
  })
  try{
   for(const [route,selector] of [['/','.pro-dashboard'],['/events','.real-events'],['/account','.pro-account'],['/settings','.pro-settings']]){
    const response=await page.goto(origin+route,{waitUntil:'networkidle'})
    assert.equal(response.status(),200)
    await page.locator(selector).waitFor()
    await page.evaluate(()=>document.fonts.ready)
    await page.addScriptTag({path:axePath})
    const result=await page.evaluate(async()=>{const r=await window.axe.run(document,{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21a','wcag21aa']}});return {violations:r.violations.map(v=>({id:v.id,impact:v.impact,description:v.description,nodes:v.nodes.map(n=>({target:n.target,summary:n.failureSummary}))})),incomplete:r.incomplete.map(v=>({id:v.id,nodes:v.nodes.map(n=>n.target)}))}})
    const geometry=await page.locator(selector).evaluate(el=>({width:el.clientWidth,scroll:el.scrollWidth}))
    const targets=await page.locator(selector).evaluate(el=>Array.from(el.querySelectorAll('button:not([disabled]),a[href],input:not([disabled]),summary')).filter(n=>n.getClientRects().length&&getComputedStyle(n).visibility==='visible'&&!n.closest('details:not([open]) .real-menu')&&n.getAttribute('type')!=='hidden').map(n=>({name:n.getAttribute('aria-label')||n.textContent?.trim()||n.getAttribute('placeholder')||n.getAttribute('title')||n.tagName,width:n.getBoundingClientRect().width,height:n.getBoundingClientRect().height})))
    const checks=[]
    if(width<768){
     const trigger=page.locator('.lp-mobile-toggle'),panel=page.locator('#lp-navigation-content')
     assert.equal(await trigger.getAttribute('aria-controls'),'lp-navigation-content')
     assert.equal(await trigger.getAttribute('aria-expanded'),'false')
     assert.equal(await panel.count(),1)
     await trigger.click();await panel.waitFor({state:'visible'})
     assert.equal(await panel.getAttribute('role'),'dialog')
     assert.equal(await panel.getAttribute('aria-modal'),'true')
     assert.equal(await trigger.getAttribute('aria-expanded'),'true')
     const openAudit=await page.evaluate(async()=>{const x=await window.axe.run(document,{runOnly:{type:'rule',values:['aria-valid-attr-value']}});return {violations:x.violations.map(v=>v.id),incomplete:x.incomplete.map(v=>v.id)}})
     checks.push({kind:'mobile-menu-aria',...openAudit})
     assert.deepEqual(openAudit.violations,[])
     await page.keyboard.press('Escape');await panel.waitFor({state:'hidden'})
     assert.equal(await trigger.getAttribute('aria-expanded'),'false')
    }
    if(route==='/events'){
     const menus=page.locator('.real-actions details')
     for(let i=0;i<await menus.count();i++){
      const menu=menus.nth(i),summary=menu.locator('summary')
      await summary.click()
      assert.equal(await menu.getAttribute('open'),'')
      const actions=menu.locator('.real-menu :is(a,button)')
      assert.equal(await actions.count(),2)
      for(let j=0;j<await actions.count();j++){
       const action=actions.nth(j);assert.ok(await action.isVisible())
       const rect=await action.boundingBox(),name=await action.getAttribute('title')||await action.innerText()
       checks.push({kind:'open-event-menu',name,rect})
       assert.ok(rect&&rect.width>=44&&rect.height>=44,JSON.stringify({name,rect}))
      }
      await menu.getByRole('button',{name:'Supprimer',exact:true}).click()
      for(const label of ['Confirmer','Annuler']){
       const rect=await menu.getByRole('button',{name:label,exact:true}).boundingBox()
       checks.push({kind:'delete-confirmation',name:label,rect})
       assert.ok(rect&&rect.width>=44&&rect.height>=44,JSON.stringify({label,rect}))
      }
      await menu.getByRole('button',{name:'Annuler',exact:true}).click()
      await summary.click()
     }
     const contrast=await page.locator('.real-counts i,.real-placeholder').evaluateAll(nodes=>{
      const lum=color=>{const c=color.match(/[\d.]+/g).slice(0,3).map(Number).map(v=>{v/=255;return v<=.04045?v/12.92:((v+.055)/1.055)**2.4});return .2126*c[0]+.7152*c[1]+.0722*c[2]}
      return nodes.map(n=>{const css=getComputedStyle(n),a=lum(css.color),b=lum(css.backgroundColor);return {text:n.textContent,foreground:css.color,background:css.backgroundColor,ratio:(Math.max(a,b)+.05)/(Math.min(a,b)+.05),decorative:n.getAttribute('aria-hidden')==='true'}})
     })
     checks.push({kind:'decorative-contrast',contrast})
     assert.ok(contrast.every(x=>x.decorative&&x.ratio>=4.5),JSON.stringify(contrast))
    }
    if(route==='/'){
     const labels=await page.locator('.dash-fintech-avatar,.dash-organization-link,#dash-notifications-trigger').evaluateAll(nodes=>nodes.map(n=>({selector:n.className,text:n.textContent.trim(),label:n.getAttribute('aria-label')})))
     checks.push({kind:'accessible-labels',labels})
     assert.ok(labels[0].label.includes('CP')&&labels[1].label.includes('Organisation CI')&&labels[2].label.includes('1 alerte détectée'))
     if(width>=768){const rect=await page.locator('.dash-upcoming-desktop-link').boundingBox();checks.push({kind:'upcoming-link',rect});assert.ok(rect&&rect.width>=44&&rect.height>=44)}
    }
    console.log('A11Y_TARGETED '+JSON.stringify({width,route,checks}))
    const headings=await page.locator(selector).locator('h1,h2,h3').allTextContents()
    const item={route,...result,geometry,targets,headings,lab:await page.evaluate(()=>window.__lab)}
    audit.push(item)
    // 200% reflow proxy: halve CSS viewport, floor at WCAG reflow reference 320px.
    await page.setViewportSize({width:Math.max(320,Math.floor(width/2)),height:900})
    await page.waitForTimeout(100)
    item.reflow=await page.locator(selector).evaluate(el=>({width:el.clientWidth,scroll:el.scrollWidth}))
    console.log('A11Y_PAGE '+JSON.stringify({width,route,violations:item.violations,incomplete:item.incomplete,geometry:item.geometry,reflow:item.reflow,targets:targets.length,undersized:targets.filter(t=>t.width<44||t.height<44),headings,lab:item.lab}))
    await page.setViewportSize({width,height:width===320?640:900})
   }
   // The shared event UI stylesheet must still be present on both probe routes after scoping.
   for(const route of ['/visual-probe','/responsive-probe']){
    const response=await page.goto(origin+route,{waitUntil:'networkidle'})
    assert.equal(response.status(),200)
    const surface=page.locator('.looga-event-theme').first()
    await surface.waitFor()
    const theme=await surface.evaluate(el=>({accent:getComputedStyle(el).getPropertyValue('--looga-accent').trim(),bg:getComputedStyle(el).backgroundColor}))
    assert.equal(theme.accent.toUpperCase(),'#FF5C1A')
    assert.equal(theme.bg,'rgb(19, 13, 28)')
    console.log('EVENT_UI_SCOPE '+JSON.stringify({width,route,theme}))
   }
   // Verify real create/edit forms with intercepted writes; no database or storage mutations.
   await page.goto(origin+'/events/new',{waitUntil:'networkidle'})
   const studio=page.locator('.pro-event-studio')
   await studio.locator('input[name=title]').waitFor()
   await studio.locator('input[name=title]').fill('CI Création vérifiée')
   await studio.locator('textarea[name=description]').fill('Description de recette')
   await studio.locator('input[name=event_date]').fill('2099-12-21')
   await studio.locator('input[name=event_time]').fill('19:00')
   await studio.getByPlaceholder('Abidjan',{exact:true}).fill('Abidjan')
   await studio.locator('input[name=location_name]').fill('Salle CI')
   await studio.getByPlaceholder('Standard',{exact:true}).fill('Standard CI')
   assert.equal(await studio.getByRole('button',{name:'Publier maintenant',exact:true}).isDisabled(),true)
   if(width<768)await studio.getByRole('button',{name:'Ouvrir l’aperçu',exact:true}).click()
   else await studio.getByRole('button',{name:'Aperçu',exact:true}).click()
   const preview=width<768?page.getByRole('dialog',{name:'Prévisualisation de l’événement'}).locator('.studio-device-frame .looga-event-theme').first():page.locator('.studio-device-frame .looga-event-theme:visible').first()
   await preview.waitFor()
   const theme=await preview.evaluate(el=>({accent:getComputedStyle(el).getPropertyValue('--looga-accent').trim(),bg:getComputedStyle(el).backgroundColor}))
   assert.equal(theme.accent.toUpperCase(),'#FF5C1A')
   if(width<768){
    const dialog=page.getByRole('dialog',{name:'Prévisualisation de l’événement'})
    assert.equal(await dialog.evaluate(el=>el.open&&el.parentElement===document.body),true)
    assert.equal(theme.bg,'rgb(19, 13, 28)')
    await dialog.getByRole('button',{name:'Fermer ×',exact:true}).click()
    await dialog.waitFor({state:'hidden'})
    await page.waitForFunction(()=>document.activeElement?.getAttribute('aria-label')==='Ouvrir l’aperçu')
   }
   let post=0
   await page.route('**/api/events',async request=>{assert.equal(request.request().method(),'POST');const body=request.request().postDataJSON();assert.equal(body.title,'CI Création vérifiée');assert.equal(body.status,'draft');assert.equal(body.ticket_types[0].name,'Standard CI');post++;await request.fulfill({status:400,contentType:'application/json',body:'{"error":"CI sauvegarde interceptée"}'})})
   await studio.getByRole('button',{name:'Enregistrer en brouillon',exact:true}).click()
   await studio.getByText('CI sauvegarde interceptée',{exact:true}).waitFor()
   assert.equal(post,1)
   assert.equal(await studio.locator('input[name=title]').inputValue(),'CI Création vérifiée')
   console.log('EVENT_FORM_SCOPE '+JSON.stringify({width,mode:'create',theme,post,retained:true}))
   await page.goto(origin+'/events/ci-event-1/edit',{waitUntil:'networkidle'})
   const form=page.locator('main form')
   await form.locator('input[name=title]').waitFor()
   assert.equal(await form.locator('input[name=title]').inputValue(),'CI Festival')
   await form.locator('input[name=title]').fill('CI Festival modifié')
   let patch=0
   await page.route('**/api/events/ci-event-1',async request=>{assert.equal(request.request().method(),'PATCH');const body=request.request().postDataJSON();assert.equal(body.title,'CI Festival modifié');assert.equal(body.ticket_types[0].id,'ci-type-1');patch++;await request.fulfill({status:400,contentType:'application/json',body:'{"error":"CI modification interceptée"}'})})
   await form.getByRole('button',{name:'Enregistrer',exact:true}).click()
   await form.getByText('CI modification interceptée',{exact:true}).waitFor()
   assert.equal(patch,1)
   assert.equal(await form.locator('input[name=title]').inputValue(),'CI Festival modifié')
   console.log('EVENT_FORM_SCOPE '+JSON.stringify({width,mode:'edit',patch,retained:true}))
   await page.goto(origin+'/',{waitUntil:'networkidle'})
   const bell=page.getByRole('button',{name:/^\d+ alerte(?:s)? détectée(?:s)? — Ouvrir les notifications$/})
   await bell.focus();await page.keyboard.press('Enter')
   const dialog=page.getByRole('dialog',{name:'Notifications',exact:true})
   await dialog.waitFor({state:'visible'})
   await page.keyboard.press('Escape');await dialog.waitFor({state:'hidden'})
   await page.waitForFunction(()=>document.activeElement?.id==='dash-notifications-trigger')
   const lab=await page.evaluate(()=>window.__lab)
   console.log('A11Y_INTERACTION '+JSON.stringify({width,lab,errors}))
   fs.writeFileSync(path.join(out,width+'-accessibility.json'),JSON.stringify({width,audit,lab,errors},null,2))
   const failures=audit.flatMap(a=>[...a.violations.map(v=>a.route+' axe '+v.id+' '+JSON.stringify(v.nodes)),...(a.geometry.scroll>a.geometry.width+1?[a.route+' overflow']:[]),...(a.reflow.scroll>a.reflow.width+1?[a.route+' reflow overflow']:[])])
   // Report all targets; primary control sizing is an explicit gate.
   for(const [sel,label] of [['.dash-fintech-avatar','avatar'],['.dash-fintech-bell','notifications'],['.dash-refresh-button','refresh']]){
    const box=await page.locator(sel).boundingBox()
    if(!box||box.width<44||box.height<44)failures.push(label+' target '+JSON.stringify(box))
   }
   assert.deepEqual(errors,[])
   assert.deepEqual(failures,[])
   await page.screenshot({path:path.join(out,width+'-accessibility.png'),fullPage:true})
   report.push({width,scope:'accessibility',status:'passed'})
  }catch(e){report.push({width,scope:'accessibility',status:'failed',error:String(e),stack:e instanceof Error?e.stack:undefined});await page.screenshot({path:path.join(out,width+'-accessibility-failure.png'),fullPage:true}).catch(()=>{})}
  finally{await page.close()}
 }
 }finally{await browser.close();fs.writeFileSync(path.join(out,'report.json'),JSON.stringify(report,null,2))}
 const counts={};for(const x of report){const key=x.scope||'navigation';counts[key]??={passed:0,failed:0};counts[key][x.status]++}
 console.log('CHROMIUM_SUMMARY '+JSON.stringify({total:report.length,counts}))
 assert.equal(report.length,198,'Expected all 198 scenarios')
 assert.ok(report.every(r=>r.status==='passed'),JSON.stringify(report))
}
main().catch(e=>{console.error(e);process.exitCode=1})
