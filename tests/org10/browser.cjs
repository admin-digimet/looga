// Synthetic Chromium recipe. ORG10_TOOLS contains esbuild and playwright-core.
const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),assert=require('node:assert/strict')
const root=process.cwd(),tools=process.env.ORG10_TOOLS||path.join(os.tmpdir(),'looga-org09-tools')
const {build}=require(path.join(tools,'node_modules/esbuild'))
const {chromium}=require(path.join(tools,'node_modules/playwright-core'))
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'looga-org10-browser-'))
const shots=process.env.ORG10_SCREENSHOTS||path.join(root,'docs/organizer/org10/preuves')
fs.mkdirSync(shots,{recursive:true})
async function main(){
  await build({absWorkingDir:root,entryPoints:[path.join(root,'tests/org10/lab.tsx')],bundle:true,jsx:'automatic',outfile:path.join(dir,'lab.js'),
    tsconfig:path.join(root,'looga-dashboard/tsconfig.json'),plugins:[{name:'synthetic-adapters',setup(b){
      b.onResolve({filter:/^(next\/navigation|@\/lib\/store\/authStore|@\/hooks\/usePurchase|@\/lib\/api\/advanced-ticketing)$/},
        ()=>({path:path.join(root,'tests/org10/mock.ts')}))
    }}],alias:{'@looga/event-ui':path.join(root,'packages/event-ui/index.ts'),react:path.join(root,'looga-dashboard/node_modules/react'),
      'react-dom':path.join(root,'looga-dashboard/node_modules/react-dom')},define:{'process.env.NODE_ENV':'"production"'}})
  const cssDir=path.join(root,'looga-dashboard/.next/static/css')
  const dashboardCss=fs.readdirSync(cssDir).filter(f=>f.endsWith('.css')).map(f=>fs.readFileSync(path.join(cssDir,f),'utf8')).join('\n')
  const webCssDir=path.join(root,'looga-webapp/.next/static/css')
  const webCss=fs.readdirSync(webCssDir).filter(f=>f.endsWith('.css')).map(f=>fs.readFileSync(path.join(webCssDir,f),'utf8')).join('\n')
  const studioCss=fs.readFileSync(path.join(root,'looga-dashboard/app/(dashboard)/events/new/event-studio.css'),'utf8')
  const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe',args:['--no-sandbox']})
  try{
    for(const width of [320,390,768,1440]){
      const page=await browser.newPage({viewport:{width,height:900},locale:'fr-FR'})
      const errors=[];page.on('pageerror',e=>errors.push(e.message))
      await page.route('**/*',async route=>{
        const name=new URL(route.request().url()).pathname.slice(1)
        if(name==='lab.js'||name==='lab.css')return route.fulfill({path:path.join(dir,name)})
        if(route.request().resourceType()!=='document')return route.abort()
        const web=new URL(route.request().url()).searchParams.get('view')==='webapp'
        return route.fulfill({contentType:'text/html',body:'<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>'+(web?webCss+'\nbody{background:#160b23;min-height:100vh}':dashboardCss+'\n'+studioCss)+'</style><link rel="stylesheet" href="/lab.css"><div id="root"></div><script src="/lab.js"></script>'})
      })
      await page.goto('http://localhost/?view=organizer')
      await page.getByRole('button',{name:'+ Parking'}).click()
      await page.getByRole('button',{name:'Ajouter un avantage'}).click()
      await page.getByLabel('Avantage 2').fill('Cadeau')
      await page.getByLabel('Descendre').first().click()
      assert.equal(await page.getByLabel('Avantage 1').inputValue(),'Cadeau')
      await page.getByLabel('Type d’accès').selectOption('full')
      await page.getByText('Accès enregistré en préparation.',{exact:false}).waitFor()
      assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'Organizer overflow '+width)
      await page.screenshot({path:path.join(shots,'organizer-'+width+'.png'),fullPage:true})
      await page.goto('http://localhost/?view=webapp')
      await page.getByRole('button',{name:'Ajouter un billet Standard'}).click()
      await page.getByRole('button',{name:'Vérifier le panier'}).click()
      await page.getByText('10 200 FCFA',{exact:false}).first().waitFor()
      await page.getByRole('checkbox').check()
      await page.getByRole('button',{name:'Simuler la réservation'}).click()
      await page.getByText('Aucune place réelle', {exact:false}).waitFor()
      assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'Webapp overflow '+width)
      await page.screenshot({path:path.join(shots,'webapp-'+width+'.png')})
      await page.getByRole('button',{name:'Confirmer la simulation'}).click()
      await page.getByText('Confirmation simulée').waitFor()
      assert.deepEqual(errors,[])
      console.log('ORG10 Chromium '+width+' px : éditeur et panier synthétiques OK')
      await page.close()
    }
  }finally{await browser.close()}
}
main().catch(e=>{console.error(e);process.exitCode=1})
