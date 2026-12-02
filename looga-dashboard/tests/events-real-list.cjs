const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),ts=require('typescript')
const m={exports:{}}
new Function('module','exports',ts.transpileModule(fs.readFileSync('lib/events/real-list.ts','utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS}}).outputText)(m,m.exports)
const {stockMetrics,eventStart,choosePriority}=m.exports
test('stock is not invented when missing or inconsistent',()=>{assert.equal(stockMetrics({}),null);assert.equal(stockMetrics({ticket_types:[{stock_total:10,stock_remaining:11}]}),null);assert.deepEqual(stockMetrics({ticket_types:[{stock_total:10,stock_remaining:3}]}),{capacity:10,remaining:3,allocated:7,fill:70})})
test('priority only for published future events',()=>{const e={id:'a',status:'published',event_date:'2027-01-01',event_time:'19:00'};assert.equal(eventStart(e),Date.parse('2027-01-01T19:00:00Z'));assert.equal(choosePriority([e],Date.parse('2026-12-02')).id,'a');assert.equal(choosePriority([e],Date.parse('2027-01-02')),null);assert.equal(choosePriority([{...e,status:'draft'}],0),null)})
