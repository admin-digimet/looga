const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs')
const axe=require.resolve('axe-core/axe.min.js')
;(async()=>{
 const browser=await chromium.launch({headless:true});try{
 for(const width of [320,360,390,768,1024,1440]){
  const page=await browser.newPage({viewport:{width,height:900}})
  let requests=0
  await page.route('**/auth/login',async route=>{requests++;await route.fulfill({status:401,headers:{'access-control-allow-origin':'*','content-type':'application/json'},body:'{"error":"test"}'})})
  await page.goto('http://127.0.0.1:3100/login');await page.getByRole('heading',{name:'Bon retour.'}).waitFor()
  assert.equal(await page.locator('.ol-features').isVisible(),width>=768)
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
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
