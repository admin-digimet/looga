// T02.21: 20 original viewport sizes, four local workspaces + keyboard/modal and scenario checks.
const {chromium}=require('playwright'),axe=require('axe-core'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path')
const origin='http://127.0.0.1:3100',out=process.env.TEAM_OUTPUT
const dimensions=[[320,568],[360,640],[375,667],[390,667],[390,844],[393,852],[414,896],[430,932],[667,375],[844,390],[640,960],[768,1024],[820,1180],[1024,768],[1280,720],[1366,768],[1440,900],[1536,864],[1920,1080],[2560,1440]]
const workspaces=[
 ['agents',null,'Mon équipe'],
 ['invitation','Parcours invitation et activation','Invitation et activation'],
 ['scan','Parcours autorisations et synchronisation Scan','Autorisations et synchronisation Scan'],
 ['integration','Préparation de l’intégration définitive','Préparation de l’intégration']
]
async function main(){
 assert.ok(out);fs.mkdirSync(out,{recursive:true})
 const b=await chromium.launch({headless:true}),records=[],unexpected=[],errors=[],checks=[]
 async function test(name,fn){try{await fn();checks.push({name,pass:true})}catch(e){checks.push({name,pass:false,error:String(e).slice(0,1200)})}}
 try{
 for(const [width,height] of dimensions){
  const c=await b.newContext({viewport:{width,height}})
  await c.route('**/*',r=>{const u=new URL(r.request().url());if(u.origin!==origin||u.pathname.startsWith('/api/')||u.pathname==='/team'||u.pathname.startsWith('/team/')){unexpected.push(u.origin+u.pathname);return r.abort()}return r.continue()})
  const p=await c.newPage();p.on('pageerror',e=>errors.push(e.message))
  const go=async()=>{const res=await p.goto(origin+'/team-preview');assert.equal(res.status(),200);await p.getByRole('heading',{name:'Mon équipe',exact:true}).waitFor();await p.evaluate(()=>document.fonts.ready)}
  const audit=async name=>{
   const geometry=await p.evaluate(()=>({scrollWidth:document.documentElement.scrollWidth,viewport:innerWidth}))
   if(!await p.evaluate(()=>!!window.axe))await p.addScriptTag({content:axe.source})
   const a=await p.evaluate(async()=>{const r=await window.axe.run(document.querySelector('main.team-preview'));return {violations:r.violations.map(v=>({id:v.id,impact:v.impact,nodes:v.nodes.map(n=>({target:n.target,summary:n.failureSummary}))})),incomplete:r.incomplete.map(v=>({id:v.id,impact:v.impact}))}})
   const row={width,height,screen:name,geometry,axe:a,pass:geometry.scrollWidth<=geometry.viewport+1};records.push(row)
   await p.screenshot({path:path.join(out,'final-'+name+'-'+width+'x'+height+'.png'),fullPage:true})
   console.log('T02.21_VIEW',JSON.stringify({width,height,screen:name,pass:row.pass,axe:a.violations.map(v=>[v.id,v.impact])}))
  }
  for(const [name,button,heading] of workspaces){
   await test(width+'x'+height+' '+name,async()=>{await go();if(button)await p.getByRole('button',{name:button,exact:true}).click();await p.getByRole('heading',{name:heading,exact:true}).waitFor();if(name==='integration')await p.getByRole('heading',{name:'Agents historiques'}).waitFor();await audit(name)})
  }
  if(width===390&&height===844||width===1440&&height===900){
   await test('modal keyboard '+width,async()=>{await go();const trigger=p.getByRole('button',{name:'+ Ajouter un agent',exact:true});await trigger.focus();await p.keyboard.press('Enter');const dialog=p.locator('dialog[open]');await dialog.waitFor();await audit('invitation-modal');for(const key of ['Tab','Shift+Tab'])for(let i=0;i<12;i++){await p.keyboard.press(key);assert.ok(await dialog.evaluate(el=>el.contains(document.activeElement)),key+' escaped dialog')}await p.keyboard.press('Escape');await dialog.waitFor({state:'hidden'});assert.equal(await trigger.evaluate(el=>el===document.activeElement),true)})
   await test('all ET scenarios '+width,async()=>{await go();const select=p.getByLabel('Scénario de recette');const values=await select.locator('option').evaluateAll(o=>o.map(x=>x.value));assert.equal(values.length,21);for(const v of values){await select.selectOption(v);assert.equal(await select.inputValue(),v);assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),v+' overflow')}await p.getByRole('button',{name:'Réinitialiser la simulation'}).click()})
   await test('navigation reload '+width,async()=>{await go();await p.getByRole('navigation',{name:'Mon équipe',exact:true}).getByRole('button',{name:'Activité'}).click();await p.waitForURL('**/*tab=activity*');await p.reload();await p.getByRole('heading',{name:'Activité de contrôle'}).waitFor();await go();await p.getByLabel('Rechercher un agent').fill('traore awa');await p.reload();const search=await p.getByLabel('Rechercher un agent').inputValue();checks.push({name:'filter persistence '+width,pass:search==='traore awa',reserve:true,observed:search?'persisted':'reset'})})
  }
  await c.close()
 }
 }finally{fs.writeFileSync(path.join(out,'consolidated-matrix.json'),JSON.stringify({dimensions,records,checks,unexpected,errors},null,2));await b.close()}
 const mandatory=checks.filter(x=>!x.reserve),critical=records.flatMap(r=>r.axe.violations.filter(v=>v.impact==='critical'||v.impact==='serious').map(v=>({screen:r.screen,width:r.width,height:r.height,id:v.id,impact:v.impact})))
 console.log('T02.21_FAILED_CHECKS',JSON.stringify(checks.filter(x=>!x.pass)))
 console.log('T02.21_SUMMARY',JSON.stringify({views:records.length,geometryPass:records.filter(r=>r.pass).length,checks:mandatory.length,checksPassed:mandatory.filter(x=>x.pass).length,criticalOrSerious:critical.length,unexpected:unexpected.length,errors:errors.length}))
 assert.equal(records.filter(r=>workspaces.some(w=>w[0]===r.screen)).length,80,'all four workspaces at 20 dimensions')
 assert.deepEqual(unexpected,[]);assert.deepEqual(errors,[]);assert.ok(records.every(r=>r.pass),'responsive overflow');assert.ok(mandatory.every(x=>x.pass),JSON.stringify(mandatory.filter(x=>!x.pass)));assert.deepEqual(critical,[],'serious or critical axe violations')
}
main().catch(e=>{console.error(e);process.exitCode=1})
