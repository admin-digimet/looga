const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('fs'),dir=fs.mkdtempSync(require("node:os").tmpdir()+"/looga-cor-"),root=process.cwd()
const alias={'@':root,react:root+'/node_modules/react','react-dom':root+'/node_modules/react-dom'}
for(const k of ['next/link','next/navigation','@/lib/supabase/server','@/app/api/wallet/route','@/components/events/EventDeleteButton'])alias[k]=__dirname+"/mock.jsx"
require('esbuild').buildSync({entryPoints:[__dirname+'/lab.jsx'],alias,bundle:true,jsx:'automatic',outfile:dir+'/lab.js',define:{'process.env.NODE_ENV':'"production"'}})
const html='<meta charset="utf-8"><style>*{box-sizing:border-box}body{background:#f4f3ef;font:14px sans-serif;margin:0}a{text-decoration:none}button,select,input{font:inherit}h1,h2,h3,p{margin:0}'+fs.readFileSync(dir+'/lab.css')+'</style><center>Simulation locale · COR</center><main id="lab"></main><script src="/lab.js"></script>'
;(async()=>{
const b=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox']})
try{for(const width of [390,768,1440]){
const p=await b.newPage({viewport:{width,height:940},locale:'fr-FR'})
p.setDefaultTimeout(4500)
p.on('pageerror',e=>console.log(e.message))
await p.route('**/*',r=>r.request().url().endsWith('lab.js')?r.fulfill({path:dir+'/lab.js'}):r.fulfill({contentType:'text/html',body:html}))
const shot=async name=>{await p.waitForTimeout(250);assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),name+width);await p.screenshot({path:'../docs/organizer/cor/preuves/'+name+width+'.png',fullPage:true});console.log(name,width)}
await p.goto('http://localhost/?period=7J')
await p.locator('.dash-chart-segmented').scrollIntoViewIfNeeded()
await p.locator('.recharts-bar').first().waitFor()
await shot('dashboard')
for(const name of ['Brut','Net','Billets','Équipe','Ventes','Finances','Événements'])await p.getByRole('button',{name,exact:true}).click()
await p.locator('#dash-notifications-trigger').click()
await p.getByText('Vous êtes à jour !').waitFor()
await shot('notifications')
await p.goto('http://localhost/events?category=humour&sort=oldest&status=published&q=Festival')
await p.getByText('Liste des événements').waitFor()
assert.equal(await p.locator('[name=category] option').count(),5)
assert.equal(await p.locator('[name=sort]').inputValue(),'oldest')
assert(await p.evaluate(()=>calls.some(([m,k,v])=>m==='order'&&k==='start_at'&&v.ascending)&&calls.some(([m,k,v])=>m==='in'&&k==='category'&&v.includes('humour'))&&calls.some(([m,k,v])=>m==='eq'&&k==='organizer_id'&&v==='org')))
await shot('events')
await p.close()
}}finally{await b.close()}
})()
