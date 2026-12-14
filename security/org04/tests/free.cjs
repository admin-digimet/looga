const {test}=require('node:test'),assert=require('node:assert/strict')
const {randomUUID}=require('node:crypto')
const {freeCoordinator}=require(process.env.FREE_BUILD)
const scope={userId:randomUUID(),eventId:randomUUID(),ticketTypeId:randomUUID(),quantity:1,environment:'local'}
test('free issuance survives interruption and permits next intent',async()=>{
 let saved=''
 const storage={get:async()=>saved,set:async(k,v)=>{saved=v}}
 const request=freeCoordinator(storage,randomUUID)
 const seen=[]
 await assert.rejects(request(scope,()=>true,async k=>{seen.push(k);throw Error('offline')}))
 const retry=freeCoordinator(storage,randomUUID)
 const send=async k=>{seen.push(k);return {ticketId:k,qrCode:'local',ticketNumber:'test'}}
 await Promise.all([retry(scope,()=>true,send),retry(scope,()=>true,send)])
 assert.equal(seen.length,2);assert.equal(seen[0],seen[1])
 await retry(scope,()=>true,send);assert.notEqual(seen[1],seen[2])
})
test('no free request after session swap',async()=>{
 let valid=true,called=false
 const request=freeCoordinator({get:async()=>null,set:async()=>{valid=false}},randomUUID)
 await assert.rejects(request(scope,()=>valid,async()=>{called=true}))
 assert.equal(called,false)
})
