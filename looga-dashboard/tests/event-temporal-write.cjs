const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),ts=require('typescript')
const cache=new Map()
function load(file){file=path.resolve(file);if(cache.has(file))return cache.get(file).exports;const m={exports:{}};cache.set(file,m);const code=ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2017}}).outputText;new Function('module','exports','require',code)(m,m.exports,p=>{const b=path.resolve(path.dirname(file),p);return load(fs.existsSync(b+'.ts')?b+'.ts':path.join(b,'index.ts'))});return m.exports}
const {normalizeEventWrite}=load(path.join(__dirname,'../lib/api/eventTemporalWrite.ts'))
const old={event_date:'2026-12-19',event_time:'22:00',timezone:'Africa/Abidjan'}
test('legacy create fills canonical start',()=>{const r=normalizeEventWrite(old);assert.equal(r.ok,true);assert.equal(r.fields.start_at,'2026-12-19T22:00:00.000Z');assert.equal(r.fields.end_at,null)})
test('canonical create and overnight end',()=>{const r=normalizeEventWrite({start_at:'2026-12-19T22:00:00Z',end_at:'2026-12-20T05:00:00Z'});assert.equal(r.ok,true);assert.equal(r.fields.event_date,old.event_date)})
test('legacy update moves start and preserves end',()=>{const r=normalizeEventWrite({event_time:'23:00'},{...old,start_at:'2026-12-19T22:00:00Z',end_at:'2026-12-20T05:00:00Z'});assert.equal(r.ok,true);assert.equal(r.fields.start_at,'2026-12-19T23:00:00.000Z')})
test('negative duration and mismatched dual fields rejected',()=>{assert.equal(normalizeEventWrite({...old,end_at:'2026-12-19T21:00:00Z'}).ok,false);assert.equal(normalizeEventWrite({...old,start_at:'2026-12-19T23:00:00Z'}).ok,false)})
test('invalid zone and null canonical start rejected',()=>{assert.equal(normalizeEventWrite({...old,timezone:'Bad/Zone'}).ok,false);assert.equal(normalizeEventWrite({...old,start_at:null}).ok,false)})

test('dual input rejects seconds mismatch',()=>assert.equal(normalizeEventWrite({...old,event_time:'22:00:01',start_at:'2026-12-19T22:00:00Z'}).ok,false));
test('end-only edit preserves current start',()=>{const r=normalizeEventWrite({end_at:'2026-12-20T06:00:00Z'},{...old,start_at:'2026-12-19T22:00:00Z'});assert.equal(r.ok,true);assert.equal(r.fields.start_at,'2026-12-19T22:00:00.000Z');assert.equal(r.fields.end_at,'2026-12-20T06:00:00.000Z')});
