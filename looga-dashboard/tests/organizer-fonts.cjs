const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),cp=require('node:child_process')
const app=path.resolve(__dirname,'..'),root=path.resolve(app,'..')
const baseline='277704bff0af5cbc9baddcf4517e270c3c986c83'
const read=p=>fs.readFileSync(path.join(app,p),'utf8')
const historical=p=>cp.execFileSync('git',['show',baseline+':looga-dashboard/'+p],{cwd:root,encoding:'utf8'})
const weights={'dm-sans':[400,500,600,700],syne:[400,600,700,800]}
const versions={'@fontsource/dm-sans':'5.3.0','@fontsource/syne':'5.2.6'}
test('historical .04.01 and current .04.02 font transport contracts',()=>{
 const original=historical('app/layout.tsx'),layout=read('app/layout.tsx')
 const imports=Object.entries(weights).flatMap(([family,list])=>list.map(weight=>"import '@fontsource/"+family+'/'+weight+".css'")).concat(["import './fonts.css'","import './globals.css'"]).join('\n')
 const expected=original.replace(original.slice(original.indexOf('import { DM_Sans'),original.indexOf('export const metadata')),()=>imports+'\n\n').replace('className={'+String.fromCharCode(96)+'$'+'{dmSans.variable} $'+'{syne.variable}'+String.fromCharCode(96)+'}','className="looga-local-fonts"')
 const stabilized=cp.execFileSync('git',['show','5e34fd915d2bdf1941e9523e527ec2a27f7ff848:looga-dashboard/app/layout.tsx'],{cwd:root,encoding:'utf8'})
 assert.equal(stabilized,expected)
 const localBlock=Object.entries(weights).map(([family,list])=>{
  const name=family==='dm-sans'?'dmSansLatin':'syneLatin'
  return "const "+name+" = localFont({\n  src: [\n"+list.map(weight=>"    { path: '../node_modules/@fontsource/"+family+"/files/"+family+"-latin-"+weight+"-normal.woff2', weight: '"+weight+"', style: 'normal' },").join('\n')+"\n  ],\n  variable: '--font-"+family+"-latin',\n  display: 'swap',\n  preload: true,\n  adjustFontFallback: false,\n})"
 }).join('\n\n')
 const expectedOptimized=stabilized.replace("import type { Metadata } from 'next'","import type { Metadata } from 'next'\nimport localFont from 'next/font/local'").replace('export const metadata: Metadata',localBlock+'\n\nexport const metadata: Metadata').replace('className="looga-local-fonts"','className={'+String.fromCharCode(96)+'looga-local-fonts $'+'{dmSansLatin.variable} $'+'{syneLatin.variable}'+String.fromCharCode(96)+'}')
 assert.equal(layout,expectedOptimized)
 assert.doesNotMatch(layout,/next\/font\/google|fonts\.googleapis|fonts\.gstatic/)
 assert.equal(read('app/globals.css'),historical('app/globals.css'))
 assert.match(read('app/fonts.css'),/--font-dm-sans:\s*var\(--font-dm-sans-latin\), "DM Sans", Arial, sans-serif;/)
 assert.match(read('app/fonts.css'),/--font-syne:\s*var\(--font-syne-latin\), "Syne", Arial, sans-serif;/)
 for(const [family,list] of Object.entries(weights))for(const weight of list){
  const binary=fs.readFileSync(path.join(app,'node_modules','@fontsource',family,'files',family+'-latin-'+weight+'-normal.woff2'))
  assert.equal(binary.subarray(0,4).toString('ascii'),'wOF2')
 }
})
test('two pinned OFL packages; all previous lock entries intact',()=>{
 const pkg=JSON.parse(read('package.json')),lock=JSON.parse(read('package-lock.json'))
 for(const [name,version] of Object.entries(versions)){
  assert.equal(pkg.dependencies[name],version);assert.equal(lock.packages[''].dependencies[name],version)
  const entry=lock.packages['node_modules/'+name]
  assert.equal(entry.version,version);assert.equal(entry.license,'OFL-1.1')
  assert.match(entry.resolved,/^https:\/\/registry\.npmjs\.org\/@fontsource\//)
  assert.match(entry.integrity,/^sha512-[A-Za-z0-9+/]{86}==$/)
  const packageDir=path.join(app,'node_modules',name)
  assert.match(fs.readFileSync(path.join(packageDir,'LICENSE'),'utf8'),/SIL OPEN FONT LICENSE/i)
  const family=name.endsWith('dm-sans')?'DM Sans':'Syne'
  for(const weight of weights[name.split('/')[1]]){
   const css=fs.readFileSync(path.join(packageDir,weight+'.css'),'utf8')
   assert.match(css,new RegExp("font-family:\\s*['\"]"+family+"['\"]"))
   assert.match(css,new RegExp('font-weight:\\s*'+weight+'\\b'))
   assert.match(css,/font-display:\s*swap/);assert.match(css,/\.woff2/);assert.match(css,/unicode-range/)
   assert.doesNotMatch(css,/url\(\s*['"]?https?:/i)
  }
  delete pkg.dependencies[name];delete lock.packages[''].dependencies[name];delete lock.packages['node_modules/'+name]
 }
 assert.deepEqual(pkg,JSON.parse(historical('package.json')))
 assert.deepEqual(lock,JSON.parse(historical('package-lock.json')))
})
