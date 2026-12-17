const {chromium}=require('playwright'),assert=require('node:assert/strict')
;(async()=>{
const browser=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox']})
try{
for (const width of [320,390,768,1440]){
const page=await browser.newPage({viewport:{width,height:900},locale:'fr-FR'})
page.setDefaultTimeout(6000)
let requests=0
await page.route('**/*',async r=>{
 const u=new URL(r.request().url())
 if(u.hostname!=='127.0.0.1')return r.abort()
 if(u.pathname==='/auth/register'){
  requests++;await new Promise(f=>setTimeout(f,250))
  return r.fulfill({status:201,json:{message:'Simulation'}})
 }
 if(u.pathname==='/auth/v1/token')return r.fulfill({status:401,headers:{'access-control-allow-origin':'*'},json:{error:'invalid'}})
 return r.continue()
})
const snap=async name=>{
 await page.evaluate(()=>document.fonts.ready)
 assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),name+width)
 await page.screenshot({path:'docs/organizer/auth01/preuves/simulation-'+width+'-'+name+'.jpg',fullPage:true,quality:80})
}
const field=k=>page.locator('#'+k)
const next=()=>page.locator('button[type=submit]').click()
await page.goto('http://127.0.0.1:4281/register',{waitUntil:'networkidle'})
for(const [k,v] of Object.entries({family:'Test',given:'Awa',birth:'2000-01-01',phone:'+2250000000000',email:'awa@example.invalid'}))await field(k).fill(v)
await snap('profil');await next()
await field('brand').fill('Festival Démo')
await field('kind').selectOption('company');await field('city').selectOption('Abidjan')
await snap('organisation');await page.getByText('Précédent',{exact:false}).click()
assert.equal(await field('given').inputValue(),'Awa')
await next();await next();await field('password').waitFor();await snap('securite')
const pw=String.fromCharCode(65,97,56,35)+'a'.repeat(4)
await field('password').fill(pw);await field('confirm').fill(pw)
await page.locator('form').evaluate(f=>{f.requestSubmit();f.requestSubmit()})
await page.locator('.or-welcome').waitFor();assert.equal(requests,1);await snap('bienvenue')
await page.goto('http://127.0.0.1:4281/login',{waitUntil:'networkidle'})
await field('ol-email').waitFor();await snap('connexion')
console.log(width,'OK')
await page.close()
}
}finally{await browser.close()}
})().catch(e=>{console.error(e.message.slice(0,200));process.exitCode=1})
