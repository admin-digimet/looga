const assert=require('node:assert/strict')
const fs=require('node:fs')
const path=require('node:path')
const {chromium}=require('playwright')
const axe=require.resolve('axe-core/axe.min.js')
;(async()=>{
 const browser=await chromium.launch({headless:true})
 const out=process.env.CC_OUTPUT||'cc-output';fs.mkdirSync(out,{recursive:true})
 const matrix=[...[320,360,390,767,768,820,1024,1280,1440,1536,1649,1920].map(width=>[width,900]),[320,568],[360,640],[390,667],[667,375],[844,390],[768,1024],[1024,600],[1280,720]]
 assert.equal(new Set(matrix.map(d=>d.join('x'))).size,20)
 const results=[]
 const stableGraphs=async page=>{
  await page.getByRole('img',{name:'Revenus journaliers'}).locator('.recharts-area-area').first().waitFor({state:'visible'})
  await page.getByRole('img',{name:'Comparaison des réservations et des admissions journalières'}).locator('.recharts-bar-rectangle').first().waitFor({state:'visible'})
  await page.evaluate(async()=>{
   const sample=()=>Array.from(document.querySelectorAll('.ep-chart-frame .recharts-area-area,.ep-chart-frame .recharts-bar-rectangle path,.ep-chart-frame .recharts-bar-rectangle rect')).map(el=>{const b=el.getBoundingClientRect();return [el.getAttribute('d'),el.getAttribute('width'),el.getAttribute('height'),b.width,b.height]})
   let previous='',unchanged=0
   for(let i=0;i<50;i++){
    const values=sample(),key=JSON.stringify(values)
    if(values.some(v=>v[3]>0&&v[4]>0)&&key===previous)unchanged++;else unchanged=0
    if(unchanged>=4)return
    previous=key;await new Promise(resolve=>setTimeout(resolve,100))
   }
   throw Error('Chart geometry did not stabilize')
  })
 }
 try{
  for(const [width,height] of matrix){
   const dim=width+'x'+height
   const representative=height===900&&(width===390||width===1440)
   const page=await browser.newPage({viewport:{width,height}})
   const capture=async(name,fullPage=false)=>{await page.screenshot({path:path.join(out,'RC0303-'+dim+'-'+name+'.png'),fullPage,animations:'disabled'})}
   const geometry=async()=>assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true,dim)
   const modalBounds=async dialog=>{const b=await dialog.boundingBox();assert.ok(b&&b.width>0&&b.height>0,dim);assert.ok(b.x>=-1&&b.y>=-1&&b.x+b.width<=width+1&&b.y+b.height<=height+1,'Dialog outside viewport '+dim)}
   const unexpected=[]
   await page.route('**/*',async r=>{const u=new URL(r.request().url());if(u.origin!=='http://127.0.0.1:3100'||u.pathname.startsWith('/api/')){unexpected.push(u.pathname);await r.abort()}else await r.continue()})
   const response=await page.goto('http://127.0.0.1:3100/command-center-preview',{waitUntil:'networkidle'})
   assert.equal(response.status(),200)
   await page.getByRole('heading',{name:'Command Center hybride'}).waitFor()
   assert.equal(await page.locator('.cc-preview form').count(),0)
   const tabs=page.getByRole('tab')
   const labels=['Vue d’ensemble','Informations','Billetterie','Participants','Contrôle d’accès']
   assert.deepEqual(await tabs.allTextContents(),labels)
   const selected=()=>page.getByRole('tab',{selected:true})
   const f01TabVisible=async()=>{
    await page.waitForFunction(()=>{
     const strip=document.querySelector('.cc-tabs'),tab=strip?.querySelector('[aria-selected="true"]')
     if(!strip||!tab)return false
     const a=tab.getBoundingClientRect(),b=strip.getBoundingClientRect()
     return a.width>0&&a.height>0&&a.left>=b.left-1&&a.right<=b.right+1&&a.top>=b.top-1&&a.bottom<=b.bottom+1
    },null,{timeout:5000})
    assert.equal(await tabs.count(),5,dim)
   }
   const f01LogoFits=async()=>{
    await page.evaluate(()=>document.fonts.ready)
    const logo=page.locator('.cc-event-art')
    assert.deepEqual(await logo.evaluate(el=>{
     const box=el.getBoundingClientRect()
     return Array.from(el.children).map(child=>{
      const range=document.createRange();range.selectNodeContents(child)
      const r=range.getBoundingClientRect(),style=getComputedStyle(child)
      return {text:child.textContent,nowrap:style.whiteSpace==='nowrap',fits:r.width>0&&r.height>0&&r.left>=box.left-1&&r.right<=box.right+1&&r.top>=box.top-1&&r.bottom<=box.bottom+1}
     })
    }),[{text:'looga.',nowrap:true,fits:true},{text:'EVENT · ABIDJAN',nowrap:true,fits:true}],dim)
    await logo.screenshot({path:path.join(out,'RC0304-F01-'+dim+'-logo.png'),animations:'disabled'})
   }
   await selected().waitFor()
   assert.equal(await selected().textContent(),labels[0])
   assert.equal(await page.getByRole('tabpanel').count(),1)
   await page.getByRole('heading',{name:'Synthèse financière'}).waitFor()
   assert.match(await page.locator('.cc-financial-grid').innerText(),/Indisponible/)
   await page.getByRole('button',{name:'7 jours',exact:true}).click()
   await page.getByRole('button',{name:'Tout',exact:true}).click()
   await page.getByRole('img',{name:'Visuel de remplacement de l’événement'}).waitFor()
   await f01LogoFits();await f01TabVisible()
   await page.getByRole('heading',{name:'Babi Music Festival',exact:true}).waitFor()
   assert.match(await page.locator('.cc-event-header .cc-event-details').innerText(),/Abidjan/)
   assert.match(await page.locator('.cc-event-header .cc-event-details').innerText(),/19:00/)
   await page.getByRole('button',{name:'Retour à Mes événements'}).click()
   await page.getByRole('heading',{name:'Mes événements — démonstration'}).waitFor()
   assert.equal(await tabs.count(),0)
   await page.getByRole('button',{name:'Ouvrir Babi Music Festival'}).click()
   await selected().waitFor()
   assert.equal(await selected().textContent(),labels[0])
   const more=page.getByRole('button',{name:'Plus d’actions'})
   await more.click()
   assert.equal(await more.getAttribute('aria-expanded'),'true')
   await page.getByText('Opérations non disponibles',{exact:true}).waitFor()
   await page.locator('#cc-secondary-actions').scrollIntoViewIfNeeded()
   await capture('actions-open')
   await geometry()
   await f01TabVisible()
   // The inline disclosure can move the tabs below the viewport. Verify the strip
   // itself without scrolling its active button or changing its selection.
   await page.getByRole('tablist',{name:'Espaces de l’événement'}).scrollIntoViewIfNeeded()
   await f01TabVisible()
   assert.equal(await more.getAttribute('aria-expanded'),'true')
   await page.screenshot({path:path.join(out,'RC0304-F01-'+dim+'-menu-tabs.png'),animations:'disabled'})
   await page.getByRole('tablist',{name:'Espaces de l’événement'}).screenshot({path:path.join(out,'RC0304-F01-'+dim+'-tabs-open.png'),animations:'disabled'})
   assert.ok(await page.getByRole('button',{name:/Annuler l’événement/}).isDisabled())
   await page.getByRole('button',{name:'Agents',exact:true}).click()
   assert.equal(await selected().textContent(),labels[4])
   await page.getByRole('heading',{name:'Équipe',exact:true}).waitFor()
   await more.click()
   await page.keyboard.press('Escape')
   assert.equal(await more.getAttribute('aria-expanded'),'false')
   await f01TabVisible()
   await page.getByRole('tablist',{name:'Espaces de l’événement'}).screenshot({path:path.join(out,'RC0304-F01-'+dim+'-tabs-closed.png'),animations:'disabled'})
   await page.getByRole('button',{name:'Gérer l’événement'}).click()
   assert.equal(await selected().textContent(),labels[0])
   for(let i=0;i<labels.length;i++){
     await tabs.nth(i).click()
     assert.equal(await selected().textContent(),labels[i])
     await f01TabVisible()
     assert.equal(await page.getByRole('tabpanel').getAttribute('aria-labelledby'),'cc-tab-'+['overview','information','ticketing','participants','access'][i])
     assert.equal(await page.getByRole('tabpanel').count(),1)
   }
   await page.getByRole('button',{name:'Équipe',exact:true}).click()
   await page.getByRole('heading',{name:'Équipe',exact:true}).waitFor()
   await page.getByRole('button',{name:'Entrées',exact:true}).click()
   await page.getByRole('heading',{name:'Entrées',exact:true}).waitFor()
   await tabs.nth(2).click()
   await page.getByRole('heading',{name:'Catégories de billets'}).waitFor()
   await page.getByRole('button',{name:'Brut',exact:true}).click()
   await page.getByRole('button',{name:'Voir les réservations'}).first().click()
   assert.equal(await selected().textContent(),labels[3])
   await page.getByRole('table',{name:'Réservations'}).waitFor()
   assert.equal(await page.getByRole('combobox',{name:'Catégorie',exact:true}).inputValue(),'babi-standard')
   assert.equal(await page.getByRole('combobox',{name:'Réservation',exact:true}).inputValue(),'confirmed')
   assert.equal(await page.getByRole('combobox',{name:'Entrée',exact:true}).inputValue(),'all')
   const topPage=page.getByRole('navigation',{name:'Pagination des réservations · haut'}),bottomPage=page.getByRole('navigation',{name:'Pagination des réservations · bas'})
   await topPage.getByRole('button',{name:'Suivant'}).click();assert.match(await bottomPage.innerText(),/Page 2 \/ 12/)
   await bottomPage.getByRole('button',{name:'Précédent'}).click();assert.match(await topPage.innerText(),/Page 1 \/ 12/)
   const detail=page.getByRole('button',{name:/^Détail /}).first()
   await detail.click()
   const reservation=page.getByRole('dialog',{name:'Détail de la réservation'})
   await reservation.waitFor()
   await modalBounds(reservation)
   await capture('reservation-dialog')
   await page.keyboard.press('Escape')
   await reservation.waitFor({state:'hidden'})
   assert.equal(await detail.evaluate(el=>document.activeElement===el),true)
   await page.getByRole('button',{name:'Retour à la billetterie'}).click()
   assert.equal(await selected().textContent(),labels[2])
   await tabs.last().click()
   await tabs.last().focus()
   await page.keyboard.press('ArrowRight')
   assert.equal(await selected().textContent(),labels[0])
   await page.keyboard.press('ArrowLeft')
   assert.equal(await selected().textContent(),labels[4])
   await page.keyboard.press('Home')
   assert.equal(await selected().textContent(),labels[0])
   await page.keyboard.press('End')
   assert.equal(await selected().textContent(),labels[4])
   await f01TabVisible()
   assert.equal(await page.evaluate(()=>document.activeElement?.id),'cc-tab-access')
   await page.keyboard.press('Tab')
   assert.equal(await page.evaluate(()=>document.activeElement?.id),'cc-panel-access')
   const select=page.getByLabel('Scénario de démonstration')
   for(const [id,label,initial,readOnly,action,target] of [['S02','Brouillon',0,false,'Reprendre',1],['S05','À venir',0,false,'Gérer l’événement',0],['S09','En cours',4,false,'Suivre les entrées',4],['S10','Passé',0,true,'Consulter le bilan',0],['S11','Annulé',0,true,'Consulter le dossier',0],['date-error','Dates à vérifier',1,true,'Vérifier les dates',1]]){
     await select.selectOption(id)
     await page.locator('.cc-state').filter({hasText:label}).waitFor()
     assert.equal(await selected().textContent(),labels[initial])
     assert.equal(await page.locator('.cc-readonly').count(),readOnly?1:0)
     if(id==='S09'){
       await page.getByRole('heading',{name:'Entrées',exact:true}).waitFor()
       if(representative){await capture('live-entries',true);await page.getByRole('combobox',{name:'Résultat',exact:true}).selectOption('duplicate');assert.ok(await page.locator('.ep-scan-list [data-result=duplicate]').count()>0);assert.equal(await page.locator('.ep-scan-list [data-result=valid]').count(),0);await capture('duplicate-journal',true);await page.getByRole('combobox',{name:'Résultat',exact:true}).selectOption('all')}
       await page.getByLabel('Référence',{exact:true}).fill('babi-r185')
       await page.getByRole('button',{name:'Simuler le scan',exact:true}).click()
       await page.getByText('1 entrée(s) validée(s).',{exact:true}).waitFor()
       await page.getByRole('button',{name:'Réinitialiser la simulation'}).click()
       await page.getByText('Simulation réinitialisée.',{exact:true}).waitFor()
       await page.getByRole('button',{name:'Équipe',exact:true}).click()
       await page.getByRole('combobox',{name:'Agent disponible',exact:true}).selectOption('reserve-1')
       await page.getByRole('button',{name:'Affecter à l’événement',exact:true}).click()
       await page.getByText('Agent 5 affecté à l’événement.',{exact:true}).waitFor()
       if(representative)await capture('team-assigned',true)
       const agent=page.locator('.ep-team .ep-ticket-category').filter({hasText:'Agent 5'})
       await agent.getByRole('button',{name:'Retirer l’agent'}).click()
       const confirm=page.getByRole('dialog',{name:'Retirer Agent 5 ?'})
       await confirm.waitFor()
       await modalBounds(confirm)
       await capture('remove-agent-dialog')
       await confirm.getByRole('button',{name:'Annuler',exact:true}).click()
       await confirm.waitFor({state:'hidden'})
       await agent.getByRole('button',{name:'Retirer l’agent'}).click()
       await confirm.getByRole('button',{name:'Confirmer le retrait'}).click()
       await page.getByText('Agent 5 retiré. Son historique reste conservé.',{exact:true}).waitFor()
       assert.equal(await agent.count(),0)
       await page.getByRole('button',{name:'Entrées',exact:true}).click()
     }
     if(id==='date-error'||id==='S02')assert.match(await page.locator('.cc-event-header .cc-event-details').innerText(),/À définir/)
     await page.getByRole('button',{name:action,exact:true}).click()
     assert.equal(await selected().textContent(),labels[target])
     if(readOnly){await more.click();assert.equal(await page.locator('#cc-secondary-actions button:not(:disabled)').count(),1);await more.click();await tabs.last().click();assert.equal(await page.getByRole('button',{name:'Simuler le scan'}).count(),0);await page.getByRole('button',{name:'Équipe',exact:true}).click();assert.equal(await page.getByRole('button',{name:'Affecter à l’événement'}).count(),0)}
   }
   for(const [id,message] of [['S01','Aucun événement'],['S15','Données indisponibles']]){
     await select.selectOption(id)
     await page.getByRole('heading',{name:message,exact:true}).waitFor()
     assert.equal(await tabs.count(),0)
   }
   await select.selectOption('S05')
   await selected().waitFor()
   assert.equal(await selected().textContent(),labels[0])
   assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true)
   await page.addScriptTag({path:axe})
   const result=await page.evaluate(async()=>await window.axe.run())
   assert.deepEqual(result.violations.map(v=>v.id),[])
   for(let i=1;i<5;i++){await tabs.nth(i).click();assert.deepEqual(await page.evaluate(async()=> (await window.axe.run()).violations.map(v=>v.id)),[]);assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true)}
   assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true)
   await tabs.first().click()
   await more.click()
   assert.deepEqual(await page.evaluate(async()=> (await window.axe.run()).violations.map(v=>v.id)),[])
   assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true)
   await more.click()
   // RC03: all original scenarios + invalid-date case, on representative mobile and desktop.
   // Preserve the full RC02 regression at all twelve widths above.
   if(representative){
    const evidence=[]
    const scenarios=[
     ['S02','Brouillon',0,'0','Indisponible'],['S03','Brouillon',0,'0','0 %'],
     ['S04','À venir',0,'0','0 %'],['S05','À venir',0,'240','48 %'],
     ['S06','À venir',0,'180','90 %'],['S07','À venir',0,'500','100 %'],
     ['S08','À venir',0,'240','48 %'],['S09','En cours',4,'240','48 %'],
     ['S10','Passé',0,'480','96 %'],['S11','Annulé',0,'12','12 %'],
     ['S12','À venir',0,'35','23,3 %'],['S13','En cours',4,'5','50 %'],
     ['S14','À venir',0,'0','0 %'],['date-error','Dates à vérifier',1,'240','48 %']
    ]
    const kpi=(label)=>page.locator('.cc-overview > .ep-command-kpis > div').filter({has:page.getByText(label,{exact:true})}).locator('strong')
    const checkGeometry=async()=>assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true)
    for(const [id,state,initial,places,fill] of scenarios){
     if(await select.inputValue()===id)await select.selectOption('S01')
     await select.selectOption(id)
     await page.locator('.cc-state').filter({hasText:state}).waitFor()
     assert.equal(await selected().textContent(),labels[initial])
     await tabs.first().click()
     assert.equal(await kpi('Places réservées').innerText(),places,id)
     assert.equal((await kpi('Remplissage').innerText()).replace(/\\s+/g,' '),fill,id)
     assert.match(await page.locator('.cc-financial-grid').innerText(),/Indisponible/)
     if(id==='S07')await page.getByText('Événement complet.',{exact:true}).waitFor()
     if(id==='S06')await page.getByText('Disponibilités limitées.',{exact:true}).waitFor()
     if(id==='date-error')await page.getByText('Graphiques temporels indisponibles : dates à vérifier.',{exact:true}).waitFor()
     await checkGeometry()
     assert.deepEqual(await page.evaluate(async()=> (await window.axe.run()).violations.map(v=>v.id)),[],id)
     if(['S02','S04','S06','S07','S09','S10','S11','S12','S13','date-error'].includes(id)){
      await capture(id+'-overview',true)
      await tabs.nth(2).click();await geometry();await capture(id+'-ticketing',true)
      await tabs.nth(3).click();await geometry();await capture(id+'-participants',true)
     }
     evidence.push({id,state,places,fill,status:'pass'})
    }
    for(const [id,heading] of [['S01','Aucun événement'],['S15','Données indisponibles']]){
     await select.selectOption(id);await page.getByRole('heading',{name:heading,exact:true}).waitFor()
     assert.equal(await tabs.count(),0);await checkGeometry()
     await capture(id+'-empty-state',true)
     evidence.push({id,state:heading,status:'pass'})
    }
    await select.selectOption('S13')
    await page.getByRole('button',{name:'Équipe',exact:true}).click()
    await page.getByRole('button',{name:'Retirer l’agent'}).click()
    const lastAgent=page.getByRole('dialog',{name:'Retirer Agent 1 ?'})
    await lastAgent.waitFor();await lastAgent.getByText('Attention : aucun agent actif ne restera affecté.',{exact:true}).waitFor();await modalBounds(lastAgent);await capture('last-agent-warning');await lastAgent.getByRole('button',{name:'Annuler',exact:true}).click();await lastAgent.waitFor({state:'hidden'})
    await page.getByRole('button',{name:'Entrées',exact:true}).click()
    await page.getByLabel('Référence',{exact:true}).fill('multi-r0')
    await page.getByLabel('Places',{exact:true}).fill('2')
    await page.getByRole('button',{name:'Simuler le scan',exact:true}).click()
    await page.getByText('2 entrée(s) validée(s).',{exact:true}).waitFor()
    await tabs.first().click()
    assert.equal(await kpi('Entrées validées').innerText(),'5')
    await tabs.nth(3).click()
    await page.getByText('5/5 · Utilisé',{exact:true}).waitFor()
    await tabs.last().click()
    await page.getByRole('button',{name:'Réinitialiser la simulation'}).click()
    await tabs.first().click()
    assert.equal(await kpi('Entrées validées').innerText(),'3')
    await select.selectOption('S05')
    await tabs.first().click()
    await page.getByRole('img',{name:'Revenus journaliers'}).locator('svg.recharts-surface').first().waitFor({state:'visible'})
    await page.waitForFunction(()=>Array.from(document.querySelectorAll('.ep-chart-frame .recharts-area-area')).some(p=>{const b=p.getBoundingClientRect();return b.width>0&&b.height>0}))
    await page.getByRole('img',{name:'Comparaison des réservations et des admissions journalières'}).locator('.recharts-bar-rectangle').first().waitFor({state:'visible'})
    await tabs.nth(1).click()
    const preview=page.getByRole('button',{name:'Afficher l’aperçu public'})
    await preview.click();await page.getByRole('group',{name:'Format de prévisualisation'}).waitFor();await checkGeometry()
    await page.screenshot({path:path.join(out,'RC0302-'+width+'-public-preview.png'),fullPage:true,animations:'disabled'})
    await capture('public-card',true)
    await page.getByRole('button',{name:'Mobile',exact:true}).click();await page.locator('.studio-device-frame').first().waitFor();await geometry();await capture('public-mobile',true)
    await page.getByRole('button',{name:'Agrandir l’aperçu'}).click()
    const studio=page.getByRole('dialog',{name:'Prévisualisation de l’événement'})
    await studio.waitFor();await modalBounds(studio);await capture('public-dialog-mobile')
    for(const mode of ['Tablette','Desktop']){await studio.getByRole('button',{name:mode,exact:true}).click();await modalBounds(studio);await capture('public-dialog-'+mode.toLowerCase())}
    await studio.getByRole('button',{name:'Fermer ×'}).click();await studio.waitFor({state:'hidden'})
    await page.getByRole('button',{name:'Masquer l’aperçu public'}).click()
    for(let i=0;i<5;i++){
     await tabs.nth(i).click()
     await checkGeometry()
     if(i===0)await stableGraphs(page)
     await page.screenshot({path:path.join(out,'RC03-'+width+'-'+['overview','information','ticketing','participants','entries'][i]+'.png'),fullPage:true,animations:'disabled'})
    }
    await page.getByRole('button',{name:'Équipe',exact:true}).click()
    await page.screenshot({path:path.join(out,'RC03-'+width+'-team.png'),fullPage:true,animations:'disabled'})
    fs.writeFileSync(path.join(out,'RC03-'+width+'-scenarios.json'),JSON.stringify({width,scenarios:evidence,multiplace:'pass',screenshots:6},null,2))
    console.log('PASS RC03 16 scenarios and multiplace reconciliation at '+width+'px')
    await tabs.first().click()
   }
   await tabs.first().click();await stableGraphs(page);await geometry()
   assert.deepEqual(unexpected,[])
   await capture('overview',true)
   if(height===900)await page.screenshot({path:path.join(out,width+'.png'),fullPage:true})
   const screenshots=fs.readdirSync(out).filter(name=>name.startsWith('RC0303-'+dim+'-')&&name.endsWith('.png'))
   results.push({width,height,scenarioCoverage:representative?'16 scenarios + multiplace':'historical lifecycle and interactions',axe:'pass',noBusinessTransport:true,noPageOverflow:true,charts:'stable',f01:{logo:'fits',tabs:'visible',menuOpenClosed:'pass'},screenshots})
   fs.writeFileSync(path.join(out,'RC0303-matrix.json'),JSON.stringify({expected:20,completed:results.length,results},null,2))
   await page.close()
   console.log('PASS RC03.03 '+dim+' Chromium, axe, dialogs, graphs, isolation')
  }
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
