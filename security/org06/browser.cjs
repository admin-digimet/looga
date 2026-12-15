// Run on the isolated Team fixture. /demo renders AssignmentsSection for the first event.
const {chromium}=require('playwright'),assert=require('node:assert/strict'),{randomUUID}=require('node:crypto')
const base='http://127.0.0.1:3101',out=process.env.TEAM_OUTPUT
async function run(){
 const b=await chromium.launch({executablePath:process.env.CHROMIUM_PATH})
 try{
 for(const width of [390,1440]){
 const p=await b.newPage({viewport:{width,height:900}})
 p.setDefaultTimeout(80000)
 const period={start:'2031-09-10T12:00:00Z',end:'2031-09-10T20:00:00Z'}
 const board={events:['Soirée','Festival'].map((title,i)=>({title,id:i?randomUUID():'11111111-1111-4111-8111-111111111111',eligible:true,timezone:'Africa/Abidjan',...period})),agents:['Agent A','Agent B'].map(name=>({name,id:randomUUID(),active:true})),links:[],history:[]}
 const ops=[]
 p.on('dialog',d=>d.accept())
 await p.route('**/*',async r=>{
 const url=new URL(r.request().url())
 if(url.origin!==base)return r.abort()
 if(url.pathname==='/api/team')return r.fulfill({json:[]})
 if(url.pathname==='/api/team/invitations')return r.fulfill({json:{invitations:[]}})
 if(url.pathname!=='/api/team/assignments')return r.continue()
 if(r.request().method()==='GET')return r.fulfill({json:board})
 const {items,operation}=r.request().postDataJSON()
 ops.push([operation,items.length])
 for(const i of items){
 board.links=board.links.filter(l=>l.revision!==i.revision)
 if(operation==='remove')board.history.push({kind:'org06_remove',id:randomUUID(),at_time:period.start,change:i})
 else board.links.push({...i,...period,revision:randomUUID(),state:'scheduled'})
 }
 return r.fulfill({json:{ok:true,count:items.length}})
 })
 await p.goto(base+'/team')
 const section=p.locator('section[aria-label=Affectations]')
 const click=name=>section.getByRole('button',{name,exact:true}).first().click()
 await click('Gérer les affectations')
 await click('Assigner')
 await section.locator('[name=agent]').first().check()
 for(const e of await section.locator('[name=event]').all())await e.check()
 await click('Confirmer')
 await section.locator('article').nth(1).waitFor()
 await click('Modifier')
 await section.locator('[name=end]').fill('2031-09-10T19:00')
 await click('Confirmer')
 await section.getByText(/modifiée/).waitFor()
 const snap=async label=>{
 assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1))
 await p.screenshot({path:out+'/'+label+width+'.png',fullPage:true})}
 await snap('team')
 for(const e of await section.locator('article input').all())await e.check()
 await click('Retirer la sélection (2)')
 await section.getByText('Aucune affectation.').waitFor()
 await p.goto(base+'/demo')
 await click('Assigner')
 for(const e of await section.locator('[name=agent]').all())await e.check()
 await click('Confirmer')
 await section.locator('article').nth(1).waitFor()
 await section.locator('summary').click()
 await snap('event')
 assert.deepEqual(ops,[['create',2],['edit',1],['remove',2],['create',2]])
 console.log(width,'team and event',JSON.stringify(ops))
 await p.close()
 }
 }finally{await b.close()}
}
run().catch(e=>{console.error(e);process.exitCode=1})
