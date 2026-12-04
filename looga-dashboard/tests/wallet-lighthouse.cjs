// R23.19 — CI-only production laboratory, no modification of the real preview gate.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict')
const {pathToFileURL}=require('node:url')
const tabs=['overview','transactions','payouts','accounts','documents']
const labels=['Vue d’ensemble','Transactions','Reversements','Mes comptes','Mes documents']
const lab='/wallet-preview/lab'
const origin='http://127.0.0.1:3100'
const out=process.env.WALLET_LAB_OUTPUT
function prepare(app){
  assert.equal(process.env.CI,'true')
  assert.ok(process.env.RUNNER_TEMP)
  const base=fs.realpathSync(app),temp=fs.realpathSync(process.env.RUNNER_TEMP)
  assert.ok(base.startsWith(temp+path.sep),'Only disposable runner worktrees may contain the lab route')
  const target=path.join(base,'app/(dashboard)/wallet-preview/lab')
  assert.equal(fs.existsSync(target),false)
  fs.mkdirSync(target,{recursive:true})
  fs.writeFileSync(path.join(target,'page.tsx'),[
    "import WalletShell from '@/components/wallet/WalletShell'",
    "import {resolveWalletTab} from '@/lib/wallet/navigation'",
    "import '../wallet.css'",
    "export const dynamic='force-dynamic'",
    "export const metadata={robots:{index:false,follow:false}}",
    "export default async function Lab({searchParams}:{searchParams:Promise<{tab?:string|string[]}>}){",
    " return <WalletShell active={resolveWalletTab((await searchParams).tab)}/>",
    "}"
  ].join('\n'))
}
const route=tab=>lab+(tab==='overview'?'':'?tab='+tab)
const allowed=url=>{
  const u=new URL(url)
  if(['data:','blob:','about:'].includes(u.protocol))return true
  return u.origin===origin&&!/^\/api(?:\/|$)/.test(u.pathname)&&!/\/payment(?:\/|$)/i.test(u.pathname)
}
async function preflight(phase){
  const {chromium}=require('playwright')
  const browser=await chromium.launch({headless:true})
  const context=await browser.newContext()
  const forbidden=[],errors=[]
  await context.route('**/*',r=>{if(!allowed(r.request().url())){forbidden.push(r.request().url());return r.abort()}return r.continue()})
  try{
    const page=await context.newPage()
    page.on('pageerror',e=>errors.push(e.message))
    await page.goto(origin+'/wallet-preview',{waitUntil:'networkidle'})
    assert.equal(await page.locator('.looga-wallet').count(),0,'Real production preview must remain blocked')
    for(let i=0;i<tabs.length;i++){
      await page.goto(origin+route(tabs[i]),{waitUntil:'networkidle'})
      const wallet=page.locator('.looga-wallet')
      await wallet.getByRole('heading',{level:2,name:labels[i],exact:true}).waitFor()
      assert.equal(await wallet.getByRole('heading',{level:1,name:'Portefeuille',exact:true}).count(),1)
      assert.equal(await wallet.getByTestId('wallet-privacy-toggle').getAttribute('aria-pressed'),'true')
      assert.equal(await wallet.getByTestId('wallet-gross').innerText(),'—')
      assert.equal(await wallet.getByRole('button',{name:'Retirer mes fonds',exact:true}).isDisabled(),true)
      if(phase==='candidate'){
        const scripts=await page.evaluate(()=>performance.getEntriesByType('resource').map(r=>r.name).filter(u=>u.includes('/_next/static/')&&u.endsWith('.js')))
        for(const url of new Set(scripts)){
          assert.equal(allowed(url),true)
          const response=await context.request.get(url)
          assert.ok(response.ok())
          assert.doesNotMatch(await response.text(),/wallet-withdrawal-title|wallet-journal-results|wallet-payout-card|wallet-analysis-ring/,'Rich financial renderer loaded before any data: '+url)
        }
        const styles=await page.evaluate(()=>performance.getEntriesByType('resource').map(r=>r.name).filter(u=>u.includes('/_next/static/')&&u.endsWith('.css')))
        for(const url of new Set(styles)){
          assert.equal(allowed(url),true)
          const response=await context.request.get(url)
          assert.ok(response.ok())
          assert.doesNotMatch(await response.text(),/\.looga-wallet\s+\.wallet-withdrawal\s*\{|\.looga-wallet\s+\.wallet-journal-day\s*\{|\.looga-wallet\s+\.wallet-payout-card\s*\{|\.looga-wallet\s+\.wallet-analysis-ring\s*\{/,'Deferred financial CSS loaded before any data: '+url)
        }
        console.log('WALLET_INITIAL_CHUNKS '+JSON.stringify({tab:tabs[i],scripts,styles}))
      }
    }
    assert.deepEqual(forbidden,[])
    assert.deepEqual(errors,[])
  }finally{await browser.close()}
}
async function measure(phase){
  assert.ok(['baseline','candidate'].includes(phase))
  assert.ok(out)
  fs.mkdirSync(out,{recursive:true})
  await preflight(phase)
  const deps=process.env.LIGHTHOUSE_DEPS
  const {default:lighthouse}=await import(pathToFileURL(path.join(deps,'lighthouse/core/index.js')).href)
  const {launch}=await import(pathToFileURL(path.join(deps,'chrome-launcher/dist/index.js')).href)
  const {default:desktop}=await import(pathToFileURL(path.join(deps,'lighthouse/core/config/desktop-config.js')).href)
  const chrome=await launch({chromeFlags:['--headless','--no-sandbox','--disable-dev-shm-usage']})
  const rows=[]
  try{
    for(const mode of ['mobile','desktop'])for(const tab of tabs)for(let attempt=1;attempt<=(mode==='mobile'?3:1);attempt++){
      const target=origin+route(tab)
      const run=await lighthouse(target,{port:chrome.port,output:['json','html'],logLevel:'error',onlyCategories:['performance','accessibility'],...(mode==='desktop'?{formFactor:'desktop'}:{})},mode==='desktop'?desktop:undefined)
      const l=run.lhr,a=l.audits
      const requests=a['network-requests']?.details?.items
      assert.ok(Array.isArray(requests),'Network evidence required')
      const final=new URL(l.finalDisplayedUrl)
      const requested=new URL(target)
      const row={phase,mode,tab,attempt,valid:!l.runtimeError&&final.origin===requested.origin&&final.pathname===requested.pathname&&final.search===requested.search,
        performance:l.categories.performance.score*100,accessibility:l.categories.accessibility.score*100,lcp:a['largest-contentful-paint'].numericValue,cls:a['cumulative-layout-shift'].numericValue,tbt:a['total-blocking-time'].numericValue,
        forbiddenRequests:requests.filter(r=>!allowed(r.url)).map(r=>r.url),scriptBytes:requests.filter(r=>r.resourceType==='Script').reduce((n,r)=>n+(r.transferSize||0),0)}
      rows.push(row)
      const name=[phase,mode,tab,attempt].join('-')
      fs.writeFileSync(path.join(out,name+'.json'),run.report[0])
      fs.writeFileSync(path.join(out,name+'.html'),run.report[1])
      console.log('WALLET_LIGHTHOUSE_RESULT '+JSON.stringify(row))
      const breakdown=a['lcp-breakdown-insight']?.details?.items||[]
      const blocking=a['render-blocking-insight']?.details?.items||[]
      const scripts=requests.filter(r=>r.resourceType==='Script').map(r=>({url:r.url,bytes:r.transferSize}))
      console.log('WALLET_SCRIPT_DIAGNOSTICS '+JSON.stringify({phase,mode,tab,attempt,scripts}))
      console.log('WALLET_LCP_DIAGNOSTICS '+JSON.stringify({phase,mode,tab,attempt,breakdown,blocking:blocking.map(x=>({url:x.url,totalBytes:x.totalBytes,wastedMs:x.wastedMs}))}))
      assert.equal(row.valid,true)
      assert.deepEqual(row.forbiddenRequests,[])
    }
  }finally{await chrome.kill();fs.writeFileSync(path.join(out,phase+'-rows.json'),JSON.stringify(rows,null,2))}
  assert.equal(rows.length,20)
}
function compare(){
  const all=Object.fromEntries(['baseline','candidate'].map(phase=>[phase,JSON.parse(fs.readFileSync(path.join(out,phase+'-rows.json'),'utf8'))]))
  const median=values=>values.sort((a,b)=>a-b)[Math.floor(values.length/2)]
  const summaries=[]
  for(const mode of ['mobile','desktop'])for(const tab of tabs){
    const summary={mode,tab}
    for(const phase of ['baseline','candidate']){
      const rows=all[phase].filter(r=>r.mode===mode&&r.tab===tab)
      assert.equal(rows.length,mode==='mobile'?3:1)
      assert.ok(rows.every(r=>r.valid&&r.forbiddenRequests.length===0))
      summary[phase]=Object.fromEntries(['performance','accessibility','lcp','cls','tbt','scriptBytes'].map(k=>{assert.ok(rows.every(r=>Number.isFinite(r[k])));return [k,median(rows.map(r=>r[k]))]}))
    }
    const c=summary.candidate
    summary.pass=c.performance>=90&&c.accessibility>=95&&c.lcp<=2500&&c.cls<=.1&&c.tbt<=200
    summary.scriptBytesDelta=c.scriptBytes-summary.baseline.scriptBytes
    summaries.push(summary)
    console.log('WALLET_LIGHTHOUSE_COMPARE '+JSON.stringify(summary))
  }
  fs.writeFileSync(path.join(out,'comparison.json'),JSON.stringify(summaries,null,2))
  assert.ok(summaries.every(s=>s.pass),'Wallet performance thresholds not met: '+JSON.stringify(summaries.filter(s=>!s.pass)))
}
async function main(){
  const [action,arg]=process.argv.slice(2)
  if(action==='prepare')prepare(arg)
  else if(action==='measure')await measure(arg)
  else if(action==='compare')compare()
  else throw Error('Unknown lab action')
}
main().catch(e=>{console.error(e);process.exitCode=1})
