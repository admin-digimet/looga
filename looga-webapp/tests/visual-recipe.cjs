// VG02–VG06/VG11–VG12: real routes, entirely synthetic browser transport.
const {chromium}=require('playwright')
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict')
const out=process.env.VG_OUTPUT,origin='http://127.0.0.1:3104'
const date=new Date(Date.now()+7*86400000).toISOString().slice(0,10)
const e={id:'vg-event',title:'Concert VG',description:'Événement fictif pour la recette visuelle.',category:'concert',event_date:date,event_time:'20:00:00',location_name:'Abidjan',status:'published',min_price:5000,image_url:'',created_at:'2026-01-01T00:00:00Z',organizer:{id:'vg-org',name:'Organisation VG'},ticket_types:[{id:'vg-type',name:'Standard',price:5000,stock_remaining:50,stock_total:50,is_active:true}]}
const ticket={id:'vg-ticket',event_id:e.id,ticket_number:'VG-001',qr_code:'VG-SYNTHETIC',status:'valid',payment_ref:'vg-ref',quantity:1,total_price:5000,created_at:'2026-01-01T00:00:00Z',event:e,ticket_type:{name:'Standard'}}
const user={id:'vg-user',name:'Participant VG',email:'vg@example.invalid',phone:null,role:'user',avatar_url:null}
const publicRoutes=[['/','ABIDJAN NE'],['/search','LA VILLE\\s+T’ATTEND\\.'],['/events/vg-event','Concert VG'],['/auth/login','Content de te revoir'],['/auth/register',null],...['a-propos','aide','contact','cgu','confidentialite','organisateur','mobile','carrieres','communaute','securite'].map(s=>['/'+s,null])]
const privateRoutes=[['/tickets','Mes billets'],['/tickets/vg-ticket','Concert VG'],['/payment/success?reference=vg-ref',null],['/payment/error',null],['/favorites','favoris'],['/parametres','Paramètres'],['/profile','Mon profil'],...['informations','billets','notifications','securite','aide','legal','suppression'].map(s=>['/profile/'+s,null])]
const results=[],violations=[],blocked=[],unexpected=[]
function slug(s){return s.replace(/[^a-z0-9]+/gi,'-').replace(/^-|-$/g,'')||'home'}
async function context(browser,width,height,auth){
 const c=await browser.newContext({viewport:{width,height},serviceWorkers:'block',acceptDownloads:true})
 if(auth)await c.addInitScript(({user,token})=>{localStorage.setItem('looga_auth_token',token);localStorage.setItem('looga_auth_user',JSON.stringify(user))},{user,token:'vg.'+Buffer.from(JSON.stringify({exp:4102444800})).toString('base64')+'.fake'})
 await c.route('**/*',async r=>{
  const u=new URL(r.request().url()),m=r.request().method()
  if(u.origin===origin&&!u.pathname.startsWith('/api/'))return r.continue()
  if(!['https://vg-data.invalid','https://vg-api.invalid'].includes(u.origin)){blocked.push({host:u.host,path:u.pathname});return r.abort()}
  const headers={'access-control-allow-origin':origin,'access-control-allow-methods':'GET,OPTIONS','access-control-allow-headers':'*','access-control-expose-headers':'Content-Range','content-range':'0-0/1'}
  if(m==='OPTIONS')return r.fulfill({status:204,headers})
  if(m!=='GET'){unexpected.push(m+' '+u.pathname);return r.fulfill({status:403,headers,json:{error:'VG read-only'}})}
  let body
  if(u.pathname==='/rest/v1/events')body=u.searchParams.get('id')==='eq.vg-event'?e:[e]
  else if(u.pathname==='/events')body={data:[e],total:1,nextPage:null}
  else if(u.pathname==='/events/vg-event')body=e
  else if(u.pathname==='/rest/v1/tickets')body=[ticket]
  else if(u.pathname==='/auth/v1/user'||u.pathname==='/auth/profile')body={...user,email_confirmed_at:'2026-01-01T00:00:00Z'}
  else if(u.pathname==='/rest/v1/page_contents')body=[]
  else {unexpected.push(m+' '+u.pathname);body=[]}
  return r.fulfill({status:200,headers,json:body})
 })
 return c
}
async function visit(p,route,expected,width,height){
 const item={route,width,height,errors:[],pass:false}
 const error=e=>item.errors.push(e.message)
 p.on('pageerror',error)
 try{
  const resp=await p.goto(origin+route,{waitUntil:'domcontentloaded'})
  assert.equal(resp.status(),200)
  const h=p.locator('h1').first();await h.waitFor({state:'visible',timeout:15000})
  if(expected)assert.match(await h.innerText(),new RegExp(expected,'i'))
  if(route==='/search')await p.getByRole('heading',{level:2,name:/Tous les événements/i}).waitFor({state:'visible'})
  assert.equal(new URL(p.url()).pathname,route.split('?')[0])
  await p.evaluate(()=>document.fonts.ready)
  const dims=await p.evaluate(()=>({scroll:document.documentElement.scrollWidth,width:document.documentElement.clientWidth}))
  item.geometry=dims
  if(dims.scroll>dims.width+1){
   item.overflow=await p.evaluate(()=>Array.from(document.querySelectorAll('body *')).map(el=>{const r=el.getBoundingClientRect();return {tag:el.tagName,cls:typeof el.className==='string'?el.className:'',text:el.textContent?.trim().slice(0,70),right:Math.round(r.right),left:Math.round(r.left),width:Math.round(r.width),scroll:el.scrollWidth,client:el.clientWidth}}).filter(x=>x.width>0&&x.right>document.documentElement.clientWidth+1).sort((a,b)=>b.right-a.right).slice(0,12))
   item.textOverflow=await p.evaluate(()=>{const w=document.documentElement.clientWidth,walker=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT),out=[];let n;while(n=walker.nextNode()){if(!n.textContent?.trim())continue;const r=document.createRange();r.selectNodeContents(n);for(const b of r.getClientRects())if(b.right>w+1&&b.width>0)out.push({tag:n.parentElement?.tagName,text:n.textContent.trim().slice(0,90),right:Math.round(b.right),cls:n.parentElement?.className})}return out.sort((a,b)=>b.right-a.right).slice(0,12)})
   console.log('VG_OVERFLOW',route,width,JSON.stringify({elements:item.overflow,text:item.textOverflow}))
  }
  assert.ok(dims.scroll<=dims.width+1,'Horizontal overflow: '+JSON.stringify(dims))
  if(route==='/'){await p.getByPlaceholder('Tu sors où ?').waitFor();if(width<768){await p.getByRole('button',{name:'Ouvrir le menu'}).click();await p.getByRole('navigation',{name:'Navigation mobile'}).waitFor();await p.getByRole('button',{name:'Fermer le menu'}).click()}}
  if(route==='/organisateur'){const links=p.locator('a[href="https://vg-organizer.invalid"]');assert.ok(await links.count()>0,'Missing Organizer destination');await links.first().waitFor({state:'visible'})}
  if(route==='/carrieres')assert.equal(await p.getByRole('navigation',{name:'Navigation principale',includeHidden:true}).count(),1)
  if(route==='/tickets'){for(const label of ['En attente','Passés','À venir'])await p.getByRole('button',{name:new RegExp(label)}).first().click()}
  if(route==='/tickets/vg-ticket'){await p.locator('canvas').first().waitFor({state:'visible'});await p.getByRole('button',{name:/Afficher le QR code/i}).click();await p.keyboard.press('Escape')}
  if(route==='/events/vg-event'){const reserve=p.getByRole('button',{name:/réserver|obtenir.*billet/i}).first();await reserve.click();await p.getByRole('dialog',{name:'Choix des billets'}).waitFor();await p.getByRole('button',{name:'Fermer',exact:true}).click();const faq=p.getByRole('group',{name:'Questions fréquentes'});const questions=faq.getByRole('button');assert.equal(await questions.count(),3);for(const q of await questions.all()){await q.click();assert.equal(await q.getAttribute('aria-expanded'),'true');await q.click();assert.equal(await q.getAttribute('aria-expanded'),'false')}}
  if(width===390||width===1440){
   await p.addScriptTag({path:require.resolve('axe-core/axe.min.js')})
   const a=await p.evaluate(()=>window.axe.run({runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21a','wcag21aa']}}))
   violations.push({route,width,violations:a.violations.map(v=>({id:v.id,impact:v.impact,count:v.nodes.length,targets:v.nodes.slice(0,5).map(n=>n.target),details:v.nodes.slice(0,5).map(n=>({target:n.target,html:n.html,failure:n.failureSummary}))}))})
  }
  assert.deepEqual(item.errors,[]);item.pass=true
 }catch(err){item.failure=String(err.message||err);console.log('VG FAIL',width,route,item.failure)}
 finally{await p.screenshot({path:path.join(out,width+'-'+slug(route)+'.png'),fullPage:true}).catch(e=>item.screenshotError=e.message);p.off('pageerror',error);results.push(item)}
}
async function main(){
 fs.mkdirSync(out,{recursive:true});const browser=await chromium.launch()
 try{for(const [width,height] of [[320,568],[390,844],[1440,900]]){for(const [auth,routes] of [[false,publicRoutes],[true,privateRoutes]]){const c=await context(browser,width,height,auth);try{const p=await c.newPage();for(const [route,expected] of routes)await visit(p,route,expected,width,height)}finally{await c.close()}}}}
 finally{await browser.close();fs.writeFileSync(path.join(out,'matrix.json'),JSON.stringify({results,violations,blocked,unexpected},null,2))}
 const byRule={};for(const x of violations)for(const v of x.violations){const k=v.id;byRule[k]??={impact:v.impact,occurrences:0,nodes:0};byRule[k].occurrences++;byRule[k].nodes+=v.count}
 console.log('VG_ACCESSIBILITY',JSON.stringify(byRule))
 for(const x of violations)if(x.violations.length)console.log('VG_AX_DETAIL',JSON.stringify(x))
 const summary={total:results.length,passed:results.filter(x=>x.pass).length,failed:results.filter(x=>!x.pass).length,accessibilityFindings:violations.reduce((n,x)=>n+x.violations.length,0),unexpectedRequests:[...new Set(unexpected)],externalBlocked:blocked.length}
 console.log('VG_SUMMARY',JSON.stringify(summary))
 assert.equal(results.length,(publicRoutes.length+privateRoutes.length)*3)
 assert.equal(summary.failed,0);assert.deepEqual(summary.unexpectedRequests,[]);assert.equal(violations.filter(x=>x.violations.some(v=>v.impact==='critical'||v.impact==='serious')).length,0,'Serious accessibility findings remain')
}
main().catch(e=>{console.error(e);process.exitCode=1})
