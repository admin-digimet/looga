const {chromium}=require('playwright')
const axe=require('axe-core')
const assert=require('node:assert/strict')
const fs=require('node:fs')
const path=require('node:path')
const origin='http://127.0.0.1:3100'
const output=process.env.TEAM_OUTPUT
const dimensions=[[320,568],[360,640],[375,667],[390,667],[390,844],[393,852],[414,896],[430,932],[667,375],[844,390],[640,960],[768,1024],[820,1180],[1024,768],[1280,720],[1366,768],[1440,900],[1536,864],[1920,1080],[2560,1440]]
async function main(){
 assert.ok(output,'TEAM_OUTPUT required')
 fs.mkdirSync(output,{recursive:true})
 const browser=await chromium.launch({headless:true})
 const matrix=[],unexpected=[],errors=[]
 try{
  const context=await browser.newContext()
  await context.route('**/*',async route=>{
   const u=new URL(route.request().url())
   const allowed=u.origin===origin&&(u.pathname==='/team-preview'||u.pathname.startsWith('/_next/')||u.pathname.startsWith('/fonts/organizer/')||u.pathname==='/favicon.ico')
   if(!allowed){unexpected.push(u.origin+u.pathname);return route.abort()}
   return route.continue()
  })
  const page=await context.newPage()
  page.on('pageerror',e=>errors.push(e.message))
  for(const [width,height] of dimensions){
   await page.setViewportSize({width,height})
   const response=await page.goto(origin+'/team-preview',{waitUntil:'load'})
   assert.equal(response.status(),200)
   const cacheControl=response.headers()['cache-control']||'' // strict aggregate in final CI step
   assert.equal(response.headers()['x-robots-tag'],'noindex, nofollow')
   await page.locator('h1').waitFor()
   assert.equal(await page.locator('h1').innerText(),'Mon équipe')
   assert.equal(await page.locator('.team-preview-logo').count(),1)
   assert.equal(await page.locator('.team-preview button,.team-preview input,.team-preview form').count(),0)
   await page.evaluate(()=>document.fonts.ready)
   const geometry=await page.evaluate(()=>({width:document.documentElement.scrollWidth,viewport:innerWidth,heading:document.querySelector('h1').getBoundingClientRect().toJSON(),logo:document.querySelector('.team-preview-logo').getBoundingClientRect().toJSON()}))
   assert.ok(geometry.width<=width+1,JSON.stringify(geometry))
   for(const box of [geometry.heading,geometry.logo])assert.ok(box.left>=-1&&box.right<=width+1&&box.width>0,JSON.stringify(geometry))
   await page.addScriptTag({content:axe.source})
   const audit=await page.evaluate(async()=>{const r=await window.axe.run();return r.violations.map(v=>({id:v.id,impact:v.impact}))})
   assert.deepEqual(audit,[],width+'x'+height)
   await page.screenshot({path:path.join(output,'T0201-'+width+'x'+height+'.png'),fullPage:true})
   matrix.push({width,height,geometry,axe:audit,cacheControl,pass:true})
  }
  assert.deepEqual(unexpected,[])
  assert.deepEqual(errors,[])
 }finally{
  fs.writeFileSync(path.join(output,'matrix.json'),JSON.stringify({dimensions:matrix,unexpected,errors},null,2))
  await browser.close()
 }
}
main().catch(e=>{console.error(e);process.exitCode=1})
