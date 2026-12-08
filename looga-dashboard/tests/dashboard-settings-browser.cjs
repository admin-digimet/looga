const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path')
const origin='http://127.0.0.1:3103',out=process.env.SETTINGS_OUTPUT
const png=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aP9sAAAAASUVORK5CYII=','base64')
const choose=async(s,label)=>{const dropdown=s.locator('.preferences-mobile select');if(await dropdown.isVisible())await dropdown.selectOption({label});else await s.locator('.preferences-desktop').getByRole('button',{name:label,exact:true}).click();await s.getByRole('heading',{name:label,exact:true}).waitFor()}
async function main(){fs.mkdirSync(out,{recursive:true});const browser=await chromium.launch();try{
 for(const [width,height] of [[320,568],[390,844],[1440,900]]){
  const c=await browser.newContext({viewport:{width,height}}),calls=[];let fail=false
  await c.addCookies([{name:'ci-identity',value:'valid',url:origin}])
  await c.route('**/*',r=>new URL(r.request().url()).origin===origin?r.fallback():r.abort())
  await c.route('**/ci-valid-*.png',r=>r.fulfill({status:200,contentType:'image/png',body:png}))
  await c.route('**/api/organizer',r=>{assert.equal(r.request().method(),'PATCH');calls.push(r.request().postDataJSON());return r.fulfill({status:fail?500:200,json:fail?{error:'Enregistrement impossible.'}:{ok:true}})})
  const p=await c.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));p.on('dialog',d=>d.accept())
  const geometry=async(s)=>assert.ok(await s.evaluate(el=>el.scrollWidth<=el.clientWidth+1),'horizontal overflow '+width)
  assert.equal((await p.goto(origin+'/settings')).status(),200);const s=p.locator('.pro-settings');await s.getByRole('heading',{name:'Organisation CI',exact:true}).waitFor();const progress=s.getByRole('progressbar',{name:'Complétude confirmée du profil'});assert.equal(await progress.getAttribute('aria-valuenow'),'40');assert.equal(await progress.getAttribute('aria-valuemax'),'100')
  for(const label of ['Organisation','Personnalisation','Localisation','Présence en ligne','Vérification','Préférences']){await choose(s,label);await geometry(s);await p.screenshot({path:path.join(out,width+'-org-'+label.replace(/[^a-z]/gi,'')+'.png'),fullPage:true})}
  assert.equal(calls.length,0)
  await choose(s,'Organisation');const modify=s.getByRole('button',{name:'Modifier',exact:true});await modify.click();const name=s.getByLabel('Nom de l’organisation',{exact:true});await name.fill('Nom temporaire');await s.getByRole('button',{name:'Annuler',exact:true}).click();assert.equal(calls.length,0)
  await modify.click();assert.equal(await name.inputValue(),'Organisation CI');await name.fill('Organisation corrigée');fail=true;await s.getByRole('button',{name:'Enregistrer',exact:true}).click();await s.getByRole('alert').getByText('Enregistrement impossible.').waitFor();await s.getByRole('heading',{name:'Organisation CI',exact:true}).waitFor();fail=false;await s.getByRole('button',{name:'Enregistrer',exact:true}).click();await s.getByRole('heading',{name:'Organisation corrigée',exact:true}).waitFor();assert.deepEqual(calls.slice(0,2),[{name:'Organisation corrigée'},{name:'Organisation corrigée'}])
  await choose(s,'Personnalisation');await modify.click();const upload=s.getByLabel('Modifier le logo',{exact:true});await upload.setInputFiles({name:'invalid.svg',mimeType:'image/svg+xml',buffer:Buffer.from('<svg/>')});await s.getByRole('alert').waitFor();await upload.setInputFiles({name:'valid.png',mimeType:'image/png',buffer:png});await s.getByAltText('Aperçu du logo').waitFor();await s.getByRole('button',{name:'Annuler',exact:true}).click();assert.equal(calls.length,2)
  await modify.click();await s.getByRole('button',{name:'Retirer le logo',exact:true}).click();await s.getByRole('button',{name:'Enregistrer',exact:true}).click();await s.getByText('Aucun logo renseigné',{exact:true}).waitFor();assert.deepEqual(calls[2],{logo_url:null})
  await s.getByRole('link',{name:'Gérer mes informations personnelles'}).click();await p.waitForURL('**/account');const a=p.locator('.pro-account');await a.getByRole('heading',{name:'CI Personnel',exact:true}).waitFor()
  for(const label of ['Informations personnelles','Coordonnées','Sécurité','Confidentialité','Gestion du compte']){await choose(a,label);await geometry(a);await p.screenshot({path:path.join(out,width+'-account-'+label.replace(/[^a-z]/gi,'')+'.png'),fullPage:true})}
  await choose(a,'Coordonnées');await a.getByText('ci@example.invalid',{exact:true}).waitFor();await a.getByText('Vérifié',{exact:true}).waitFor()
  await choose(a,'Gestion du compte');await a.getByRole('button',{name:'Se déconnecter',exact:true}).click();await p.waitForURL('**/login');await p.goto(origin+'/settings');await p.waitForURL('**/login');assert.deepEqual(errors,[]);await c.close();console.log('P12 PASS',width,height)
 }
 }finally{await browser.close()}}
main().catch(e=>{console.error(e);process.exitCode=1})
