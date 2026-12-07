// I01.10.04.02: controlled CSS delivery experiment, isolated CI only.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict')
const out=process.env.CSS_AB_OUTPUT
const origin='http://127.0.0.1:3100'
const routes=['/','/events','/account','/settings','/wallet-preview/lab','/wallet-preview/lab?tab=transactions','/wallet-preview/lab?tab=payouts','/wallet-preview/lab?tab=accounts','/wallet-preview/lab?tab=documents']
const widths=[390,1440]
const median=xs=>xs.sort((a,b)=>a-b)[Math.floor(xs.length/2)]
const readJson=p=>JSON.parse(fs.readFileSync(p,'utf8'))
const name=(route,width)=>routes.indexOf(route)+'-'+width
async function capture(phase){
 assert.ok(['baseline','candidate'].includes(phase));assert.equal(process.env.CI,'true');assert.ok(out)
 const {chromium}=require('playwright')
 const browser=await chromium.launch({headless:true}),rows=[]
 const folder=path.join(out,phase+'-visual');fs.mkdirSync(folder,{recursive:true})
 try{
  for(const width of widths)for(const route of routes){
   const page=await browser.newPage({viewport:{width,height:900},deviceScaleFactor:1,reducedMotion:'reduce'})
   const errors=[],forbidden=[]
   page.on('pageerror',e=>errors.push(e.message))
   await page.route('**/*',async r=>{
    const u=new URL(r.request().url())
    if(u.protocol.startsWith('http')&&(u.origin!==origin||/^\/(?:api|payment)(?:\/|$)/.test(u.pathname))){forbidden.push(u.href);return r.abort()}
    return r.continue()
   })
   try{
    const response=await page.goto(origin+route,{waitUntil:'networkidle'})
    assert.equal(response.status(),200,route);assert.equal(new URL(page.url()).pathname+new URL(page.url()).search,route)
    await page.locator('main h1').first().waitFor()
    await page.evaluate(()=>document.fonts.ready)
    const snapshot=await page.evaluate(()=>{
     const props=['display','position','color','backgroundColor','fontFamily','fontWeight','fontSize','lineHeight','letterSpacing','borderRadius','paddingTop','paddingRight','paddingBottom','paddingLeft','marginTop','marginBottom','gap','textAlign']
     const selectors=['html','body','.looga-pro-sidebar','.looga-pro-content','main h1','main h2','main button','main a','main input']
     const rows=[]
     for(const selector of selectors){
      for(const [index,node] of [...document.querySelectorAll(selector)].entries()){
       const r=node.getBoundingClientRect(),s=getComputedStyle(node)
       if(!r.width||!r.height||s.visibility==='hidden')continue
       rows.push({selector,index,style:Object.fromEntries(props.map(p=>[p,s[p]])),width:r.width,height:selector==='html'||selector==='body'||selector==='.looga-pro-content'?null:r.height})
      }
     }
     const resources=performance.getEntriesByType('resource')
     return {nodes:rows,overflow:document.documentElement.scrollWidth>innerWidth,links:[...document.querySelectorAll('link[rel=stylesheet]')].length,inlineStyles:[...document.querySelectorAll('style')].map(x=>x.textContent.length).reduce((a,b)=>a+b,0),stylesheets:resources.filter(x=>/\.css(?:\?|$)/.test(x.name)).map(x=>({name:x.name,transferSize:x.transferSize,decodedBodySize:x.decodedBodySize})),fonts:resources.filter(x=>/\.woff2(?:\?|$)/.test(x.name)).map(x=>({name:x.name,transferSize:x.transferSize}))}
    })
    assert.ok(snapshot.nodes.some(n=>n.selector==='main h1'),route)
    assert.equal(snapshot.overflow,false,route+' '+width)
    if(phase==='candidate'&&route.startsWith('/wallet-preview/lab')){
     const inline=await page.locator('style').allTextContents()
     assert.doesNotMatch(inline.join('\n'),/\.looga-wallet\s+\.wallet-withdrawal\s*\{|\.looga-wallet\s+\.wallet-journal-day\s*\{|\.looga-wallet\s+\.wallet-payout-card\s*\{|\.looga-wallet\s+\.wallet-analysis-ring\s*\{/,'Deferred financial CSS must not enter initial inline styles')
    }
    await page.addScriptTag({path:require.resolve('axe-core/axe.min.js')})
    const violations=await page.evaluate(async()=>{const result=await window.axe.run();return result.violations.map(v=>({id:v.id,impact:v.impact}))})
    assert.deepEqual(errors,[],route);assert.deepEqual(forbidden,[],route)
    rows.push({route,width,...snapshot,violations})
    await page.screenshot({path:path.join(folder,name(route,width)+'.png'),fullPage:true,animations:'disabled'})
    console.log('CSS_AB_CAPTURE '+JSON.stringify({phase,route,width,links:snapshot.links,inlineStyles:snapshot.inlineStyles,cssRequests:snapshot.stylesheets.length,violations}))
   }finally{await page.close()}
  }
 }finally{await browser.close()}
 fs.writeFileSync(path.join(out,phase+'-visual.json'),JSON.stringify(rows,null,2))
}
function network(report){
 const requests=report.audits['network-requests']?.details?.items
 assert.ok(Array.isArray(requests))
 const css=requests.filter(r=>r.resourceType==='Stylesheet'||/\.css(?:\?|$)/.test(r.url))
 const doc=requests.filter(r=>r.resourceType==='Document')
 const font=requests.filter(r=>r.resourceType==='Font'||/\.woff2(?:\?|$)/.test(r.url))
 const total=items=>items.reduce((n,r)=>n+(r.transferSize||0),0)
 return {cssRequests:css.length,cssBytes:total(css),htmlBytes:total(doc),fontBytes:total(font),totalBytes:total(requests),blockingMs:report.audits['render-blocking-resources']?.numericValue??0}
}
function compare(){
 assert.ok(out)
 const a=readJson(path.join(out,'baseline-visual.json')),b=readJson(path.join(out,'candidate-visual.json'))
 assert.equal(a.length,routes.length*widths.length);assert.equal(b.length,a.length)
 const visualDiff=[]
 for(const row of a){
  const other=b.find(x=>x.route===row.route&&x.width===row.width)
  assert.ok(other)
  if(JSON.stringify(row.violations)!==JSON.stringify(other.violations))visualDiff.push({route:row.route,width:row.width,reason:'axe violations changed',baseline:row.violations,candidate:other.violations})
  if(row.nodes.length!==other.nodes.length)visualDiff.push({route:row.route,width:row.width,reason:'visible node count changed'})
  for(const n of row.nodes){
   const m=other.nodes.find(x=>x.selector===n.selector&&x.index===n.index)
   if(!m||JSON.stringify(n.style)!==JSON.stringify(m.style)||Math.abs(n.width-(m?.width??0))>1||(n.height!==null&&Math.abs(n.height-(m?.height??0))>1))visualDiff.push({route:row.route,width:row.width,node:n.selector,index:n.index,baseline:n,candidate:m})
  }
 }
 const reports=Object.fromEntries(['baseline','candidate'].map(phase=>{
  const folder=path.join(out,'events-'+phase)
  const rows=readJson(path.join(folder,'medians.json'))
  assert.equal(rows.length,8)
  assert.ok(rows.every(r=>r.valid&&r.runs===(r.mode==='mobile'?3:1)&&['lcp','performance','accessibility','cls','tbt'].every(k=>Number.isFinite(r[k]))))
  const metrics=rows.map(r=>{
   const routeName=r.route==='/'?'dashboard':r.route.slice(1)
   const measured=Array.from({length:r.runs},(_,i)=>network(readJson(path.join(folder,r.mode+'-'+routeName+'-'+(i+1)+'.json'))))
   return {...r,...Object.fromEntries(Object.keys(measured[0]).map(k=>[k,median(measured.map(v=>v[k]))]))}
  })
  const pass=rows.every(r=>r.performance>=90&&r.accessibility>=95&&r.lcp<=2500&&r.cls<=0.1)
  assert.equal(Number(fs.readFileSync(path.join(out,'events-'+phase+'.exit'),'utf8').trim()),pass?0:1)
  return [phase,metrics]
 }))
 const events=reports.baseline.map(base=>{
  const candidate=reports.candidate.find(r=>r.route===base.route&&r.mode===base.mode)
  assert.ok(candidate)
  return {mode:base.mode,route:base.route,baseline:base,candidate,pass:candidate.performance>=90&&candidate.accessibility>=95&&candidate.lcp<=2500&&candidate.cls<=0.1}
 })
 // Wallet reports produced by the existing unchanged laboratory; add resource comparison.
 const walletDir=path.join(out,'wallet')
 const wallet=routes.slice(4).flatMap((route,i)=>['mobile','desktop'].map(mode=>{
  const tab=['overview','transactions','payouts','accounts','documents'][i]
  const phases=Object.fromEntries(['baseline','candidate'].map(phase=>{
   const rows=Array.from({length:mode==='mobile'?3:1},(_,j)=>network(readJson(path.join(walletDir,[phase,mode,tab,j+1].join('-')+'.json'))))
   return [phase,Object.fromEntries(Object.keys(rows[0]).map(k=>[k,median(rows.map(r=>r[k]))]))]
  }))
  return {mode,tab,...phases}
 }))
 const result={visualParity:visualDiff.length===0,visualDiff,events,wallet}
 fs.writeFileSync(path.join(out,'css-ab-comparison.json'),JSON.stringify(result,null,2))
 for(const r of events)console.log('CSS_AB_EVENTS '+JSON.stringify(r))
 for(const r of wallet)console.log('CSS_AB_WALLET_NETWORK '+JSON.stringify(r))
 console.log('CSS_AB_VISUAL_DIFF '+JSON.stringify({count:visualDiff.length,first:visualDiff.slice(0,3)}))
 assert.equal(visualDiff.length,0,'Computed-style/geometry parity required; inspect evidence')
 assert.ok(events.every(r=>r.pass),'Experimental candidate must meet all unchanged Events thresholds')
}
async function main(){const [action,phase]=process.argv.slice(2);if(action==='capture')await capture(phase);else if(action==='compare')compare();else throw Error('Unknown CSS AB command')}
main().catch(e=>{console.error(e);process.exitCode=1})
