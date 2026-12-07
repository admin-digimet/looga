const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path')
const publicFonts=["/fonts/organizer/dm-sans-5.3.0-latin-400-normal.woff2","/fonts/organizer/dm-sans-5.3.0-latin-500-normal.woff2","/fonts/organizer/dm-sans-5.3.0-latin-600-normal.woff2","/fonts/organizer/dm-sans-5.3.0-latin-700-normal.woff2","/fonts/organizer/syne-5.2.6-latin-400-normal.woff2","/fonts/organizer/syne-5.2.6-latin-600-normal.woff2","/fonts/organizer/syne-5.2.6-latin-700-normal.woff2","/fonts/organizer/syne-5.2.6-latin-800-normal.woff2"]

async function verifyPublicFonts(page){
 // Fresh browser context, no authentication or redirect-following.
 const origin=new URL(page.url()).origin
 assert.deepEqual(await page.context().cookies(),[])
 for(const url of publicFonts){
  const res=await page.request.get(origin+url,{maxRedirects:0})
  assert.equal(res.status(),200,url)
  assert.match(res.headers()['content-type']||'',/^(font\/woff2|application\/(?:font-woff2|octet-stream))(?:;|$)/i,url)
  assert.equal(res.headers()['set-cookie'],undefined,url)
  assert.equal(res.headers()['cache-control'],'public, max-age=31536000, immutable',url)
  assert.equal(res.headers()['x-content-type-options'],'nosniff',url)
  const bytes=await res.body()
  assert.equal(bytes.subarray(0,4).toString('ascii'),'wOF2',url)
  assert.deepEqual(bytes,fs.readFileSync(path.join(__dirname,'..','public',url.slice(1))),url)
  const head=await page.request.head(origin+url,{maxRedirects:0})
  assert.equal(head.status(),200,url)
  assert.match(head.headers()['content-type']||'',/woff2|octet-stream/i,url)
  assert.equal((await head.body()).length,0,url)
  assert.equal(head.headers()['set-cookie'],undefined,url)
  console.log('PASS unauthenticated GET/HEAD '+url+'; cache='+String(res.headers()['cache-control']||''))
 }
 for(const url of ['/','/events','/account','/settings','/payouts','/api/wallet','/fonts/organizer/unknown.woff2',publicFonts[0]+'/child',publicFonts[0]+'-evil']){
  const res=await page.request.get(origin+url,{maxRedirects:0})
  assert.equal(res.status(),307,url)
  assert.equal(new URL(res.headers().location,origin).pathname,'/login',url)
 }
 assert.deepEqual(await page.context().cookies(),[])
 console.log('PASS unauthenticated protected routes and unlisted font paths remain guarded')
}
async function verifyOrganizerFonts(page){
 await verifyPublicFonts(page)
 const result=await page.evaluate(async()=>{
  const styles=getComputedStyle(document.documentElement),checks=[]
  const preloads=[...document.querySelectorAll('link[rel="preload"][as="font"]')].map(link=>({url:new URL(link.href,location.href).href,origin:new URL(link.href,location.href).origin,anonymous:link.crossOrigin==='anonymous'||link.crossOrigin===''}))
  const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d')
  const sample='Événements — Abidjan, Réservation, Côte d’Ivoire'
  for(const [family,key,weights] of [['DM Sans','dm-sans',[400,500,600,700]],['Syne','syne',[400,600,700,800]]]){
   const local=styles.getPropertyValue('--font-'+key+'-latin').split(',')[0].trim().replace(/^['"]|['"]$/g,'')
   for(const weight of weights){
    const faces=await document.fonts.load(weight+' 24px "'+family+'"',sample)
    const fast=await document.fonts.load(weight+' 24px "'+local+'"',sample)
    ctx.font=weight+' 24px "'+family+'"';const originalWidth=ctx.measureText(sample).width
    ctx.font=weight+' 24px "'+local+'", "'+family+'"';const localWidth=ctx.measureText(sample).width
    checks.push({family,weight,count:faces.length,loaded:faces.every(face=>face.status==='loaded'),localCount:fast.length,localLoaded:fast.every(face=>face.status==='loaded'),delta:Math.abs(localWidth-originalWidth)})
   }
  }
  await document.fonts.ready
  const resources=performance.getEntriesByType('resource')
  return {checks,preloads,origin:location.origin,dm:styles.getPropertyValue('--font-dm-sans'),syne:styles.getPropertyValue('--font-syne'),remote:resources.filter(entry=>/fonts\.(googleapis|gstatic)\.com/i.test(entry.name)).map(entry=>entry.name),preloadFetched:preloads.every(link=>resources.some(entry=>entry.name===link.url)),preloadTransfers:[...new Set(preloads.map(link=>link.url))].map(url=>({url,entries:resources.filter(entry=>entry.name===url).length,transfers:resources.filter(entry=>entry.name===url&&entry.transferSize>0).length}))}
 })
 assert.match(result.dm,/DM Sans/);assert.match(result.syne,/Syne/)
 assert.ok(result.checks.every(x=>x.count>0&&x.loaded&&x.localCount>0&&x.localLoaded&&x.delta<=.1),JSON.stringify(result))
 assert.deepEqual(result.remote,[])
 const expectedPreloads=["/fonts/organizer/dm-sans-5.3.0-latin-400-normal.woff2","/fonts/organizer/syne-5.2.6-latin-700-normal.woff2","/fonts/organizer/syne-5.2.6-latin-800-normal.woff2"]
 assert.deepEqual([...new Set(result.preloads.map(link=>new URL(link.url).pathname))].sort(),expectedPreloads)
 // React/Next may materialize both the server link and its hoisted resource hint.
 // Validate the three exact unique URLs and reject extra network transfers.
 assert.ok(result.preloads.length>=3&&result.preloads.length<=6,JSON.stringify(result.preloads))
 assert.ok(result.preloadTransfers.every(x=>x.entries>0&&x.transfers<=1),JSON.stringify(result.preloadTransfers))
 console.log('PASS exactly three unique preload URLs; markup hints='+result.preloads.length+'; resource transfers='+JSON.stringify(result.preloadTransfers))
 assert.ok(result.preloads.every(link=>link.origin===result.origin&&link.anonymous&&/\.woff2(?:\?|$)/.test(link.url)),JSON.stringify(result.preloads))
 assert.ok(result.preloadFetched,'preloaded local font resources must actually be fetched')
 console.log('PASS three critical local Latin WOFF2 preloads; identical sample text widths; all eight original weights and Unicode fallback retained')
}
module.exports={verifyOrganizerFonts}
