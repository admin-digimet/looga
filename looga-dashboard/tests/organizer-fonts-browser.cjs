const assert=require('node:assert/strict')
async function verifyOrganizerFonts(page){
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
  return {checks,preloads,origin:location.origin,dm:styles.getPropertyValue('--font-dm-sans'),syne:styles.getPropertyValue('--font-syne'),remote:resources.filter(entry=>/fonts\.(googleapis|gstatic)\.com/i.test(entry.name)).map(entry=>entry.name),preloadFetched:preloads.every(link=>resources.some(entry=>entry.name===link.url))}
 })
 assert.match(result.dm,/DM Sans/);assert.match(result.syne,/Syne/)
 assert.ok(result.checks.every(x=>x.count>0&&x.loaded&&x.localCount>0&&x.localLoaded&&x.delta<=.1),JSON.stringify(result))
 assert.deepEqual(result.remote,[])
 const expectedPreloads=["/fonts/organizer/dm-sans-5.3.0-latin-400-normal.woff2","/fonts/organizer/syne-5.2.6-latin-700-normal.woff2","/fonts/organizer/syne-5.2.6-latin-800-normal.woff2"]
 assert.deepEqual([...new Set(result.preloads.map(link=>new URL(link.url).pathname))].sort(),expectedPreloads)
 assert.equal(result.preloads.length,3,JSON.stringify(result.preloads))
 assert.ok(result.preloads.every(link=>link.origin===result.origin&&link.anonymous&&/\.woff2(?:\?|$)/.test(link.url)),JSON.stringify(result.preloads))
 assert.ok(result.preloadFetched,'preloaded local font resources must actually be fetched')
 console.log('PASS three critical local Latin WOFF2 preloads; identical sample text widths; all eight original weights and Unicode fallback retained')
}
module.exports={verifyOrganizerFonts}
