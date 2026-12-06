/** Copy only exact locked Latin faces into a versioned public path. No network. */
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict')
const app=path.resolve(__dirname,'..'),out=path.join(app,'public','fonts','organizer')
const families=[{id:'dm-sans',version:'5.3.0',weights:[400,500,600,700]},{id:'syne',version:'5.2.6',weights:[400,600,700,800]}]
const lock=JSON.parse(fs.readFileSync(path.join(app,'package-lock.json'),'utf8'))
fs.mkdirSync(out,{recursive:true})
for(const {id,version,weights} of families){
 const dir=path.join(app,'node_modules','@fontsource',id)
 assert.equal(lock.packages['node_modules/@fontsource/'+id].version,version)
 assert.equal(JSON.parse(fs.readFileSync(path.join(dir,'package.json'),'utf8')).version,version)
 for(const weight of weights){
  const input=path.join(dir,'files',id+'-latin-'+weight+'-normal.woff2')
  const output=path.join(out,id+'-'+version+'-latin-'+weight+'-normal.woff2')
  const bytes=fs.readFileSync(input)
  assert.equal(bytes.subarray(0,4).toString('ascii'),'wOF2')
  fs.copyFileSync(input,output)
  assert.deepEqual(fs.readFileSync(output),bytes)
 }
 fs.copyFileSync(path.join(dir,'LICENSE'),path.join(out,id+'-'+version+'-LICENSE.txt'))
}
console.log('Prepared eight byte-identical locked local Latin font assets')
