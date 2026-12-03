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
 try{
  for(const mode of ['mobile','desktop'])for(const route of ['/','/events','/account','/settings']){
   try{
   const run=await lighthouse('http://127.0.0.1:3100'+route,{port:chrome.port,output:['json','html'],logLevel:'error',onlyCategories:['performance','accessibility'],...(mode==='desktop'?{formFactor:'desktop'}:{})},mode==='desktop'?desktop:undefined)
   const l=run.lhr,a=l.audits
   const row={mode,route,performance:l.categories.performance.score*100,accessibility:l.categories.accessibility.score*100,lcp:a['largest-contentful-paint'].numericValue,cls:a['cumulative-layout-shift'].numericValue,tbt:a['total-blocking-time'].numericValue,finalUrl:l.finalDisplayedUrl,runtimeError:l.runtimeError??null}
   rows.push(row)
   const name=mode+'-'+(route==='/'?'dashboard':route.slice(1))
   fs.writeFileSync(path.join(out,name+'.json'),run.report[0]);fs.writeFileSync(path.join(out,name+'.html'),run.report[1])
   console.log('LIGHTHOUSE_RESULT '+JSON.stringify(row))
   console.log('LIGHTHOUSE_ACCESSIBILITY '+JSON.stringify({mode,route,failed:l.categories.accessibility.auditRefs.map(ref=>a[ref.id]).filter(x=>x&&x.score!==null&&x.score<1).map(x=>({id:x.id,score:x.score,title:x.title,details:x.details})),manual:l.categories.accessibility.auditRefs.map(ref=>a[ref.id]).filter(x=>x?.scoreDisplayMode==='manual').map(x=>x.id)}))
   }catch(error){const failure={mode,route,runtimeError:String(error)};rows.push(failure);console.error('LIGHTHOUSE_ERROR '+JSON.stringify(failure))}
  }
 }finally{await chrome.kill();fs.writeFileSync(path.join(out,'summary.json'),JSON.stringify(rows,null,2))}
 assert.equal(rows.length,8)
 assert.ok(rows.every(r=>!r.runtimeError&&new URL(r.finalUrl).pathname===r.route&&r.performance>=90&&r.accessibility>=95&&r.lcp<=2500&&r.cls<=0.1),JSON.stringify(rows))
}
main().catch(e=>{console.error(e);process.exitCode=1})
