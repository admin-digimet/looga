const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const { execFileSync } = require('node:child_process')
const ts = require('typescript')

const root = path.resolve(__dirname, '..', '..')
const route = path.join(root, 'looga-dashboard/app/(dashboard)/wallet-preview')
const read = file => fs.readFileSync(path.join(route, file), 'utf8')
const moduleUnderTest = { exports: {} }
new Function('module', 'exports', ts.transpileModule(read('preview-access.ts'), {
  compilerOptions: { module: ts.ModuleKind.CommonJS },
}).outputText)(moduleUnderTest, moduleUnderTest.exports)
const { canViewWalletPreview } = moduleUnderTest.exports

test('only explicit local development opt-in is accepted', () => {
  assert.equal(canViewWalletPreview({ nodeEnv: 'development', enabled: '1' }), true)
  for (const env of [
    {}, {nodeEnv:'development'}, {nodeEnv:'development',enabled:'0'},
    {nodeEnv:'development',enabled:'true'}, {nodeEnv:'test',enabled:'1'},
    {nodeEnv:'production',enabled:'1'}, {nodeEnv:'production'},
    {nodeEnv:'development',enabled:'1',vercel:'1'},
    {nodeEnv:'development',enabled:'1',vercel:''},
    {nodeEnv:'development',enabled:'1',vercelEnv:'preview'},
    {nodeEnv:'development',enabled:'1',vercelEnv:'production'},
    {nodeEnv:'development',enabled:'1',vercelEnv:'development'},
    {nodeEnv:'development',enabled:'1',vercelEnv:''},
  ]) assert.equal(canViewWalletPreview(env), false, JSON.stringify(env))
})

test('server page gates content, requests no indexing and imports no financial data', () => {
  const page = read('page.tsx')
  assert.match(page, /export const dynamic = 'force-dynamic'/)
  assert.match(page, /robots: \{ index: false, follow: false \}/)
  assert.match(page, /if \(!canViewWalletPreview\([\s\S]*?\)\) notFound\(\)/)
  assert.match(page, /process\.env\.LOOGA_WALLET_PREVIEW/)
  assert.doesNotMatch(page, /fetch\s*\(|\/api\/payouts|createAdminClient|createClient|supabase|geniuspay|fixture|demo-provider|use client/i)
  assert.doesNotMatch(page, /<button|<form|<input|\bFCFA\b/)
})

// This checker deliberately accepts only flat, scoped rules. Unsupported selector
// structures fail closed rather than being interpreted as safe.
function assertScopedWalletCss(css) {
  // Remove comments without introducing a descendant combinator.
  const clean = css.replace(/\/\*[\s\S]*?\*\//g, '')
  assert.doesNotMatch(clean, /\/\*|\*\//, 'Unterminated CSS comment')
  const blocks = clean.split('}')
  assert.equal(blocks.pop().trim(), '', 'Unclosed CSS rule')
  assert.ok(blocks.length > 0)
  for (const block of blocks) {
    const parts = block.split('{')
    assert.equal(parts.length, 2, 'Only flat CSS rules are supported')
    for (const selector of parts[0].trim().split(',')) {
      const part = selector.trim()
      assert.match(part, /^\.looga-wallet(?:\s|$)/)
      // Keep this flat-rule checker conservative: sibling combinators and
      // functional selectors are unsupported and must not escape the root.
      assert.doesNotMatch(part, /[+~()|\\]/)
    }
  }
}

test('every dedicated CSS selector is scoped to the wallet root', () => {
  assertScopedWalletCss(read('wallet.css'))
})

test('CSS comments do not hide unscoped rules or create false positives', () => {
  for (const css of [
    '/* A comment, with { } */ .looga-wallet { color: red; }',
    '.looga-wallet h1, /* note */ .looga-wallet p { color: red; }',
    '.looga-wallet { color: red; } /* trailing comment */',
  ]) assert.doesNotThrow(() => assertScopedWalletCss(css))
  for (const css of [
    '/* .looga-wallet */ body { color: red; }',
    '.looga-wallet h1, /* note */ body { color: red; }',
    '.looga-wallet { color: red; } /* note */ body { color: red; }',
    '.looga-wallet /* note */ + body { color: red; }',
    '.looga-wallet ~ body { color: red; }',
    '.looga-wallet { color: red; } /* unclosed',
    '.looga-wallet { body { color: red; } }',
  ]) assert.throws(() => assertScopedWalletCss(css))
})

test('existing navigation contains no link to the isolated route', () => {
  const source = fs.readFileSync(path.join(root,'looga-dashboard/components/layout/HybridNavigation.tsx'),'utf8')
  assert.doesNotMatch(source, /wallet-preview/)
  assert.match(source, /href:'\/payouts'/)
})

test('R23.01–R23.05 exact changed-file perimeter relative to audited baseline', () => {
  const base = '07971a0f500b16849dd1101d164d370a71eb8485'
  const expected = [
    '.github/workflows/organizer-dashboard-recipe.yml',
    '.github/workflows/organizer-events-recipe.yml',
    '.github/workflows/organizer-wallet-recipe.yml',
    'looga-dashboard/app/(dashboard)/wallet-preview/page.tsx',
    'looga-dashboard/app/(dashboard)/wallet-preview/preview-access.ts',
    'looga-dashboard/app/(dashboard)/wallet-preview/wallet.css',
    'looga-dashboard/lib/wallet/README.md',
    'looga-dashboard/tests/wallet-browser.cjs',
    'looga-dashboard/tests/wallet-isolation.cjs',
    'looga-dashboard/lib/wallet/types.ts',
    'looga-dashboard/lib/wallet/validation.ts',
    'looga-dashboard/tests/wallet-validation.cjs',
    'looga-dashboard/lib/wallet/adapter.ts',
    'looga-dashboard/lib/wallet/selectors.ts',
    'looga-dashboard/lib/wallet/formatters.ts',
    'looga-dashboard/tests/wallet-adapter.cjs',
    'looga-dashboard/tests/wallet-selectors.cjs',
    'looga-dashboard/lib/wallet/provider.ts',
    'looga-dashboard/hooks/wallet/useWallet.ts',
    'looga-dashboard/tests/wallet-provider.cjs',
    'looga-dashboard/tests/wallet-provider-probe.txt',
    'looga-dashboard/components/wallet/WalletHeader.tsx',
    'looga-dashboard/components/wallet/WalletOverview.tsx',
    'looga-dashboard/components/wallet/WalletShell.tsx',
  ].sort()
  const changed = execFileSync('git',['diff','--name-only',base,'HEAD'],{cwd:root,encoding:'utf8'}).trim().split('\n').filter(Boolean).sort()
  assert.deepEqual(changed,expected)
  const protectedPaths = [
    'looga-dashboard/app/(dashboard)/payouts',
    'looga-dashboard/app/api',
    'looga-dashboard/lib/payouts.ts',
    'looga-dashboard/lib/supabase',
    'looga-dashboard/app/(dashboard)/page.tsx',
    'looga-dashboard/app/(dashboard)/events',
    'looga-dashboard/components/layout',
    'looga-webapp','looga-client','looga-scan','back-office','packages',
  ]
  assert.equal(execFileSync('git',['diff','--name-only',base,'HEAD','--',...protectedPaths],{cwd:root,encoding:'utf8'}).trim(),'')
})


test('R23.02 exact incremental perimeter and pure contracts', () => {
  const base = '776423518da831d6a9c112a5f0e932bb77a66955'
  const expected = [".github/workflows/organizer-wallet-recipe.yml","looga-dashboard/lib/wallet/types.ts","looga-dashboard/lib/wallet/validation.ts","looga-dashboard/tests/wallet-isolation.cjs","looga-dashboard/tests/wallet-validation.cjs"].sort()
  const changed = execFileSync('git',['diff','--name-only',base,'d8d61c639bb2e52d3ccfa157103dcd1ecc6f5978'],{cwd:root,encoding:'utf8'}).trim().split('\n').filter(Boolean).sort()
  assert.deepEqual(changed,expected)
  for (const name of ['types.ts','validation.ts']) {
    const source = fs.readFileSync(path.join(root,'looga-dashboard/lib/wallet',name),'utf8')
    assert.doesNotMatch(source, /fetch\s*\(|\/api\/|supabase|geniuspay|use client|process\.env/i)
    const ast = ts.createSourceFile(name,source,ts.ScriptTarget.Latest,true)
    for (const node of ast.statements) if (ts.isImportDeclaration(node)) assert.equal(node.moduleSpecifier.text,'./types')
  }
})


test('R23.03 exact incremental perimeter and isolated financial selectors', () => {
  const base = 'd8d61c639bb2e52d3ccfa157103dcd1ecc6f5978'
  const expected = [".github/workflows/organizer-wallet-recipe.yml","looga-dashboard/lib/wallet/adapter.ts","looga-dashboard/lib/wallet/formatters.ts","looga-dashboard/lib/wallet/selectors.ts","looga-dashboard/tests/wallet-adapter.cjs","looga-dashboard/tests/wallet-isolation.cjs","looga-dashboard/tests/wallet-selectors.cjs"].sort()
  const changed = execFileSync('git',['diff','--name-only',base,'2ca5bf9594f36a51c6dd00adc91940172cf17048'],{cwd:root,encoding:'utf8'}).trim().split('\n').filter(Boolean).sort()
  assert.deepEqual(changed,expected)
  for (const name of ['adapter.ts','selectors.ts','formatters.ts']) {
    const source = fs.readFileSync(path.join(root,'looga-dashboard/lib/wallet',name),'utf8')
    assert.doesNotMatch(source, /fetch\s*\(|\/api\/|supabase|geniuspay|use client|process\.env|computeOrganizerBalance/i)
    const ast = ts.createSourceFile(name,source,ts.ScriptTarget.Latest,true)
    for (const node of ast.statements) if (ts.isImportDeclaration(node)) {
      assert.ok(['./types','./validation','../payouts'].includes(node.moduleSpecifier.text))
      if (node.moduleSpecifier.text === '../payouts') {
        assert.equal(name,'adapter.ts')
        assert.ok(node.importClause.namedBindings.elements.every(e=>['commissionFor','netAfterCommission'].includes(e.name.text)))
      }
    }
  }
})


test('R23.04 exact perimeter and provider has no real transport or persistence', () => {
  const base = '2ca5bf9594f36a51c6dd00adc91940172cf17048'
  const expected = [".github/workflows/organizer-wallet-recipe.yml","looga-dashboard/hooks/wallet/useWallet.ts","looga-dashboard/lib/wallet/provider.ts","looga-dashboard/lib/wallet/types.ts","looga-dashboard/tests/wallet-browser.cjs","looga-dashboard/tests/wallet-isolation.cjs","looga-dashboard/tests/wallet-provider-probe.txt","looga-dashboard/tests/wallet-provider.cjs"].sort()
  const changed = execFileSync('git',['diff','--name-only',base,'ed4a2d07e6b5675f42a3da92b1385e1d95d1ba22'],{cwd:root,encoding:'utf8'}).trim().split('\n').filter(Boolean).sort()
  assert.deepEqual(changed,expected)
  for (const name of ['lib/wallet/provider.ts','hooks/wallet/useWallet.ts']) {
    const source = fs.readFileSync(path.join(root,'looga-dashboard',name),'utf8')
    assert.doesNotMatch(source, /\bfetch\s*\(|\/api\/|supabase|geniuspay|localStorage|sessionStorage|indexedDB|document\.cookie|XMLHttpRequest|axios|computeOrganizerBalance/i)
    const ast = ts.createSourceFile(name,source,ts.ScriptTarget.Latest,true)
    for (const node of ast.statements) if (ts.isImportDeclaration(node)) assert.ok(['react','./adapter','./types','./validation','../../lib/wallet/provider','../../lib/wallet/types'].includes(node.moduleSpecifier.text))
  }
  assert.equal(fs.existsSync(path.join(route,'provider-probe')),false)
})


test('R23.04.01 CI-only correction and exact probe allowlists', () => {
  const base = 'ed4a2d07e6b5675f42a3da92b1385e1d95d1ba22'
  const expected = [".github/workflows/organizer-dashboard-recipe.yml",".github/workflows/organizer-events-recipe.yml","looga-dashboard/tests/wallet-isolation.cjs"]
  const changed = execFileSync('git',['diff','--name-only',base,'00733e8406e0ebe842ff324594c62c7dfce46ce8'],{cwd:root,encoding:'utf8'}).trim().split('\n').filter(Boolean).sort()
  assert.deepEqual(changed,expected)
  for (const file of ['.github/workflows/organizer-dashboard-recipe.yml','.github/workflows/organizer-events-recipe.yml']) {
    const previous = execFileSync('git',['show',base+':'+file],{cwd:root,encoding:'utf8'})
    const current = fs.readFileSync(path.join(root,file),'utf8')
    const trigger = "      - 'looga-dashboard/tests/wallet-*.cjs'"
    const pattern = "|^\\.github/workflows/organizer-wallet-recipe\\.yml$'"
    assert.equal(current,previous.replace(trigger,()=>trigger+"\n      - 'looga-dashboard/tests/wallet-provider-probe.txt'").replace(pattern,()=>"|^looga-dashboard/tests/wallet-provider-probe\\.txt$"+pattern))
    const allowed = new RegExp(current.match(/if grep -Ev '([^']+)'/)[1])
    assert.equal(allowed.test('looga-dashboard/tests/wallet-provider-probe.txt'),true)
    for (const forbidden of ['looga-dashboard/tests/wallet-provider-probe.txt.bak','looga-dashboard/tests/wallet-other-probe.txt','looga-dashboard/app/api/payouts/route.ts','looga-dashboard/app/(dashboard)/payouts/page.tsx','looga-dashboard/lib/payouts.ts']) {
      assert.equal(allowed.test(forbidden),false,forbidden)
    }
  }
})


test('R23.05 exact incremental perimeter and static server shell', () => {
  const base = '00733e8406e0ebe842ff324594c62c7dfce46ce8'
  const expected = ["looga-dashboard/app/(dashboard)/wallet-preview/page.tsx","looga-dashboard/app/(dashboard)/wallet-preview/wallet.css","looga-dashboard/components/wallet/WalletHeader.tsx","looga-dashboard/components/wallet/WalletOverview.tsx","looga-dashboard/components/wallet/WalletShell.tsx","looga-dashboard/tests/wallet-browser.cjs","looga-dashboard/tests/wallet-isolation.cjs"]
  const changed = execFileSync('git',['diff','--name-only',base,'0e618e4b4d343b7ce42cf256e2e0eb095d4977a3'],{cwd:root,encoding:'utf8'}).trim().split('\n').filter(Boolean).sort()
  assert.deepEqual(changed,expected)
  const original = execFileSync('git',['show',base+':looga-dashboard/app/(dashboard)/wallet-preview/page.tsx'],{cwd:root,encoding:'utf8'})
  const gate = /if \(!canViewWalletPreview\([\s\S]*?\)\) notFound\(\)/
  assert.equal(read('page.tsx').match(gate)[0],original.match(gate)[0])
  assert.match(read('page.tsx'),/return <WalletShell \/>/)
  const components = path.join(root,'looga-dashboard/components/wallet')
  const imports = { 'WalletShell.tsx':['./WalletHeader','./WalletOverview'], 'WalletHeader.tsx':[], 'WalletOverview.tsx':[] }
  for (const [name,allowed] of Object.entries(imports)) {
    const source = fs.readFileSync(path.join(components,name),'utf8')
    assert.doesNotMatch(source, /fetch\s*\(|\/api\/|supabase|geniuspay|use client|useWallet|localStorage|sessionStorage|<button|<input|<form|<a\s|<main|role="button"|onClick|FCFA/i)
    const ast = ts.createSourceFile(name,source,ts.ScriptTarget.Latest,true,ts.ScriptKind.TSX)
    assert.deepEqual(ast.statements.filter(ts.isImportDeclaration).map(n=>n.moduleSpecifier.text).sort(),allowed.sort())
  }
  const header=fs.readFileSync(path.join(components,'WalletHeader.tsx'),'utf8')
  assert.match(header,/<h1>Portefeuille<\/h1>/)
  assert.match(header,/<p>Ton centre financier Looga\.<\/p>/)
  const overview=fs.readFileSync(path.join(components,'WalletOverview.tsx'),'utf8')
  assert.match(overview,/<h2 id="wallet-overview-title">Vue d’ensemble<\/h2>/)
  assert.match(overview,/<h3>Informations financières indisponibles<\/h3>/)
})


test('R23.05.01 changes the CSS checker only', () => {
  const base = '0e618e4b4d343b7ce42cf256e2e0eb095d4977a3'
  const changed = execFileSync('git',['diff','--name-only',base,'HEAD'],{cwd:root,encoding:'utf8'}).trim().split('\n').filter(Boolean)
  assert.deepEqual(changed,['looga-dashboard/tests/wallet-isolation.cjs'])
})
