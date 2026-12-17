const {test}=require('node:test')
const assert=require('node:assert/strict')
const {readFileSync}=require('node:fs')
const {runInNewContext}=require('node:vm')
const allowed=['https://qkmfnrwqjmecpkgbjfjk.supabase.co','https://pqecuknwvwgdjjemfyjk.supabase.co']
for(const path of ['looga-dashboard/components/notifications/Inbox.tsx','looga-dashboard/app/api/account/route.ts','back-office/app/(admin)/communications/Communications.tsx']){
 test(path,()=>{
  const source=readFileSync(path,'utf8')
  const line=source.split('\n').find(s=>s.includes('.includes(process.env.NEXT_PUBLIC_SUPABASE_URL'))
  assert.ok(line)
  const expression=line.trim().replace(/^const enabled=/,'').replace(/^if\(/,'').replace(/\)(?:throw Error\(\)|\{)$/,'')
  for(const url of [...allowed,undefined,'','http://localhost','https://unknown.supabase.co',allowed[1]+'.example.invalid',allowed[0]+'/']){
   const condition=runInNewContext(expression,{process:{env:{NEXT_PUBLIC_SUPABASE_URL:url}}})
   assert.equal(path.startsWith('back-office')?!condition:condition,allowed.includes(url))
  }
  if(!path.includes('/api/'))assert.match(source,/probe\.error\|\|probe\.data!==true/)
 })
}
