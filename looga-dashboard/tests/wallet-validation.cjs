const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const ts = require('typescript')
const root = path.join(__dirname, '..', 'lib', 'wallet')
const cache = new Map()
function load(name) {
  assert.ok(['types', 'validation'].includes(name))
  if (cache.has(name)) return cache.get(name)
  const module = { exports: {} }
  const source = fs.readFileSync(path.join(root, name + '.ts'), 'utf8')
  const code = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 } }).outputText
  new Function('module', 'exports', 'require', code)(module, module.exports, dep => {
    assert.equal(dep, './types')
    return load('types')
  })
  cache.set(name, module.exports)
  return module.exports
}
const { isXofAmount, isWalletTimestamp, validatePayoutsResponse, validatePayoutRequest } = load('validation')
const { PAYOUT_METHODS, PAYOUT_STATUSES } = load('types')
const zero = () => ({ revenue_total: 0, paid_out: 0, locked: 0, available: 0 })
const request = (patch = {}) => ({
  id: 'test-id', amount: 1000, method: 'wave', phone_number: null, bank_details: null,
  status: 'pending', admin_note: null, reviewed_at: null, paid_at: null,
  created_at: '2026-12-03T12:00:00.123456+00:00', ...patch
})
const response = (patch = {}) => ({ balance: zero(), requests: [], ...patch })
test('real zero and empty history are valid; missing data is not zero', () => {
  assert.deepEqual(validatePayoutsResponse(response()), { ok: true, value: response() })
  for (const value of [null, undefined, [], {}, { requests: [] }, response({balance:null}), response({requests:null}), {balance:zero()}]) {
    const result = validatePayoutsResponse(value)
    assert.equal(result.ok, false)
    assert.equal('value' in result, false)
  }
})
test('all balance fields mandatory, safe integer, nonnegative', () => {
  for (const key of Object.keys(zero())) {
    const omitted = zero(); delete omitted[key]
    assert.equal(validatePayoutsResponse(response({balance:omitted})).ok, false)
    for (const value of [-1,-0,0.1,NaN,Infinity,-Infinity,Number.MAX_SAFE_INTEGER+1,'1',null,undefined]) {
      assert.equal(validatePayoutsResponse(response({balance:{...zero(),[key]:value}})).ok,false)
      assert.equal(isXofAmount(value),false)
    }
  }
  assert.equal(isXofAmount(Number.MAX_SAFE_INTEGER),true)
  assert.equal(isXofAmount(0),true)
})
test('inconsistent source balances are not silently corrected', () => {
  const value = response({balance:{revenue_total:1,paid_out:2,locked:1,available:0}})
  assert.deepEqual(validatePayoutsResponse(value), {ok:true,value})
})
test('existing payout methods and statuses accepted', () => {
  for (const method of PAYOUT_METHODS) for (const status of PAYOUT_STATUSES) {
    assert.equal(validatePayoutRequest(request({method,status})).ok,true)
  }
})
test('mandatory fields and invalid methods, statuses, identifiers, text', () => {
  for (const key of Object.keys(request())) {
    const value = request(); delete value[key]
    assert.equal(validatePayoutRequest(value).ok,false,key)
  }
  for (const patch of [{status:'completed'},{method:'cash'},{id:''},{id:'   '},{id:' test'},{id:1},{bank_details:[]},{bank_details:{account:123}},{phone_number:12},{admin_note:12}]) {
    assert.equal(validatePayoutRequest(request(patch)).ok,false)
  }
})
test('payout amount must be positive and safe', () => {
  for (const amount of [0,-0,-1,0.5,NaN,Infinity,Number.MAX_SAFE_INTEGER+1,'1000',null]) assert.equal(validatePayoutRequest(request({amount})).ok,false)
  assert.equal(validatePayoutRequest(request({amount:Number.MAX_SAFE_INTEGER})).ok,true)
})
test('timestamps require timezone and actual calendar date', () => {
  for (const date of ['2024-02-29T00:00:00Z','2026-12-03T12:00:00.123456+00:00','2026-12-03T12:00:00-05:00']) assert.equal(isWalletTimestamp(date),true)
  for (const date of ['2026-02-29T00:00:00Z','2026-04-31T12:00:00Z','2026-13-01T00:00:00Z','2026-01-01T24:00:00Z','2026-01-01T00:60:00Z','2026-01-01T00:00:00+24:00','2026-01-01T00:00:00','2026-01-01','not-a-date','',null]) {
    assert.equal(isWalletTimestamp(date),false)
    for (const field of ['created_at','reviewed_at','paid_at']) {
      if (field !== 'created_at' && date === null) continue
      assert.equal(validatePayoutRequest(request({[field]:date})).ok,false)
    }
  }
})
test('duplicate identifiers or malformed rows reject response', () => {
  assert.deepEqual(validatePayoutsResponse(response({requests:[request(),request()]})),{ok:false,issue:{path:'requests[1].id',code:'duplicate_id'}})
  assert.equal(validatePayoutsResponse(response({requests:[request(),null]})).ok,false)
  assert.equal(validatePayoutsResponse(response({requests:[request(),request({id:'other-id'})]})).ok,true)
})
test('nullable fields and known bank fields preserved; extras discarded', () => {
  const result = validatePayoutRequest(request({method:'bank_transfer',bank_details:{holder:'Test',bank:'Test',account:'0000',extra:'discard'},extra:'discard'}))
  assert.equal(result.ok,true)
  assert.equal('extra' in result.value,false)
  assert.equal('extra' in result.value.bank_details,false)
  assert.equal(result.value.phone_number,null)
})
test('errors do not echo raw personal data', () => {
  const result = validatePayoutRequest(request({method:'private-test-value'}))
  assert.equal(result.ok,false)
  assert.equal(JSON.stringify(result).includes('private-test-value'),false)
})
