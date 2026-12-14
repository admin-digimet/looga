const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path')
const source=fs.readFileSync(path.join(__dirname,'index.ts'),'utf8')
for(const route of ['init','webhook','return'])test('retired sandbox '+route+' never forwards or mutates',async()=>{
 let handle
 new Function('Deno','fetch',source)({serve:fn=>{handle=fn}},()=>assert.fail('unexpected network call'))
 const res=await handle(new Request('https://example.invalid/'+route,{method:'POST'}))
 assert.equal(res.status,410)
 assert.equal(res.headers.get('Cache-Control'),'private, no-store')
})
