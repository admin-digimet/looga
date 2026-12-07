const assert=require('node:assert/strict')
const fs=require('node:fs')
const path=require('node:path')
const {chromium}=require('playwright')
const axe=require.resolve('axe-core/axe.min.js')
;(async()=>{
 const browser=await chromium.launch({headless:true})
 const out=process.env.CC_OUTPUT||'cc-output';fs.mkdirSync(out,{recursive:true})
 try{
  for(const width of [320,360,390,767,768,820,1024,1280,1440,1536,1649,1920]){
   const page=await browser.newPage({viewport:{width,height:900}})
   const unexpected=[]
   await page.route('**/*',async r=>{const u=new URL(r.request().url());if(u.origin!=='http://127.0.0.1:3100'||u.pathname.startsWith('/api/')){unexpected.push(u.pathname);await r.abort()}else await r.continue()})
   const response=await page.goto('http://127.0.0.1:3100/command-center-preview',{waitUntil:'networkidle'})
   assert.equal(response.status(),200)
   await page.getByRole('heading',{name:'Command Center hybride'}).waitFor()
   assert.equal(await page.locator('.cc-preview').locator('form,input,button,a').count(),0)
   assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true)
   await page.addScriptTag({path:axe})
   const result=await page.evaluate(async()=>await window.axe.run())
   assert.deepEqual(result.violations.map(v=>v.id),[])
   assert.deepEqual(unexpected,[])
   await page.screenshot({path:path.join(out,width+'.png'),fullPage:true})
   await page.close()
   console.log('PASS shell, accessibility, no transport and no overflow: '+width+'px')
  }
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
