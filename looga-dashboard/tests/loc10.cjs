const test = require('node:test')
const assert = require('node:assert/strict')
const {writeLocation} = require('../lib/api/location.ts')
const event = {id:'event',updated_at:'version'}
const venue = {location_name:'Salle',is_location_secret:true,latitude:5,longitude:-4}
test('RPC uses the authenticated actor and version even with forged fields',async()=>{
  const admin = {rpc:async(name,args)=>{
    assert.equal(name,'loc10_set_event_location')
    assert.deepEqual(args,{p_actor:'owner',p_event:'event',p_expected:'version',p_secret:true,
      p_name:'Salle',p_city:'Abidjan',p_address:null,p_url:null,p_lat:5,p_lng:-4})
    return {error:null}
  }}
  assert.equal(await writeLocation(admin,'owner',event,'Abidjan',{...venue,p_actor:'other'}),0)
})
test('invalid inputs never reach Supabase',async()=>{
  for(const fields of [{is_location_secret:'false'},{location_name:' '},{location_url:'javascript:alert(1)'},{location_address:[]}])
    assert.equal(await writeLocation({},'owner',event,'Abidjan',{...venue,...fields}),422)
})
test('RPC errors disclose no database details',async()=>{
  for (const [code,status] of Object.entries({'42501':403,'40001':409,'22023':422,unknown:500}))
    assert.equal(await writeLocation({rpc:async()=>({error:{code,message:'private'}})},'owner',event,'Abidjan',venue),status)
})
