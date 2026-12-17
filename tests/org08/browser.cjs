const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('fs'),dir=fs.mkdtempSync('/dev/shm/o8ui-'),root=process.cwd()+'/looga-dashboard'
const mock=__dirname+'/mock.jsx'
require('esbuild').buildSync({entryPoints:[__dirname+'/lab.jsx'],alias:{'@/lib/supabase/client':mock,'next/link':mock,'next/navigation':mock,'@':root,react:root+'/node_modules/react','react-dom':root+'/node_modules/react-dom'},bundle:true,jsx:'automatic',outfile:dir+'/lab.js',define:{'process.env.NODE_ENV':'"production"','process.env.NEXT_PUBLIC_SUPABASE_URL':'"https://qkmfnrwqjmecpkgbjfjk.supabase.co"'}})
const styles=process.env.BO_CSS
const css=fs.readdirSync(styles).filter(f=>f.endsWith('.css')).map(f=>fs.readFileSync(styles+'/'+f)).join('')
;(async()=>{
 const b=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox']})
 try{for(const width of [390,768,1440]){
 const p=await b.newPage({viewport:{width,height:900},locale:'fr-FR'})
 p.setDefaultTimeout(4600)
 p.on('pageerror',e=>console.error(e.message))
 await p.route('**/*',r=>{
  const path=new URL(r.request().url()).pathname
  if(path==='/lab.js')return r.fulfill({path:dir+'/lab.js'})
  if(r.request().resourceType()!=='document')return r.abort()
  return r.fulfill({contentType:'text/html',body:'<meta charset="utf-8"><style>'+(path==='/admin'?css:'body{background:#f4f3ef;margin:14px;font-family:sans-serif}button{border:0;background:none}h2,h3,p{margin:0}'+fs.readFileSync(dir+'/lab.css'))+'</style><center>ORG08 · Simulation locale</center><main id="lab"></main><script src="/lab.js"></script>'})
 })
 const shot=async name=>{await p.waitForTimeout(300);if(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth))console.log(await p.evaluate(()=>Array.from(document.querySelectorAll("*")).filter(e=>e.getBoundingClientRect().right>innerWidth).map(e=>e.tagName+"."+e.className).slice(0,5)));assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),name+width);await p.screenshot({path:'docs/organizer/org08/preuves/'+name+width+'.png',fullPage:true});console.log(name,width)}
 const go=async path=>{await p.goto('http://localhost/'+path);await p.locator('#lab button').first().waitFor()}
 await go('inbox');await p.locator('article').first().waitFor();await shot('centre')
 await p.locator('#dash-notifications-trigger').click();await shot('cloche');await p.keyboard.press('Escape')
 await p.getByText('Archives',{exact:true}).first().click();await p.getByText('Restaurer').first().waitFor();await shot('archives')
 await p.getByText('Restaurer').first().click();await p.waitForTimeout(320)
 await p.getByText('Toutes',{exact:true}).first().click()
 await p.getByRole('searchbox').fill('vente');await p.waitForTimeout(420);assert.equal(await p.locator('.o8-page article').count(),1)
 await p.evaluate(()=>window.notify());await p.locator('.o8-float aside').waitFor();await shot('alerte')
 await go('empty');await p.getByText('Vous êtes à jour !').first().waitFor();await shot('vide')
 await go('preferences');await p.getByRole('switch').first().click();await shot('preferences')
 await go('agent');await shot('agent');assert.equal(await p.locator('.o8-page option[value=finance]').count(),0)
 await go('admin');await p.getByLabel('Titre').fill('Maintenance planifiée');await p.getByLabel('Message public').fill('Le service de démonstration sera en maintenance mardi.');await p.getByText('Festival Démo').first().click();await shot('communications')
 await p.close()
 }}finally{await b.close()}
})()
