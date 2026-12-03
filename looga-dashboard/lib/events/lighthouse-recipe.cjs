// Production laboratory measurements; not field INP or real Supabase latency.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),{pathToFileURL}=require('node:url')
async function main(){
 const deps=process.env.LIGHTHOUSE_DEPS,out=process.env.RECIPE_OUTPUT||'recipe-output'
 fs.mkdirSync(out,{recursive:true})
 const {default:lighthouse}=await import(pathToFileURL(path.join(deps,'lighthouse/core/index.js')).href)
 const {launch}=await import(pathToFileURL(path.join(deps,'chrome-launcher/dist/index.js')).href)
 const {default:desktop}=await import(pathToFileURL(path.join(deps,'lighthouse/core/config/desktop-config.js')).href)
 const chrome=await launch({chromeFlags:['--headless','--no-sandbox','--disable-dev-shm-usage']})
 const rows=[]
 console.log('LIGHTHOUSE_ENV '+JSON.stringify({node:process.version,platform:process.platform,arch:process.arch,cpus:require('node:os').cpus().length,model:require('node:os').cpus()[0]?.model,totalMemory:require('node:os').totalmem()}))
 try{
  for(const mode of ['mobile','desktop'])for(const route of ['/','/events','/account','/settings'])for(let attempt=1;attempt<=(mode==='mobile'?3:1);attempt++){
   try{
   const run=await lighthouse('http://127.0.0.1:3100'+route,{port:chrome.port,output:['json','html'],logLevel:'error',onlyCategories:['performance','accessibility'],...(mode==='desktop'?{formFactor:'desktop'}:{})},mode==='desktop'?desktop:undefined)
   const l=run.lhr,a=l.audits
   const row={mode,route,attempt,performance:l.categories.performance.score*100,accessibility:l.categories.accessibility.score*100,lcp:a['largest-contentful-paint'].numericValue,cls:a['cumulative-layout-shift'].numericValue,tbt:a['total-blocking-time'].numericValue,finalUrl:l.finalDisplayedUrl,runtimeError:l.runtimeError??null}
   rows.push(row)
   const name=mode+'-'+(route==='/'?'dashboard':route.slice(1))+'-'+attempt
   fs.writeFileSync(path.join(out,name+'.json'),run.report[0]);fs.writeFileSync(path.join(out,name+'.html'),run.report[1])
   console.log('LIGHTHOUSE_RESULT '+JSON.stringify(row))
   console.log('LIGHTHOUSE_CONFIG '+JSON.stringify({mode,route,attempt,throttling:l.configSettings.throttling,throttlingMethod:l.configSettings.throttlingMethod,screenEmulation:l.configSettings.screenEmulation,benchmarkIndex:l.environment?.benchmarkIndex,hostUserAgent:l.environment?.hostUserAgent}))
   const ids=Object.keys(a).filter(id=>/lcp|largest-contentful-paint|render-blocking|unused-javascript|unused-css|mainthread|bootup-time|long-tasks|font-display|network-requests|critical-request|server-response|resource-summary|document-latency|third-part|total-byte-weight/.test(id))
   console.log('LIGHTHOUSE_DIAGNOSTICS '+JSON.stringify({mode,route,attempt,audits:ids.map(id=>({id,score:a[id].score,numericValue:a[id].numericValue,displayValue:a[id].displayValue,details:a[id].details}))}))
   console.log('LIGHTHOUSE_ACCESSIBILITY '+JSON.stringify({mode,route,attempt,failed:l.categories.accessibility.auditRefs.map(ref=>a[ref.id]).filter(x=>x&&x.score!==null&&x.score<1).map(x=>({id:x.id,score:x.score,title:x.title,details:x.details})),manual:l.categories.accessibility.auditRefs.map(ref=>a[ref.id]).filter(x=>x?.scoreDisplayMode==='manual').map(x=>x.id)}))
   }catch(error){const failure={mode,route,attempt,runtimeError:String(error)};rows.push(failure);console.error('LIGHTHOUSE_ERROR '+JSON.stringify(failure))}
  }
 }finally{await chrome.kill();fs.writeFileSync(path.join(out,'summary.json'),JSON.stringify(rows,null,2))}
 assert.equal(rows.length,16)
 const median=values=>values.sort((a,b)=>a-b)[Math.floor(values.length/2)]
 const groups=[]
 for(const mode of ['mobile','desktop'])for(const route of ['/','/events','/account','/settings']){
  const group=rows.filter(r=>r.mode===mode&&r.route===route)
  const valid=group.every(r=>!r.runtimeError&&new URL(r.finalUrl).pathname===route)
  const summary={mode,route,runs:group.length,valid,...Object.fromEntries(['performance','accessibility','lcp','cls','tbt'].map(k=>[k,valid?median(group.map(r=>r[k])):null]))}
  groups.push(summary)
  console.log('LIGHTHOUSE_MEDIAN '+JSON.stringify(summary))
 }
 fs.writeFileSync(path.join(out,'medians.json'),JSON.stringify(groups,null,2))
 assert.ok(groups.every(r=>r.valid&&r.performance>=90&&r.accessibility>=95&&r.lcp<=2500&&r.cls<=0.1),JSON.stringify(groups))
}
main().catch(e=>{console.error(e);process.exitCode=1})
