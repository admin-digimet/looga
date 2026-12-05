const assert=require('node:assert/strict')
async function verifyOrganizerFonts(page){
 const result=await page.evaluate(async()=>{
  const styles=getComputedStyle(document.documentElement),checks=[]
  for(const [family,weights] of [['DM Sans',[400,500,600,700]],['Syne',[400,600,700,800]]]){
   for(const weight of weights){
    const faces=await document.fonts.load(weight+' 24px "'+family+'"','Événements — Abidjan')
    checks.push({family,weight,count:faces.length,loaded:faces.every(face=>face.status==='loaded')})
   }
  }
  await document.fonts.ready
  return {checks,dm:styles.getPropertyValue('--font-dm-sans'),syne:styles.getPropertyValue('--font-syne'),remote:performance.getEntriesByType('resource').filter(entry=>/fonts\.(googleapis|gstatic)\.com/i.test(entry.name)).map(entry=>entry.name)}
 })
 assert.match(result.dm,/DM Sans/);assert.match(result.syne,/Syne/)
 assert.ok(result.checks.every(x=>x.count>0&&x.loaded),JSON.stringify(result));assert.deepEqual(result.remote,[])
 console.log('PASS local font faces: DM Sans 400/500/600/700; Syne 400/600/700/800')
}
module.exports={verifyOrganizerFonts}
