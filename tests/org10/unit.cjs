const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path')
const ts=require('../../looga-dashboard/node_modules/typescript')
function load(file){
  const out=ts.transpileModule(fs.readFileSync(path.join(__dirname,'../..',file),'utf8'),{
    compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}
  }).outputText
  const m={exports:{}};new Function('module','exports','require',out)(m,m.exports,require);return m.exports
}
const ticket=load('packages/event-ticketing/index.ts'),ui=load('packages/event-ui/event-tickets.ts')
test('independent per-ticket rounding and free prices',()=>{
  assert.deepEqual(ticket.unitFees(10000),{buyer:200,organizer:800})
  assert.deepEqual(ticket.unitFees(0),{buyer:0,organizer:0})
  assert.deepEqual(ticket.unitFees(25),{buyer:1,organizer:2})
  assert.deepEqual(ticket.quoteLocally([{price:25,quantity:2},{price:0,quantity:1}]),
    {base:50,buyerFee:2,commission:4,total:52,organizerNet:46})
  assert.deepEqual(ticket.quoteLocally([{price:10000,quantity:1}]),
    {base:10000,buyerFee:200,commission:800,total:10200,organizerNet:9200})
  for(const p of [-1,NaN,Infinity,1.5])assert.throws(()=>ticket.unitFees(p))
  assert.throws(()=>ticket.quoteLocally([{price:10,quantity:0}]))
})
test('style, benefits and access are independent',()=>{
  const c=ticket.defaultTicketConfig()
  assert.equal(ticket.validateTicketConfig({...c,style:'vip',benefits:[]},0),null)
  assert.match(ticket.validateTicketConfig({...c,style:'free'},1),/gratuit/)
  assert.match(ticket.validateTicketConfig({...c,benefits:Array(11).fill('Parking')},10),/avantages/)
  assert.match(ticket.validateTicketConfig({...c,benefits:['x'.repeat(101)]},10),/avantages/)
  assert.match(ticket.validateTicketConfig({...c,access:'day',days:[]},10),/Journées/)
  assert.equal(ticket.validateTicketConfig({...c,access:'day',days:['2030-06-10']},10),null)
  assert.equal(ticket.accessSupported({...c,access:'full'}),false)
  assert.equal(ticket.accessSupported({...c,entry:'multiple'}),false)
  assert.match(ticket.validateTicketConfig({...c,saleStart:'2030-06-11T00:00:00Z',saleEnd:'2030-06-10T00:00:00Z'},10),/Période/)
  assert.match(ticket.validateTicketConfig(c,2105376125),/Prix/)
})
test('capacity and limits reject invalid values',()=>{
  assert.equal(ticket.validateCapacity({global:20,daily:{'2030-06-10':10},purchaseLimit:5}),null)
  for(const cap of [{global:-1,daily:{},purchaseLimit:10},{global:null,daily:{},purchaseLimit:101},
    {global:null,daily:{'2030-06-10':0},purchaseLimit:10}])assert.ok(ticket.validateCapacity(cap))
})
test('server sale states, thresholds and per-ticket summaries',()=>{
  const t={id:'a',name:'VIP',price:25,stock:2,stockTotal:20}
  assert.equal(ui.ticketAvailability(t),'low')
  assert.equal(ui.ticketAvailability({...t,stock:0}),'sold')
  assert.equal(ui.ticketAvailability({...t,state:'soon'}),'soon')
  assert.equal(ui.canChooseTicket({...t,state:'suspended'}),false)
  assert.equal(ui.ticketAvailability({...t,price:NaN,state:'available'}),'suspended')
  assert.equal(ui.ticketStyle({...t,style:'standard'}),'standard')
  assert.deepEqual(ui.ticketTotals([t],{a:2}),{subtotal:50,fee:2,total:52,count:2})
})
test('SQL retains financial guards and confines simulation to private data',()=>{
  const dir=path.join(__dirname,'../../security/org10')
  const sql=fs.readdirSync(dir).filter(n=>n.endsWith('.sql')).map(n=>fs.readFileSync(path.join(dir,n),'utf8')).join('\n')
  assert.match(sql,/pg_advisory_xact_lock\(406017\)/)
  assert.match(sql,/org04\.session_id\(\)/)
  assert.match(sql,/grant execute on function public\.org10_free_order/)
  assert.match(sql,/alter table org10\.simulations enable row level security/)
  assert.doesNotMatch(sql,/create or replace function (?:public\.)?(?:checkout_once|free_once|settle_once|expire_verified)/i)
  assert.doesNotMatch(sql,/disable (?:row level security|trigger)/i)
})
