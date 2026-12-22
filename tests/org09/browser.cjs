// Chromium recipe using the real Organizer form and synthetic API/Storage.
// ORG09_TOOLS points to an npm prefix containing esbuild and playwright-core.
const fs=require('node:fs'),path=require('node:path'),os=require('node:os')
const {execFileSync}=require('node:child_process'),assert=require('node:assert/strict')
const root=process.cwd(),tools=process.env.ORG09_TOOLS||path.join(os.tmpdir(),'looga-org09-tools')
const {build}=require(path.join(tools,'node_modules/esbuild'))
const {chromium}=require(path.join(tools,'node_modules/playwright-core'))
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'looga-org09-browser-'))
const mock=path.join(root,'tests/org09/mock.jsx'),compress=path.join(root,'tests/org09/compression.jsx')
const ref='a4e53a7daf6cd7194d4f515544f3ae87ef174e24'
async function bundle(before){
  const name=before?'before':'after'
  const plugins=[{name:'org09-adapters',setup(b){
    b.onResolve({filter:/^(next\/navigation|next\/link|@\/lib\/supabase\/client)$/},()=>({path:mock}))
    b.onResolve({filter:/^browser-image-compression$/},()=>({path:compress}))
    if(before)b.onLoad({filter:/\.(tsx?|css)$/},args=>{
      const rel=path.relative(root,args.path).split(path.sep).join('/')
      if(!/^(looga-dashboard\/components\/events\/|packages\/event-ui\/)/.test(rel))return
      const contents=execFileSync('git',['show',ref+':'+rel],{encoding:'utf8',stdio:['ignore','pipe','ignore']})
      return {contents,loader:rel.endsWith('.css')?'css':rel.endsWith('.tsx')?'tsx':'ts',resolveDir:path.dirname(args.path)}
    })
  }}]
  await build({absWorkingDir:root,entryPoints:[path.join(root,'tests/org09/lab.jsx')],bundle:true,jsx:'automatic',outfile:path.join(dir,name+'.js'),
    tsconfig:path.join(root,'looga-dashboard/tsconfig.json'),plugins,
    alias:{'@looga/event-ui':path.join(root,'packages/event-ui/index.ts'),'@':path.join(root,'looga-dashboard'),
      react:path.join(root,'looga-dashboard/node_modules/react'),'react-dom':path.join(root,'looga-dashboard/node_modules/react-dom')},
    loader:{'.png':'dataurl','.svg':'dataurl','.woff2':'dataurl'},define:{'process.env.NODE_ENV':'"production"'}})
}
const bundles=(async()=>{await bundle(true);await bundle(false)})()
const cssDir=path.join(root,'looga-dashboard/.next/static/css')
const css=fs.readdirSync(cssDir).filter(f=>f.endsWith('.css')).map(f=>fs.readFileSync(path.join(cssDir,f),'utf8')).join('\n')
const studioCss=fs.readFileSync(path.join(root,'looga-dashboard/app/(dashboard)/events/new/event-studio.css'),'utf8')
const baselineStudioCss=execFileSync('git',['show',ref+':looga-dashboard/app/(dashboard)/events/new/event-studio.css'],{encoding:'utf8'})
const shots=process.env.ORG09_SCREENSHOTS||path.join(root,'docs/organizer/org09/preuves')
fs.mkdirSync(shots,{recursive:true})
const png=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZ0AAAAASUVORK5CYII=','base64')
const image={name:'synthetic.png',mimeType:'image/png',buffer:png}
;(async()=>{
  await bundles
  const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||
    'C:/Program Files/Google/Chrome/Application/chrome.exe',args:['--no-sandbox']})
  try{
    for(const width of [320,390,768,1440]){
      const page=await browser.newPage({viewport:{width,height:900},locale:'fr-FR'})
      const errors=[];page.on('pageerror',e=>{errors.push(e.message);console.error('Chromium:',e.message)})
      await page.route('**/*',async route=>{
        const u=new URL(route.request().url()), file=u.pathname.slice(1)
        if(/^(before|after)\.(js|css)$/.test(file))return route.fulfill({path:path.join(dir,file)})
        if(route.request().resourceType()!=='document')return route.abort()
        const mode=u.pathname.includes('before')?'before':'after'
        return route.fulfill({contentType:'text/html',body:'<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>'+css+'</style><link rel="stylesheet" href="/'+mode+'.css"><style>'+(mode==='before'?baselineStudioCss:studioCss)+'</style><main class="pro-event-studio"><div id="lab"></div></main><script src="/'+mode+'.js"></script>'})
      })
      for(const mode of ['before','after']){
        await page.goto('http://localhost/'+mode)
        await page.locator('#studio-media').scrollIntoViewIfNeeded()
        const layout=await page.evaluate(()=>({width:document.documentElement.scrollWidth,viewport:innerWidth,
          nodes:[...document.querySelectorAll('*')].filter(e=>e.getBoundingClientRect().right>innerWidth+1)
            .slice(0,8).map(e=>e.tagName+'.'+String(e.className).slice(0,60))}))
        if(layout.width>width)console.log('Layout',mode,width,layout)
        if(mode==='after')assert(layout.width<=width,'Overflow '+mode+' '+width)
        await page.screenshot({path:path.join(shots,(mode==='before'?'avant':'apres')+'-'+width+'.png')})
        await page.evaluate(()=>localStorage.clear())
      }
      await page.locator('[name=title]').fill('Festival synthétique')
      await page.locator('[name=description]').fill('Description synthétique')
      for(const [name,value] of Object.entries({event_date:'2030-06-10',event_time:'22:00',end_date:'2030-06-12',end_time:'04:00',location_name:'Salle synthétique'}))
        await page.locator('[name='+name+']').fill(value)
      await page.locator('#studio-tickets input[placeholder=Standard]').fill('Standard')
      await page.getByLabel('Sélectionner l’image principale').setInputFiles(image)
      await page.getByLabel('Sélectionner des photos supplémentaires').setInputFiles([image,image])
      await page.getByRole('button',{name:'+ Ajouter un profil'}).click()
      await page.locator('#studio-lineup input[maxlength="100"]').first().fill('Artiste test')
      await page.getByRole('button',{name:'+ Ajouter une activité'}).click()
      await page.locator('#studio-program input').first().fill('Concert test')
      await page.locator('#studio-program input[type=time]').first().fill('23:00')
      await page.getByRole('button',{name:'Publier maintenant'}).click()
      await page.waitForFunction(()=>window.__navigated)
      const data=await page.evaluate(()=>({requests:window.__requests,uploads:window.__uploads,navigation:window.__navigated}))
      const post=data.requests.find(r=>r.method==='POST'),patch=data.requests.find(r=>r.method==='PATCH')
      assert.equal(post.body.status,'draft');assert(post.body.creation_id)
      assert.equal(patch.body.status,'published');assert.equal(patch.body.studio_content.gallery.length,2)
      assert.equal(patch.body.studio_content.artists[0].name,'Artiste test')
      assert.equal(patch.body.studio_content.activities[0].name,'Concert test')
      assert.equal(data.uploads.length,3);assert(!JSON.stringify(patch.body.studio_content).includes('blob:'))
      assert.equal(errors.length,0,errors.join('; '))
      await page.goto('http://localhost/after?edit=1')
      await page.locator('#studio-lineup input[maxlength="100"]').first().fill('Profil modifié')
      await page.locator('#studio-publication').getByRole('button',{name:'Enregistrer les modifications'}).click()
      await page.waitForFunction(()=>window.__navigated)
      const edit=await page.evaluate(()=>window.__requests.find(r=>r.method==='PATCH'))
      assert.equal(edit.body.studio_content.artists[0].name,'Profil modifié')
      if(width===390){
        await page.evaluate(()=>localStorage.clear())
        await page.goto('http://localhost/after')
        await page.locator('[name=title]').fill('Brouillon secret')
        for(const [name,value] of Object.entries({event_date:'2030-06-10',event_time:'22:00',location_name:'Salle privée'}))
          await page.locator('[name='+name+']').fill(value)
        await page.getByRole('switch',{name:'Lieu secret'}).check()
        await page.locator('#studio-tickets input[placeholder=Standard]').fill('Standard')
        await page.getByLabel('Sélectionner l’image principale').setInputFiles(image)
        await page.evaluate(()=>window.__failPatch=true)
        await page.getByRole('button',{name:'Enregistrer en brouillon'}).click()
        try{await page.getByText('Erreur simulée.').waitFor({timeout:8000})}catch(e){
          console.error('ORG09 retry diagnostic',await page.evaluate(()=>({requests:window.__requests?.map(r=>r.method),alerts:[...document.querySelectorAll('[role=alert]')].map(x=>x.textContent)})))
          throw e
        }
        await page.getByRole('button',{name:'Enregistrer en brouillon'}).click()
        await page.waitForFunction(()=>window.__navigated)
        const retry=await page.evaluate(()=>({requests:window.__requests,uploads:window.__uploads}))
        assert.equal(retry.requests.filter(r=>r.method==='POST').length,1)
        assert.equal(retry.requests.filter(r=>r.method==='PATCH').length,2)
        assert.equal(retry.uploads.length,1)
        assert.equal(retry.requests.at(-1).body.is_location_secret,true)
      }
      console.log('ORG09 Chromium '+width+' px: création, publication et modification synthétiques OK')
      await page.close()
    }
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
