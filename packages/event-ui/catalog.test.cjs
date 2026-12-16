const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),ts=require('typescript')
const load=name=>{const m={exports:{}};new Function('module','exports','require',ts.transpileModule(fs.readFileSync(path.join(__dirname,name+'.ts'),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText)(m,m.exports,p=>load(p));return m.exports}
const cat=load('category-catalog')
test('CAT01: 23 historical keys each resolve once and unknown input is rejected',()=>{
 const keys=cat.CATEGORY_GROUPS.flatMap(g=>g.keys)
 assert.equal(keys.length,23);assert.equal(new Set(keys).size,23)
 assert.equal(cat.categoryGroup('invented'),undefined)
 for(const g of cat.CATEGORY_GROUPS)for(const key of g.keys)assert.equal(cat.categoryValue(key),g.value)
})
test('CAT01: search labels, accents and historical slugs',()=>{
 assert.deepEqual(cat.searchCategoryKeys('soiree'),['soirees'])
 assert.ok(cat.searchCategoryKeys('Live').includes('humour'))
 assert.deepEqual(cat.searchCategoryKeys('théâtre'),['theatre'])
 assert.deepEqual(cat.searchCategoryKeys('x),status.eq.draft'),[])
})
test('CAT02: authorized cities, legacy spelling and secret placeholder',()=>{
 const {CITIES,normalizeCity,splitExistingLocation}=load('city-catalog')
 assert.deepEqual([...CITIES].sort(),['Abidjan','Assinie','Grand-Bassam'])
 assert.equal(normalizeCity('Grand Bassam'),'Grand-Bassam')
 assert.equal(normalizeCity('Bouaké'),'')
 assert.equal(splitExistingLocation('Lieu tenu secret').city,'')
})
