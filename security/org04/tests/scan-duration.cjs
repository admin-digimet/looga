const assert = require('node:assert/strict'),
  ts = require('typescript'),
  fs = require('fs')
let minute = 0,
  renewals = 0,
  tick,
  stop,
  deadline = 15,
  network = true,
  allowed = true,
  used = false,
  fresh = false
const staff = { user: { id: 'staff' } },
  state = {
    clearEvent() {
      this.activeEvent = null
    },
    setOffline(v) {
      this.offline = v
    },
  }
const mock = {
  auth: {
    async getUser() {
      if (!network) throw Error('offline')
      return { data: { user: { id: 'actor' } } }
    },
    async refreshSession() {
      fresh = true
      return this.getUser()
    },
  },
  async rpc(fn, q) {
    if (!allowed || minute >= deadline) return { error: {} }
    if (fn === 'renew_scan_binding') {
      assert(fresh && deadline - minute <= 6)
      renewals++
      fresh = false
      deadline = minute + 15
    }
    if (fn === 'scan_online') {
      const status = used ? 'already_used' : 'valid'
      used = true
      return { data: { status } }
    }
    return {
      data: {
        binding: 'lease',
        org: 'org',
        version: 1,
        until: new Date(deadline * 60000).toISOString(),
      },
    }
  },
}
const modules = {
  '@/lib/supabase/client': { supabase: mock },
  '@/lib/store/authStore': { useAuthStore: { getState: () => staff } },
  'expo-modules-core': { uuid: { v4: () => crypto.randomUUID() } },
  'react-native': {},
  react: { useEffect: (f) => (stop = f()) },
  '@tanstack/react-query': { useQueryClient: () => ({ clear() {} }) },
  '@/lib/store/scanStore': {
    useScanStore: { getState: () => state, setState: (v) => Object.assign(state, v) },
  },
}
function load(file) {
  const out = {},
    code = ts.transpileModule(fs.readFileSync('looga-scan/' + file + '.ts', 'utf8'), {
      compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
    }).outputText
  new Function('exports', 'require', 'Date', 'setInterval', 'clearInterval', 'setTimeout', code)(
    out,
    (k) => modules[k],
    class extends Date {
      static now() {
        return minute * 60000
      }
    },
    (f, ms) => {
      assert.equal(ms, 240000)
      tick = f
    },
    () => {},
    () => 0,
  )
  return out
}
const api = (modules['@/lib/api/scan'] = load('lib/api/scan')),
  hook = load('hooks/useOfflineSync')
async function start(id) {
  stop?.()
  state.activeEvent = { id }
  hook.useOfflineSync(id)
  await new Promise((r) => setImmediate(r))
}
;(async () => {
  await start('A')
  for (minute = 4; minute <= 240; minute += 4) await tick()
  assert.equal(renewals, 20)
  assert.equal(state.offline, false)
  console.log('PASS 240 minutes simulated, 60 ticks, 20 renewals')
  assert.equal((await api.scanApi.verify('qr', 'A')).status, 'valid')
  assert.equal((await api.scanApi.verify('qr', 'A')).status, 'already_used')
  const scope = state.scope
  state.scanHistory = [1]
  await start('B')
  assert.notEqual(scope, state.scope)
  assert.equal(state.scanHistory.length, 0)
  network = false
  await tick()
  assert.equal(state.activeEvent, null)
  assert(state.offline)
  await assert.rejects(api.scanApi.syncOffline([]))
  network = true
  await start('B')
  assert(!state.offline)
  allowed = false
  await tick()
  assert.equal(state.activeEvent, null)
  await assert.rejects(api.scanApi.verify('qr', 'B'))
  console.log('PASS duplicate, event switch, offline, queue blocked, reconnect, revoked')
})()
