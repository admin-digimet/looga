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
 assert.equal(await page.locator('.pro-dashboard').evaluate(el=>el.scrollWidth<=el.clientWidth+1),true)
 await page.screenshot({path:path.join(out,width+'-dashboard.png'),fullPage:true})
 assert.equal(await page.getByText(/scénarios de test|données fictives|prévisualisation isolée/i).count(),0)
 for(const route of ['/events-preview','/dashboard-preview']){
 const response=await page.goto(origin+route,{waitUntil:'domcontentloaded'})
 assert.equal(response.status(),404,route+' must be retired')
 }
 assert.deepEqual(errors,[])
 report.push({width,status:'passed'})
 }catch(e){report.push({width,status:'failed',error:String(e)});await page.screenshot({path:path.join(out,width+'-failure.png'),fullPage:true}).catch(()=>{})}
 finally{await page.close()}
 }
 }finally{await browser.close();fs.writeFileSync(path.join(out,'report.json'),JSON.stringify(report,null,2))}
 assert.ok(report.every(r=>r.status==='passed'),JSON.stringify(report))
}
main().catch(e=>{console.error(e);process.exitCode=1})
