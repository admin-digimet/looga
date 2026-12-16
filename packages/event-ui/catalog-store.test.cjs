const ts = require('typescript'),
  fs = require('fs'),
  path = require('path'),
  test = require('node:test'),
  assert = require('node:assert/strict')
test('CAT05 guest transfer: network failure, second account, retry and remote deletion on another device', async () => {
  const a = 'aaaaaaaa-0000-4000-8000-000000000001',
    b = 'bbbbbbbb-0000-4000-8000-000000000001',
    e = 'eeeeeeee-0000-4000-8000-000000000001'
  const remote = new Map([
    [a, new Set()],
    [b, new Set()],
  ])
  let offline = false
  function device() {
    let auth = {},
      refresh
    const cache = new Map(),
      storage = {
        getItem: (k) => cache.get(k) ?? null,
        setItem: (k, v) => cache.set(k, v),
        removeItem: (k) => cache.delete(k),
      }
    function load(file) {
      const mod = { exports: {} }
      const source = ts.transpileModule(fs.readFileSync(file + '.ts', 'utf8'), {
        compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
      }).outputText
      const resolve = (name) =>
        name === 'zustand'
          ? require('zustand')
          : name === './authStore'
            ? { useAuthStore: { getState: () => auth, subscribe: (f) => (refresh = f) } }
            : name === '../api/favorites'
              ? {
                  favoritesRemoteEnabled: true,
                  favoritesApi: {
                    async read(id) {
                      return [...remote.get(id)]
                    },
                    async write(id, op) {
                      if (offline) throw Error()
                      remote.get(id)[op.present ? 'add' : 'delete'](op.eventId)
                    },
                  },
                }
              : load(path.resolve(path.dirname(file), name))
      new Function('exports', 'require', 'localStorage', 'window', 'navigator', source)(
        mod.exports,
        resolve,
        storage,
        { addEventListener() {} },
        { locks: { request: (_k, _o, f) => f() } },
      )
      return mod.exports
    }
    const state = load(path.resolve(__dirname, '../../looga-webapp/lib/store/savedStore')).useSavedStore
      .getState
    return {
      state,
      async login(id) {
        auth = { isAuthenticated: !!id, user: { id } }
        refresh()
        await state().sync()
      },
    }
  }
  const one = device(),
    two = device()
  await one.state().toggle(e)
  await one.login(a)
  assert.equal(one.state().recoveryCount, 1)
  offline = true
  assert(await one.state().recoverLocal())
  await one.state().sync()
  assert.equal(one.state().status, 'error')
  await one.login(b)
  assert.equal(one.state().recoveryCount, 0)
  assert.deepEqual(one.state().saved, [])
  offline = false
  await one.login(a)
  await two.login(a)
  assert.deepEqual(two.state().saved, [e])
  await two.state().toggle(e)
  await two.state().sync()
  await one.login(null)
  assert.deepEqual(one.state().saved, [])
  await one.login(a)
  assert.deepEqual(one.state().saved, [])
  assert.equal(one.state().recoveryCount, 0)
})
