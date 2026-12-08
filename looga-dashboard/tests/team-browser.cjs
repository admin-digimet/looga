const {chromium}=require('playwright')
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path')
const origin='http://127.0.0.1:3100',output=process.env.TEAM_OUTPUT
const dimensions=[[390,844],[1440,900]]
async function main(){
 assert.ok(output);fs.mkdirSync(output,{recursive:true});const browser=await chromium.launch({headless:true}),matrix=[],unexpected=[],errors=[]
 try{
  for(const [width,height] of dimensions){
   const context=await browser.newContext({viewport:{width,height}})
   await context.route('**/*',async route=>{const u=new URL(route.request().url());if(u.origin!==origin||u.pathname.startsWith('/api/')){unexpected.push(u.origin+u.pathname);return route.abort()}return route.continue()})
   const page=await context.newPage();page.on('pageerror',e=>errors.push(e.message))
   const res=await page.goto(origin+'/team-preview',{waitUntil:'load'});assert.equal(res.status(),200);assert.equal(res.headers()['x-robots-tag'],'noindex, nofollow')
   await page.getByRole('heading',{name:'Mon équipe',exact:true}).waitFor();await page.evaluate(()=>document.fonts.ready)
   const check=async()=>{assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'horizontal overflow '+width)}
   const main=page.locator('.team-preview'),nav=page.getByRole('navigation',{name:'Mon équipe',exact:true}),dialog=page.locator('dialog[open]')
   const visible=selector=>main.locator(selector).filter({visible:true})
   await check();assert.match(await main.locator('.tp-kpis').first().innerText(),/1\s?284/)
   await page.getByLabel('Rechercher un agent').fill('traore awa');assert.equal(await visible('[data-agent]').count(),1);assert.match(await visible('[data-agent]').first().innerText(),/Awa Traoré/)
   await page.getByRole('button',{name:'Réinitialiser les filtres'}).click();assert.equal(await visible('[data-agent]').count(),8)
   await page.getByRole('button',{name:'+ Ajouter un agent',exact:true}).click();await dialog.getByLabel('Prénom',{exact:true}).fill('Test');await dialog.getByLabel('Nom',{exact:true}).fill('Agent');await dialog.getByLabel('Adresse email').fill('test@example.com');await dialog.getByRole('button',{name:'Continuer',exact:true}).click();await dialog.getByRole('button',{name:'Envoyer l’invitation (simulation)',exact:true}).click();await page.getByRole('button',{name:'Gérer invitation Test Agent'}).click();await dialog.getByRole('button',{name:'Simuler l’acceptation par l’agent'}).click();assert.equal(await visible('[data-agent]').count(),9)
   await visible('[data-agent="kk"]').getByRole('button',{name:'Koffi Kouamé',exact:true}).click();await page.getByRole('navigation',{name:'Fiche agent'}).getByRole('button',{name:'Profil',exact:true}).click();await page.getByRole('button',{name:'Désactiver le compte',exact:true}).click();await dialog.getByLabel('J’ai vérifié les conséquences.').check();await dialog.getByRole('button',{name:'Confirmer la désactivation'}).click();await page.getByRole('button',{name:'Réactiver le compte',exact:true}).click();await dialog.getByRole('button',{name:'Confirmer la réactivation'}).click();await page.getByRole('button',{name:'Retour à Mon équipe'}).click()
   await nav.getByRole('button',{name:'Affectations'}).click();const night=main.locator('article').filter({has:page.getByRole('heading',{name:'Abidjan Night Session',exact:true})});await night.getByRole('button',{name:'+ Affecter des agents'}).click();await dialog.getByRole('checkbox',{name:/Koffi Kouamé/}).check();assert.equal(await dialog.getByRole('button',{name:'Affecter 1 agent(s)',exact:true}).isDisabled(),true);await dialog.getByLabel('J’ai vérifié la répartition des horaires.').check();await dialog.getByRole('button',{name:'Affecter 1 agent(s)',exact:true}).click();assert.match(await night.innerText(),/1 agent\(s\) actif\(s\)/)
   await nav.getByRole('button',{name:'Activité'}).click();await check();await page.getByLabel('Résultat',{exact:true}).selectOption('duplicate');assert.match(await main.innerText(),/39 opération\(s\)/);await page.locator('.tp-log-button').first().click();assert.match(await main.innerText(),/Opération : SC-/);await page.getByRole('button',{name:'Suivant',exact:true}).click();assert.match(await main.innerText(),/Page 2\/2/);await page.screenshot({path:path.join(output,'activity-'+width+'.png'),fullPage:true})
   await page.getByLabel('Scénario de recette').selectOption('ET18');await page.getByRole('heading',{name:'Ta session a expiré'}).waitFor();assert.equal(await main.locator('[data-agent]').count(),0);await page.getByLabel('Scénario de recette').selectOption('ET16');await page.getByRole('heading',{name:'Statistiques indisponibles'}).first().waitFor()
   await page.getByRole('button',{name:'Réinitialiser la simulation'}).click();await check();await page.screenshot({path:path.join(output,'agents-'+width+'.png'),fullPage:true})
   matrix.push({width,height,pass:true,cacheControl:res.headers()['cache-control']});await context.close()
  }
  assert.deepEqual(unexpected,[]);assert.deepEqual(errors,[])
 }finally{fs.writeFileSync(path.join(output,'matrix.json'),JSON.stringify({dimensions:matrix,unexpected,errors},null,2));await browser.close()}
}
main().catch(e=>{console.error(e);process.exitCode=1})
