const {test}=require('node:test')
const assert=require('node:assert/strict')
const fs=require('node:fs'),path=require('node:path'),ts=require('typescript')
const js=ts.transpileModule(fs.readFileSync(path.join(__dirname,'../lib/dashboard/kpis.ts'),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText
const fees={}
new Function('exports',ts.transpileModule(fs.readFileSync(path.join(__dirname,'../lib/events/command-center/contracts.ts'),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText)(fees)
const exp={};new Function('exports','require',js)(exp,()=>fees)
const {quoteTicket,calculateKpis,relativeChange}=exp
const now='2026-12-02T12:00:00Z'
const window={start:Date.parse('2026-11-01T00:00:00Z'),end:Date.parse('2027-01-01T00:00:00Z')}
const event=(id,capacity,patch={})=>({id,title:id,startsAt:'2026-12-19T19:00:00Z',status:'published',capacity,remaining:null,scannerCount:null,...patch})
const sale=(id,eventId,quantity,price,patch={})=>({id,eventId,confirmedAt:'2026-11-30T10:00:00Z',quantity,grossXof:quantity*price,organizerFeeXof:Math.round(price*.08)*quantity,refundedXof:0,refundedFeeXof:0,refundedQuantity:0,status:'confirmed',...patch})
const snap=(events=[],sales=[],balance=null)=>({asOf:now,organizer:{name:'Demo',profileComplete:true,hasPublishedBefore:true},events,sales,balance,activities:[]})
test('organizer commission only, rounded per ticket',()=>{assert.deepEqual(quoteTicket(5000,100),{gross:500000,organizerFee:40000,net:460000,customerTotal:510000});assert.equal(quoteTicket(7,3).organizerFee,3);assert.equal(quoteTicket(0,3).net,0);assert.throws(()=>quoteTicket(-1,2))})
test('weighted fill and free tickets',()=>{const k=calculateKpis(snap([event('a',1000),event('b',100)],[sale('s','a',800,5000),sale('t','b',10,0)]),window);assert.equal(k.paidTickets,800);assert.equal(k.reserved,810);assert.equal(k.capacity,1100);assert.ok(Math.abs(k.fillRate-73.63636363636)<1e-8);assert.equal(k.net,3680000)})
test('pending and failed excluded',()=>{const k=calculateKpis(snap([event('a',100)],[sale('s','a',2,5000,{status:'pending'}),sale('t','a',3,5000,{status:'failed'})]),window);assert.equal(k.gross,0);assert.equal(k.reserved,0)})
test('partial refund and recorded fee reversal',()=>{const k=calculateKpis(snap([event('a',100)],[sale('s','a',3,5000,{refundedXof:5000,refundedFeeXof:400,refundedQuantity:1})]),window);assert.equal(k.gross,10000);assert.equal(k.net,9200);assert.equal(k.paidTickets,2);assert.equal(k.reserved,2)})
test('refund without returned ticket leaves quantity intact',()=>{const k=calculateKpis(snap([event('a',100)],[sale('s','a',1,5000,{refundedXof:1000,refundedFeeXof:80})]),window);assert.equal(k.net,3680);assert.equal(k.paidTickets,1)})
test('sale cohort independent of event cohort',()=>{const k=calculateKpis(snap([event('a',100)],[sale('s','a',10,5000,{confirmedAt:'2026-10-01T10:00:00Z'})]),window);assert.equal(k.gross,0);assert.equal(k.reserved,10);assert.equal(k.fillRate,10)})
test('future confirmations excluded and end exclusive',()=>{const k=calculateKpis(snap([event('a',100)],[sale('s','a',1,5000,{confirmedAt:'2026-12-03T00:00:00Z'})]),window);assert.equal(k.gross,0);const w={start:Date.parse('2026-11-01'),end:Date.parse('2026-11-30T10:00:00Z')};assert.equal(calculateKpis(snap([event('a',100)],[sale('s','a',1,5000)]),w).gross,0)})
test('unknown capacity excludes matching numerator',()=>{const k=calculateKpis(snap([event('a',null),event('b',100)],[sale('s','a',50,5000),sale('t','b',20,0)]),window);assert.equal(k.fillRate,20);assert.equal(k.excludedCapacityEvents,1)})
test('draft cancelled and past upcoming rules',()=>{const k=calculateKpis(snap([event('a',100,{status:'draft'}),event('b',100,{status:'cancelled'}),event('c',100,{status:'past',startsAt:'2026-11-20T10:00:00Z'}),event('d',100)]),window);assert.equal(k.upcoming,1);assert.equal(k.capacity,200)})
test('balance is independent of period and not double charged',()=>{const b={basis:'net',availableXof:850000,lockedXof:100000};assert.equal(calculateKpis(snap([],[],b),window).available,850000);assert.equal(calculateKpis(snap([],[],{...b,basis:'gross'}),window).available,null)})
test('empty and comparison zero',()=>{const k=calculateKpis(snap(),window);assert.equal(k.gross,0);assert.equal(k.fillRate,null);assert.equal(k.available,null);assert.equal(relativeChange(100,0),null);assert.equal(relativeChange(100,80),25);assert.equal(relativeChange(0,80),-100)})
test('invalid and duplicate data fail closed',()=>{const e=event('a',100),s=sale('s','a',1,5000);assert.throws(()=>calculateKpis(snap([e],[s,s]),window));assert.throws(()=>calculateKpis(snap([e],[{...s,refundedXof:6000}]),window));assert.throws(()=>calculateKpis(snap([e],[{...s,eventId:'missing'}]),window))})

test('buyer fee is separate across quantities and rounding',()=>{for(const price of [0,1,7,99,5000,7720])for(const quantity of [0,1,3,100]){const q=quoteTicket(price,quantity);assert.equal(q.customerTotal,price*quantity+Math.round(price*quantity*.02));assert.equal(q.organizerFee,Math.round(price*.08)*quantity);assert.equal(q.net+q.organizerFee,q.gross);assert.equal(Object.hasOwn(q,'buyerFee'),false)}})
