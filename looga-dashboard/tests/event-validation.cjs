// Run from looga-dashboard: node --test tests/event-validation.cjs
// Compile the pure TypeScript validator in memory; no database or network.
const { test } = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const ts = require('typescript')
const source = fs.readFileSync(path.join(__dirname,'../lib/api/validateEvent.ts'),'utf8')
const js = ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText
const exportsObject = {}
const catalog = {}
const catalogSource = fs.readFileSync(path.join(__dirname,'../../packages/event-ui/category-catalog.ts'),'utf8')
new Function('exports',ts.transpileModule(catalogSource,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText)(catalog)
new Function('exports','require',js)(exportsObject, name => {
  assert.equal(name,'../../../packages/event-ui/category-catalog')
  return catalog
})
const {validateEventDateTime,validateTicketTypes,validateEventCreate}=exportsObject
const ticket={name:'Standard',price:5000,stock_total:100}
const base={title:'Festival',description:'Description',category:'festival',event_date:'2027-01-15',event_time:'20:00',location_name:'Salle',location_url:'https://www.google.com/maps',image_url:'https://example.com/cover.webp',status:'published',ticket_types:[ticket]}
test('calendar dates and time',()=>{
  assert.equal(validateEventDateTime('2028-02-29','23:59'),null)
  for(const date of ['2027-02-29','2027-04-31','2027-13-01','0000-01-01','']) assert.ok(validateEventDateTime(date,'12:00'))
  for(const time of ['24:00','12:60','']) assert.ok(validateEventDateTime('2027-01-15',time))
})
test('paid and free ticket definitions',()=>{
  assert.equal(validateTicketTypes([ticket,{...ticket,price:0}],true),null)
  for(const value of [null,[],[null],[{}],[{...ticket,price:-1}],[{...ticket,price:1.5}],[{...ticket,stock_total:0}],[{...ticket,stock_total:1.5}],[{...ticket,name:' '}],[{...ticket,price:'5000'}]]) assert.ok(validateTicketTypes(value,true))
})
test('publication conditions',()=>{
  assert.equal(validateEventCreate(base),null)
  for(const patch of [{title:' '},{title:'x'.repeat(101)},{description:''},{image_url:''},{status:'scheduled'},{location_url:'javascript:alert(1)'},{location_url:'http://example.com'},{ticket_types:[]}]) assert.ok(validateEventCreate({...base,...patch}))
  assert.equal(validateEventCreate({...base,status:'draft',description:'',image_url:''}),null)
})
test('CAT01 validates canonical and historical categories',()=>{
  for(const category of ['concerts','theatre','soirees','festival','autre']) assert.equal(validateEventCreate({...base,category}),null)
  for(const category of ['unknown',null,42]) assert.ok(validateEventCreate({...base,category}))
})
