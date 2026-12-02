const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const ts = require('typescript')
const src = fs.readFileSync('lib/events/preview-access.ts','utf8')
const mod = { exports: {} }
new Function('module','exports',ts.transpileModule(src,{compilerOptions:{module:ts.ModuleKind.CommonJS}}).outputText)(mod,mod.exports)
const { canViewEventsPreview } = mod.exports
test('local development allowed',()=>assert.equal(canViewEventsPreview({nodeEnv:'development'}),true))
test('only named preview allowed',()=>{
 assert.equal(canViewEventsPreview({nodeEnv:'production',vercelEnv:'preview',branch:'feature/pro-event-studio'}),true)
 for(const branch of [undefined,'main','other']) assert.equal(canViewEventsPreview({vercelEnv:'preview',branch}),false)
})
test('production and unknown environments fail closed',()=>{
 for(const env of [{},{nodeEnv:'production'},{nodeEnv:'development',vercelEnv:'production'},{nodeEnv:'development',vercelEnv:'unknown'}]) assert.equal(canViewEventsPreview(env),false)
})
