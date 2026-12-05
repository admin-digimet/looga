const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path')
const {verifyOrganizerFonts}=require('./organizer-fonts-browser.cjs')
const axe=require.resolve('axe-core/axe.min.js')
;(async()=>{
 const browser=await chromium.launch({headless:true})
 try{
  for(const width of [320,360,390,767,768,820,1024,1280,1440,1536,1649,1920]){
   const page=await browser.newPage({viewport:{width,height:900}})
   try{
    const remote=[]
    await page.route('**/*',async route=>{
     const url=new URL(route.request().url())
     if(url.protocol.startsWith('http')&&url.origin!=='http://127.0.0.1:3100'){remote.push(url.origin);await route.abort();return}
     await route.continue()
    })
    const response=await page.goto('http://127.0.0.1:3100/register-preview')
    assert.equal(response.status(),200)
    await page.getByRole('heading',{name:'Rejoins Looga.',exact:true}).waitFor()
    await page.evaluate(()=>document.fonts.ready)
    await verifyOrganizerFonts(page)
    assert.equal(await page.locator('.or-brand-promises').isVisible(),width>=768)
    assert.equal(await page.locator('.or-origin').isVisible(),width>=768)
    assert.equal(await page.locator('.or-brand-footer').isVisible(),width>=768)
    assert.deepEqual(await page.locator('.or-steps li').allTextContents(),['1Profil','2Organisation','3Sécurité'])
    assert.equal(await page.locator('.or-steps li[aria-current=step]').innerText(),'1\nProfil')
    assert.equal(await page.getByRole('button',{name:'Continuer'}).isDisabled(),true)
    assert.equal(await page.getByRole('link',{name:'Se connecter'}).getAttribute('href'),'/login')
    assert.equal(await page.locator('form,input').count(),0)
    const geometry=await page.locator('.or-slogan').evaluate(el=>{
     const b=el.getBoundingClientRect(),words=[]
     const walker=document.createTreeWalker(el,NodeFilter.SHOW_TEXT)
     for(let node=walker.nextNode();node;node=walker.nextNode())for(const m of node.textContent.matchAll(/\S+/gu)){
      const range=document.createRange();range.setStart(node,m.index);range.setEnd(node,m.index+m[0].length)
      const rects=[...range.getClientRects()].filter(r=>r.width>0&&r.height>0)
      words.push({word:m[0],lines:rects.length,inside:rects.every(r=>r.left>=b.left-1&&r.right<=b.right+1),top:Math.round(rects[0]?.top??0)})
     }
     const panel=document.querySelector('.or-brand').getBoundingClientRect(),main=document.querySelector('.or-main').getBoundingClientRect()
     return {words,lines:new Set(words.map(w=>w.top)).size,panelWidth:b.width,overflow:document.documentElement.scrollWidth>innerWidth,layout:main.top>=panel.bottom-1?'stack':'split'}
    })
    assert.equal(geometry.overflow,false,JSON.stringify(geometry))
    assert.equal(geometry.layout,width<768?'stack':'split')
    assert.deepEqual(geometry.words.map(w=>w.word),['ABIDJAN','BOUGE.','FAIS-LA','VIBRER.'])
    assert.ok(geometry.words.every(w=>w.lines===1&&w.inside),'Slogan word split or overflow: '+JSON.stringify(geometry))
    if(geometry.panelWidth>400)assert.equal(geometry.lines,2,JSON.stringify(geometry))
    else assert.ok(geometry.lines<=4,JSON.stringify(geometry))
    await page.addScriptTag({path:axe})
    const result=await page.evaluate(()=>window.axe.run())
    assert.deepEqual(result.violations.map(v=>({id:v.id,nodes:v.nodes.map(n=>({target:n.target,summary:n.failureSummary}))})),[])
    assert.deepEqual(remote,[])
    if(process.env.REGISTER_OUTPUT){fs.mkdirSync(process.env.REGISTER_OUTPUT,{recursive:true});await page.screenshot({path:path.join(process.env.REGISTER_OUTPUT,'register-'+width+'.png'),fullPage:true})}
    console.log('PASS register shell Chromium + axe: '+width+'px, '+geometry.layout+', '+geometry.lines+' slogan lines')
   }finally{await page.close()}
  }
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
