const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const { execFileSync } = require('node:child_process')
const ts = require('typescript')

const overviewBeforeVigilance = source => source.replace("import WalletAlerts from './WalletAlerts'\n",'').replace("    <WalletAlerts state={state} balance={view.balance}/>\n",'')
const root = path.resolve(__dirname, '..', '..')
const route = path.join(root, 'looga-dashboard/app/(dashboard)/wallet-preview')
const read = file => fs.readFileSync(path.join(route, file), 'utf8')
function reconstructedWalletCss(){
  const parts=read('wallet-rich.css').split(/\/\* R23\.19\.05 deferred segment \d+ \*\/\n/).slice(1)
  assert.equal(parts.length,4)
  let css=read('wallet.css')
  for(let i=0;i<parts.length;i++){
    const marker='/* R23.19.05 deferred segment '+(i+1)+' */\n'
    assert.equal(css.split(marker).length,2)
    css=css.replace(marker,()=>parts[i])
  }
  return css
}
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
  assertScopedWalletCss(read('wallet-rich.css'))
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

test('R23.01–R23.19 exact changed-file perimeter relative to audited baseline', () => {
  const base = '07971a0f500b16849dd1101d164d370a71eb8485'
  const expected = [
    '.github/workflows/organizer-dashboard-recipe.yml',
    '.github/workflows/organizer-events-recipe.yml',
    '.github/workflows/organizer-wallet-recipe.yml',
    'looga-dashboard/app/(dashboard)/wallet-preview/page.tsx',
    'looga-dashboard/app/(dashboard)/wallet-preview/preview-access.ts',
    'looga-dashboard/app/(dashboard)/wallet-preview/wallet.css',
    'looga-dashboard/app/(dashboard)/wallet-preview/wallet-rich.css',
    'looga-dashboard/lib/wallet/README.md',
    'looga-dashboard/tests/wallet-browser.cjs',
    'looga-dashboard/tests/wallet-isolation.cjs',
    'looga-dashboard/tests/wallet-lighthouse.cjs',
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
    'looga-dashboard/components/wallet/WalletPrivacyProvider.tsx',
    'looga-dashboard/components/wallet/WalletPrivacyToggle.tsx',
    'looga-dashboard/components/wallet/WalletPrivacyPanels.tsx',
    'looga-dashboard/components/wallet/WalletDeferredPanels.tsx',
    'looga-dashboard/app/(dashboard)/wallet-preview/loading.tsx',
    'looga-dashboard/app/(dashboard)/wallet-preview/error.tsx',
    'looga-dashboard/components/wallet/WalletStates.tsx',
    'looga-dashboard/hooks/wallet/useWalletResilience.ts',
    'looga-dashboard/lib/wallet/resilience.ts',
    'looga-dashboard/hooks/wallet/useWalletPrivacy.ts',
    'looga-dashboard/lib/wallet/privacy.ts',
    'looga-dashboard/components/wallet/WalletAlerts.tsx',
    'looga-dashboard/lib/wallet/vigilance.ts',
    'looga-dashboard/components/wallet/WalletShell.tsx',
    'looga-dashboard/components/wallet/WalletBalanceCard.tsx',
    'looga-dashboard/components/wallet/WithdrawalFlow.tsx',
    'looga-dashboard/components/wallet/WithdrawalReview.tsx',
    'looga-dashboard/components/wallet/WithdrawalSuccess.tsx',
    'looga-dashboard/components/wallet/WithdrawalError.tsx',
    'looga-dashboard/lib/wallet/withdrawal-confirmation.ts',
    'looga-dashboard/tests/wallet-withdrawal-confirmation.cjs',
    'looga-dashboard/components/wallet/WithdrawalAmount.tsx',
    'looga-dashboard/components/wallet/WithdrawalDestination.tsx',
    'looga-dashboard/lib/wallet/withdrawal.ts',
    'looga-dashboard/tests/wallet-withdrawal.cjs',
    'looga-dashboard/lib/wallet/balance-card.ts',
    'looga-dashboard/lib/wallet/overview.ts',
    'looga-dashboard/lib/wallet/transactions.ts',
    'looga-dashboard/lib/wallet/transaction-filters.ts',
    'looga-dashboard/lib/wallet/payout-history.ts',
    'looga-dashboard/tests/wallet-payouts.cjs',
    'looga-dashboard/tests/wallet-transaction-filters.cjs',
    'looga-dashboard/tests/wallet-transactions.cjs',
    'looga-dashboard/tests/wallet-overview.cjs',
    'looga-dashboard/tests/wallet-balance-card.cjs',
    'looga-dashboard/lib/wallet/navigation.ts',
    'looga-dashboard/components/wallet/WalletNavigation.tsx',
    'looga-dashboard/components/wallet/WalletTransactions.tsx',
    'looga-dashboard/components/wallet/WalletPayouts.tsx',
    'looga-dashboard/components/wallet/WalletAccounts.tsx',
    'looga-dashboard/components/wallet/WalletDocuments.tsx',
  ].sort()
  const changed = execFileSync('git',['diff','--name-only',base,'76f28a58e711bb9aa0ad6eff93ce54ec47cc4a5a'],{cwd:root,encoding:'utf8'}).trim().split('\n').filter(Boolean).sort()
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
  assert.equal(execFileSync('git',['diff','--name-only',base,'76f28a58e711bb9aa0ad6eff93ce54ec47cc4a5a','--',...protectedPaths],{cwd:root,encoding:'utf8'}).trim(),'')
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
    const current = execFileSync('git',['show','76f28a58e711bb9aa0ad6eff93ce54ec47cc4a5a:'+file],{cwd:root,encoding:'utf8'})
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
  const historicalPage = execFileSync('git',['show','0e618e4b4d343b7ce42cf256e2e0eb095d4977a3:looga-dashboard/app/(dashboard)/wallet-preview/page.tsx'],{cwd:root,encoding:'utf8'})
  assert.match(historicalPage,/return <WalletShell \/>/)
  const components = path.join(root,'looga-dashboard/components/wallet')
  const imports = { 'WalletShell.tsx':['./WalletHeader','./WalletOverview'], 'WalletHeader.tsx':[], 'WalletOverview.tsx':[] }
  for (const [name,allowed] of Object.entries(imports)) {
    const source = execFileSync('git',['show','0e618e4b4d343b7ce42cf256e2e0eb095d4977a3:looga-dashboard/components/wallet/'+name],{cwd:root,encoding:'utf8'})
    assert.doesNotMatch(source, /fetch\s*\(|\/api\/|supabase|geniuspay|use client|useWallet|localStorage|sessionStorage|<button|<input|<form|<a\s|<main|role="button"|onClick|FCFA/i)
    const ast = ts.createSourceFile(name,source,ts.ScriptTarget.Latest,true,ts.ScriptKind.TSX)
    assert.deepEqual(ast.statements.filter(ts.isImportDeclaration).map(n=>n.moduleSpecifier.text).sort(),allowed.sort())
  }
  const header=fs.readFileSync(path.join(components,'WalletHeader.tsx'),'utf8')
  assert.match(header,/<h1>Portefeuille<\/h1>/)
  assert.match(header,/<p>Ton centre financier Looga\.<\/p>/)
  const overview=execFileSync('git',['show','0e618e4b4d343b7ce42cf256e2e0eb095d4977a3:looga-dashboard/components/wallet/WalletOverview.tsx'],{cwd:root,encoding:'utf8'})
  assert.match(overview,/<h2 id="wallet-overview-title">Vue d’ensemble<\/h2>/)
  assert.match(overview,/<h3>Informations financières indisponibles<\/h3>/)
})


test('R23.05.01 changes the CSS checker only', () => {
  const base = '0e618e4b4d343b7ce42cf256e2e0eb095d4977a3'
  const changed = execFileSync('git',['diff','--name-only',base,'2cce9fc95adbd0fce76c32abae07d1d1671e4568'],{cwd:root,encoding:'utf8'}).trim().split('\n').filter(Boolean)
  assert.deepEqual(changed,['looga-dashboard/tests/wallet-isolation.cjs'])
})


test('R23.06 resolves only the five recognized tabs and internal destinations', () => {
  const source=fs.readFileSync(path.join(root,'looga-dashboard/lib/wallet/navigation.ts'),'utf8')
  const mod={exports:{}}
  new Function('module','exports',ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS}}).outputText)(mod,mod.exports)
  const {WALLET_TABS,resolveWalletTab,walletTabHref}=mod.exports
  assert.deepEqual(WALLET_TABS.map(t=>t.id),['overview','transactions','payouts','accounts','documents'])
  for(const {id} of WALLET_TABS) {
    assert.equal(resolveWalletTab(id),id)
    assert.equal(walletTabHref(id),id==='overview'?'/wallet-preview':'/wallet-preview?tab='+id)
  }
  for(const value of [undefined,null,'','invalid','Transactions',' transactions','https://example.com','/payouts','__proto__',['transactions'],['transactions','accounts'],{},42]) {
    assert.equal(resolveWalletTab(value),'overview')
    assert.equal(walletTabHref(value),'/wallet-preview')
  }
})

test('R23.06 exact perimeter and safe internal navigation', () => {
  const base = '2cce9fc95adbd0fce76c32abae07d1d1671e4568'
  const expected = ["looga-dashboard/app/(dashboard)/wallet-preview/page.tsx","looga-dashboard/app/(dashboard)/wallet-preview/wallet.css","looga-dashboard/components/wallet/WalletAccounts.tsx","looga-dashboard/components/wallet/WalletDocuments.tsx","looga-dashboard/components/wallet/WalletNavigation.tsx","looga-dashboard/components/wallet/WalletPayouts.tsx","looga-dashboard/components/wallet/WalletShell.tsx","looga-dashboard/components/wallet/WalletTransactions.tsx","looga-dashboard/lib/wallet/navigation.ts","looga-dashboard/tests/wallet-browser.cjs","looga-dashboard/tests/wallet-isolation.cjs"]
  const changed=execFileSync('git',['diff','--name-only',base,'4b9d8c533330a4eb1aead38f656d6dbadd37a9dc'],{cwd:root,encoding:'utf8'}).trim().split('\n').filter(Boolean).sort()
  assert.deepEqual(changed,expected)
  const page=read('page.tsx')
  const old=execFileSync('git',['show',base+':looga-dashboard/app/(dashboard)/wallet-preview/page.tsx'],{cwd:root,encoding:'utf8'})
  const gate=/if \(!canViewWalletPreview\([\s\S]*?\)\) notFound\(\)/
  assert.equal(page.match(gate)[0],old.match(gate)[0])
  assert.ok(page.indexOf('notFound()')<page.indexOf('await searchParams'))
  assert.match(page,/return <WalletShell active=\{resolveWalletTab\(tab\)\} \/>/)
  const allowed={
    'WalletShell.tsx':['./WalletHeader','./WalletOverview','./WalletNavigation','./WalletTransactions','./WalletPayouts','./WalletAccounts','./WalletDocuments','../../lib/wallet/types'],
    'WalletNavigation.tsx':['next/link','react','../../lib/wallet/navigation','../../lib/wallet/types'],
    'WalletTransactions.tsx':[], 'WalletPayouts.tsx':[], 'WalletAccounts.tsx':[], 'WalletDocuments.tsx':[]
  }
  for(const [name,imports] of Object.entries(allowed)) {
    const source=execFileSync('git',['show','4b9d8c533330a4eb1aead38f656d6dbadd37a9dc:looga-dashboard/components/wallet/'+name],{cwd:root,encoding:'utf8'})
    assert.doesNotMatch(source, /\bfetch\s*\(|\/api\/|supabase|geniuspay|useWallet|localStorage|sessionStorage|<button|<input|<form|<main|onClick|FCFA|href=['"]\/payouts/i)
    const ast=ts.createSourceFile(name,source,ts.ScriptTarget.Latest,true,ts.ScriptKind.TSX)
    assert.deepEqual(ast.statements.filter(ts.isImportDeclaration).map(n=>n.moduleSpecifier.text).sort(),imports.sort())
  }
  const nav=fs.readFileSync(path.join(root,'looga-dashboard/components/wallet/WalletNavigation.tsx'),'utf8')
  assert.match(nav,/href=\{walletTabHref\(tab.id\)\}/)
  assert.match(nav,/prefetch=\{false\}/)
  assert.match(nav,/aria-current=\{active === tab.id \? 'page' : undefined\}/)
})


test('R23.06.01 only stabilizes the browser recipe and rejects server errors', () => {
  const base='4b9d8c533330a4eb1aead38f656d6dbadd37a9dc'
  const expected=['.github/workflows/organizer-wallet-recipe.yml','looga-dashboard/tests/wallet-browser.cjs','looga-dashboard/tests/wallet-isolation.cjs']
  const changed=execFileSync('git',['diff','--name-only',base,'9e16b04fcc6346482d78cda4c999b055b13199ee'],{cwd:root,encoding:'utf8'}).trim().split('\n').filter(Boolean).sort()
  assert.deepEqual(changed,expected)
  const workflow=fs.readFileSync(path.join(root,expected[0]),'utf8')
  assert.match(workflow,/npm run dev -- --webpack --hostname/)
  assert.match(workflow,/5\?\?\) echo "Wallet server failed with HTTP \$status"; exit 1/)
  assert.match(workflow,/LOOGA_WALLET_PREVIEW=1 npm run build/)
  assert.match(workflow,/WALLET_EXPECT=blocked WALLET_PHASE=production/)
  const browser=fs.readFileSync(path.join(root,expected[1]),'utf8')
  assert.match(browser,/assert\.ok\(response\.status\(\) < 500/)
  assert.match(browser,/document\.querySelector\('\.looga-wallet'\)===null/)
  assert.match(browser,/document\.body\.innerText\.includes\('404'\)/)
  assert.match(browser,/assert\.ok\(response\.status\(\)===404\|\|response\.status\(\)===200\)/)
  assert.match(browser,/mode==='blocked'&&width===390\?'\?tab=documents'/)
})


test('R23.07 exact perimeter and read-only premium balance card', () => {
  const base='9e16b04fcc6346482d78cda4c999b055b13199ee'
  const expected=[".github/workflows/organizer-wallet-recipe.yml","looga-dashboard/app/(dashboard)/wallet-preview/wallet.css","looga-dashboard/components/wallet/WalletBalanceCard.tsx","looga-dashboard/components/wallet/WalletShell.tsx","looga-dashboard/lib/wallet/README.md","looga-dashboard/lib/wallet/balance-card.ts","looga-dashboard/tests/wallet-balance-card.cjs","looga-dashboard/tests/wallet-browser.cjs","looga-dashboard/tests/wallet-isolation.cjs","looga-dashboard/tests/wallet-provider-probe.txt"]
  const changed=execFileSync('git',['diff','--name-only',base,'e05a2aeb1019ee6d292e1d70fec689a188d1c838'],{cwd:root,encoding:'utf8'}).trim().split('\n').filter(Boolean).sort()
  assert.deepEqual(changed,expected)
  assert.equal(read('page.tsx'),execFileSync('git',['show',base+':looga-dashboard/app/(dashboard)/wallet-preview/page.tsx'],{cwd:root,encoding:'utf8'}))
  const shell=execFileSync('git',['show','721d489dda1371582dd767fb4508757f248832db:looga-dashboard/components/wallet/WalletShell.tsx'],{cwd:root,encoding:'utf8'})
  const previous=execFileSync('git',['show',base+':looga-dashboard/components/wallet/WalletShell.tsx'],{cwd:root,encoding:'utf8'})
  assert.equal(shell,previous.replace("import WalletNavigation from './WalletNavigation'","import WalletNavigation from './WalletNavigation'\nimport WalletBalanceCard from './WalletBalanceCard'").replace('<WalletHeader />',"<WalletHeader />\n        <WalletBalanceCard state={{ state: 'unavailable', message: 'Solde indisponible.' }} />"))
  for(const [file,imports] of [
    ['components/wallet/WalletBalanceCard.tsx',['../../lib/wallet/types','../../lib/wallet/balance-card']],
    ['lib/wallet/balance-card.ts',['./types','./validation','./formatters']]
  ]) {
    const source=file.endsWith('WalletBalanceCard.tsx')?execFileSync('git',['show','e05a2aeb1019ee6d292e1d70fec689a188d1c838:looga-dashboard/'+file],{cwd:root,encoding:'utf8'}):fs.readFileSync(path.join(root,'looga-dashboard',file),'utf8')
    assert.doesNotMatch(source,/\bfetch\s*\(|\/api\/|supabase|geniuspay|useWallet|localStorage|sessionStorage|<input|<form|<a\s|onClick|onSubmit|use client/i)
    const ast=ts.createSourceFile(file,source,ts.ScriptTarget.Latest,true,file.endsWith('tsx')?ts.ScriptKind.TSX:ts.ScriptKind.TS)
    assert.deepEqual(ast.statements.filter(ts.isImportDeclaration).map(n=>n.moduleSpecifier.text).sort(),imports.sort())
    if(file.endsWith('tsx')) {
      assert.equal((source.match(/<button\b/g)||[]).length,1)
      assert.match(source,/<button type="button" disabled /)
    }
  }
})


test('R23.08 exact perimeter and capability-gated read-only overview',()=>{
  const base='e05a2aeb1019ee6d292e1d70fec689a188d1c838'
  const expected=[".github/workflows/organizer-wallet-recipe.yml","looga-dashboard/app/(dashboard)/wallet-preview/wallet.css","looga-dashboard/components/wallet/WalletOverview.tsx","looga-dashboard/lib/wallet/README.md","looga-dashboard/lib/wallet/overview.ts","looga-dashboard/tests/wallet-browser.cjs","looga-dashboard/tests/wallet-isolation.cjs","looga-dashboard/tests/wallet-overview.cjs","looga-dashboard/tests/wallet-provider-probe.txt"]
  assert.deepEqual(execFileSync('git',['diff','--name-only',base,'3a6d154edacca49f2c965efc2a2df9a6514dc367'],{cwd:root,encoding:'utf8'}).trim().split('\n').filter(Boolean).sort(),expected)
  for(const file of ['app/(dashboard)/wallet-preview/page.tsx','components/wallet/WalletShell.tsx','components/wallet/WalletBalanceCard.tsx','lib/wallet/provider.ts']){
    assert.equal(execFileSync('git',['show','3a6d154edacca49f2c965efc2a2df9a6514dc367:looga-dashboard/'+file],{cwd:root,encoding:'utf8'}),execFileSync('git',['show',base+':looga-dashboard/'+file],{cwd:root,encoding:'utf8'}))
  }
  for(const [file,imports] of [
    ['components/wallet/WalletOverview.tsx',['react','../../lib/wallet/types','../../lib/wallet/overview','../../lib/wallet/formatters','./WalletAlerts']],
    ['lib/wallet/overview.ts',['./types','./selectors','./validation']]
  ]){
    const source=fs.readFileSync(path.join(root,'looga-dashboard',file),'utf8')
    assert.doesNotMatch(source,/\bfetch\s*\(|\/api\/|supabase|geniuspay|useWallet|localStorage|sessionStorage|<input|<form|<a\s|onSubmit|XMLHttpRequest/i)
    const ast=ts.createSourceFile(file,source,ts.ScriptTarget.Latest,true,file.endsWith('tsx')?ts.ScriptKind.TSX:ts.ScriptKind.TS)
    assert.deepEqual([...new Set(ast.statements.filter(ts.isImportDeclaration).map(n=>n.moduleSpecifier.text))].sort(),imports.sort())
    if(file.endsWith('tsx')){
      assert.equal((source.match(/<button\b/g)||[]).length,1)
      assert.match(source,/onClick=\{\(\)=>onPeriod\(n\)\}/)
      assert.match(source,/defaultState: WalletDataState = \{state:'unavailable'/)
    }
  }
})


test('R23.09 exact perimeter and explicitly authorized read-only journal',()=>{
  const base='3a6d154edacca49f2c965efc2a2df9a6514dc367'
  const expected=[".github/workflows/organizer-wallet-recipe.yml","looga-dashboard/app/(dashboard)/wallet-preview/wallet.css","looga-dashboard/components/wallet/WalletTransactions.tsx","looga-dashboard/lib/wallet/README.md","looga-dashboard/lib/wallet/provider.ts","looga-dashboard/lib/wallet/transactions.ts","looga-dashboard/lib/wallet/types.ts","looga-dashboard/tests/wallet-browser.cjs","looga-dashboard/tests/wallet-isolation.cjs","looga-dashboard/tests/wallet-provider-probe.txt","looga-dashboard/tests/wallet-provider.cjs","looga-dashboard/tests/wallet-transactions.cjs"]
  assert.deepEqual(execFileSync('git',['diff','--name-only',base,'af128d7f40026e553b6f24f518d0e384863586c9'],{cwd:root,encoding:'utf8'}).trim().split('\n').filter(Boolean).sort(),expected)
  const old=file=>execFileSync('git',['show',base+':looga-dashboard/'+file],{cwd:root,encoding:'utf8'})
  const current=file=>{const source=file==='components/wallet/WalletBalanceCard.tsx'?execFileSync('git',['show','627253248226b1c364abf05121c95d134e4775cb:looga-dashboard/components/wallet/WalletBalanceCard.tsx'],{cwd:root,encoding:'utf8'}):fs.readFileSync(path.join(root,'looga-dashboard',file),'utf8');return file==='components/wallet/WalletShell.tsx'?execFileSync('git',['show','721d489dda1371582dd767fb4508757f248832db:looga-dashboard/'+file],{cwd:root,encoding:'utf8'}):file==='components/wallet/WalletOverview.tsx'?overviewBeforeVigilance(source):source}
  for(const file of ['app/(dashboard)/wallet-preview/page.tsx','components/wallet/WalletShell.tsx','components/wallet/WalletBalanceCard.tsx','components/wallet/WalletOverview.tsx','hooks/wallet/useWallet.ts'])assert.equal(file==='components/wallet/WalletBalanceCard.tsx'?execFileSync('git',['show','af128d7f40026e553b6f24f518d0e384863586c9:looga-dashboard/'+file],{cwd:root,encoding:'utf8'}):current(file),old(file))
  assert.equal(current('lib/wallet/types.ts'),old('lib/wallet/types.ts').replace('  payoutHistory: WalletCapability','  payoutHistory: WalletCapability\n  transactionHistory: WalletCapability'))
  assert.equal(current('lib/wallet/provider.ts'),old('lib/wallet/provider.ts').replace("payoutHistory: 'available', withdrawal:","payoutHistory: 'available', transactionHistory: 'unavailable', withdrawal:"))
  for(const [file,imports] of [
    ['components/wallet/WalletTransactions.tsx',['../../lib/wallet/types','../../lib/wallet/transactions','../../lib/wallet/formatters']],
    ['lib/wallet/transactions.ts',['./types','./validation','./formatters']]
  ]){
    const source=execFileSync('git',['show','af128d7f40026e553b6f24f518d0e384863586c9:looga-dashboard/'+file],{cwd:root,encoding:'utf8'})
    assert.doesNotMatch(source,/\bfetch\s*\(|\/api\/|supabase|geniuspay|useWallet|localStorage|sessionStorage|<input|<form|<a\s|onSubmit|onClick|XMLHttpRequest/i)
    const ast=ts.createSourceFile(file,source,ts.ScriptTarget.Latest,true,file.endsWith('tsx')?ts.ScriptKind.TSX:ts.ScriptKind.TS)
    assert.deepEqual([...new Set(ast.statements.filter(ts.isImportDeclaration).map(n=>n.moduleSpecifier.text))].sort(),imports.sort())
    if(file.endsWith('tsx')){
      assert.match(source,/<details>/);assert.match(source,/<summary\b/)
      assert.doesNotMatch(source.replace('key={row.key}',''),/<button\b|row\.key\}/)
      assert.match(source,/defaultState: WalletDataState = \{state:'unavailable'/)
    }
  }
})


test('R23.10 exact perimeter and local authorized filters',()=>{
  const base='af128d7f40026e553b6f24f518d0e384863586c9'
  const expected=[".github/workflows/organizer-wallet-recipe.yml","looga-dashboard/app/(dashboard)/wallet-preview/wallet.css","looga-dashboard/components/wallet/WalletTransactions.tsx","looga-dashboard/lib/wallet/README.md","looga-dashboard/lib/wallet/transaction-filters.ts","looga-dashboard/tests/wallet-browser.cjs","looga-dashboard/tests/wallet-isolation.cjs","looga-dashboard/tests/wallet-provider-probe.txt","looga-dashboard/tests/wallet-transaction-filters.cjs"]
  assert.deepEqual(execFileSync('git',['diff','--name-only',base,'3fdc4c7d235bf3702b93298e82700c1759c5c283'],{cwd:root,encoding:'utf8'}).trim().split('\n').filter(Boolean).sort(),expected)
  const old=file=>execFileSync('git',['show',base+':looga-dashboard/'+file],{cwd:root,encoding:'utf8'})
  const current=file=>{const source=file==='components/wallet/WalletBalanceCard.tsx'?execFileSync('git',['show','627253248226b1c364abf05121c95d134e4775cb:looga-dashboard/components/wallet/WalletBalanceCard.tsx'],{cwd:root,encoding:'utf8'}):fs.readFileSync(path.join(root,'looga-dashboard',file),'utf8');return file==='components/wallet/WalletShell.tsx'?execFileSync('git',['show','721d489dda1371582dd767fb4508757f248832db:looga-dashboard/'+file],{cwd:root,encoding:'utf8'}):file==='components/wallet/WalletOverview.tsx'?overviewBeforeVigilance(source):source}
  for(const file of ['app/(dashboard)/wallet-preview/page.tsx','components/wallet/WalletShell.tsx','components/wallet/WalletBalanceCard.tsx','components/wallet/WalletOverview.tsx','hooks/wallet/useWallet.ts','lib/wallet/types.ts','lib/wallet/provider.ts','lib/wallet/transactions.ts'])assert.equal(file==='components/wallet/WalletBalanceCard.tsx'?execFileSync('git',['show','3fdc4c7d235bf3702b93298e82700c1759c5c283:looga-dashboard/'+file],{cwd:root,encoding:'utf8'}):current(file),old(file))
  for(const [file,imports] of [
    ['components/wallet/WalletTransactions.tsx',['react','../../lib/wallet/types','../../lib/wallet/transactions','../../lib/wallet/formatters','../../lib/wallet/transaction-filters']],
    ['lib/wallet/transaction-filters.ts',['./transactions','./validation']]
  ]){
    const source=current(file)
    assert.doesNotMatch(source,/\bfetch\s*\(|\/api\/|supabase|geniuspay|useWallet|localStorage|sessionStorage|indexedDB|document\.cookie|URLSearchParams|useRouter|<form|<a\s|onSubmit|XMLHttpRequest/i)
    const ast=ts.createSourceFile(file,source,ts.ScriptTarget.Latest,true,file.endsWith('tsx')?ts.ScriptKind.TSX:ts.ScriptKind.TS)
    assert.deepEqual([...new Set(ast.statements.filter(ts.isImportDeclaration).map(n=>n.moduleSpecifier.text))].sort(),imports.sort())
    if(file.endsWith('tsx')){
      assert.match(source,/const view=presentTransactions\(state\)/)
      assert.match(source,/\{'days' in view\?<TransactionList key=\{scopeKey\}/)
      assert.match(source,/defaultState: WalletDataState = \{state:'unavailable'/)
      assert.doesNotMatch(source.replaceAll('key={row.key}',''),/row\.key\}/)
    }else{
      assert.doesNotMatch(source,/\bWalletSnapshot\b|\bWalletTransaction\b|\.label\b|\.eventId\b|\.source\b/)
    }
  }
})


test('R23.10.01 only clarifies accessible filter labels and strengthens recipe',()=>{
  const base='3fdc4c7d235bf3702b93298e82700c1759c5c283'
  const expected=["looga-dashboard/components/wallet/WalletTransactions.tsx","looga-dashboard/lib/wallet/README.md","looga-dashboard/tests/wallet-browser.cjs","looga-dashboard/tests/wallet-isolation.cjs"]
  assert.deepEqual(execFileSync('git',['diff','--name-only',base,'c1e78f09a15ad034375958e9a24dcf072bff222f'],{cwd:root,encoding:'utf8'}).trim().split('\n').filter(Boolean).sort(),expected)
  const file='looga-dashboard/components/wallet/WalletTransactions.tsx'
  const old=execFileSync('git',['show',base+':'+file],{cwd:root,encoding:'utf8'})
  let expectedSource=old
  for(const [name,key] of [['Type de transaction','type'],['Statut','status'],['Sens du mouvement','direction'],['Transactions par page','size'],['Trier par','sort']]){
    expectedSource=expectedSource.replace('<label>'+name+'<select value={filters.'+key+'}','<label>'+name+'<select aria-label="'+name+'" value={filters.'+key+'}')
  }
  for(const [name,key] of [['Date de début','from'],['Date de fin','to']]){
    expectedSource=expectedSource.replace('<label>'+name+'<input type="date" value={filters.'+key+'}','<label>'+name+'<input type="date" aria-label="'+name+'" value={filters.'+key+'}')
  }
  assert.equal(fs.readFileSync(path.join(root,file),'utf8'),expectedSource)
})


test('R23.11 exact perimeter and authorized read-only payout follow-up',()=>{
  const base='c1e78f09a15ad034375958e9a24dcf072bff222f'
  const expected=[".github/workflows/organizer-wallet-recipe.yml","looga-dashboard/app/(dashboard)/wallet-preview/wallet.css","looga-dashboard/components/wallet/WalletPayouts.tsx","looga-dashboard/lib/wallet/README.md","looga-dashboard/lib/wallet/payout-history.ts","looga-dashboard/tests/wallet-browser.cjs","looga-dashboard/tests/wallet-isolation.cjs","looga-dashboard/tests/wallet-payouts.cjs","looga-dashboard/tests/wallet-provider-probe.txt"]
  assert.deepEqual(execFileSync('git',['diff','--name-only',base,'81a77b173e82b1d28020f23bdbf2faa98d046736'],{cwd:root,encoding:'utf8'}).trim().split('\n').filter(Boolean).sort(),expected)
  const old=file=>execFileSync('git',['show',base+':looga-dashboard/'+file],{cwd:root,encoding:'utf8'})
  const current=file=>{const source=file==='components/wallet/WalletBalanceCard.tsx'?execFileSync('git',['show','627253248226b1c364abf05121c95d134e4775cb:looga-dashboard/components/wallet/WalletBalanceCard.tsx'],{cwd:root,encoding:'utf8'}):fs.readFileSync(path.join(root,'looga-dashboard',file),'utf8');return file==='components/wallet/WalletShell.tsx'?execFileSync('git',['show','721d489dda1371582dd767fb4508757f248832db:looga-dashboard/'+file],{cwd:root,encoding:'utf8'}):file==='components/wallet/WalletOverview.tsx'?overviewBeforeVigilance(source):source}
  for(const file of ['app/(dashboard)/wallet-preview/page.tsx','components/wallet/WalletShell.tsx','components/wallet/WalletBalanceCard.tsx','components/wallet/WalletOverview.tsx','components/wallet/WalletTransactions.tsx','hooks/wallet/useWallet.ts','lib/wallet/types.ts','lib/wallet/provider.ts','lib/wallet/adapter.ts','lib/wallet/selectors.ts'])assert.equal(file==='components/wallet/WalletBalanceCard.tsx'?execFileSync('git',['show','81a77b173e82b1d28020f23bdbf2faa98d046736:looga-dashboard/'+file],{cwd:root,encoding:'utf8'}):current(file),old(file))
  for(const [file,imports] of [
    ['components/wallet/WalletPayouts.tsx',['react','../../lib/wallet/types','../../lib/wallet/payout-history','../../lib/wallet/formatters']],
    ['lib/wallet/payout-history.ts',['./types','./selectors','./validation']]
  ]){
    const source=current(file)
    assert.doesNotMatch(source,/\bfetch\s*\(|\/api\/|supabase|geniuspay|useWallet|localStorage|sessionStorage|indexedDB|document\.cookie|URLSearchParams|useRouter|<form|<input|<a\s|onSubmit|XMLHttpRequest/i)
    const ast=ts.createSourceFile(file,source,ts.ScriptTarget.Latest,true,file.endsWith('tsx')?ts.ScriptKind.TSX:ts.ScriptKind.TS)
    assert.deepEqual([...new Set(ast.statements.filter(ts.isImportDeclaration).map(n=>n.moduleSpecifier.text))].sort(),imports.sort())
    if(file.endsWith('tsx')){
      assert.match(source,/const view=presentPayoutHistory\(state\)/)
      assert.match(source,/\{'groups' in view\?<PayoutList key=\{scopeKey\}/)
      assert.match(source,/defaultState:WalletDataState=\{state:'unavailable'/)
      assert.doesNotMatch(source.replaceAll('key={row.id}',''),/row\.id|row\.note/)
      assert.equal((source.match(/<button\b/g)||[]).length,1)
    }else assert.doesNotMatch(source,/\bp\.note\b|phone_number|bank_details|admin_note/)
  }
})


test('R23.11.01 exact accessibility correction perimeter',()=>{
  const base='81a77b173e82b1d28020f23bdbf2faa98d046736'
  const expected=["looga-dashboard/app/(dashboard)/wallet-preview/wallet.css","looga-dashboard/components/wallet/WalletPayouts.tsx","looga-dashboard/lib/wallet/README.md","looga-dashboard/tests/wallet-browser.cjs","looga-dashboard/tests/wallet-isolation.cjs"]
  assert.deepEqual(execFileSync('git',['diff','--name-only',base,'9ff12317df0688308f6fbf458d2b4807d6448e7f'],{cwd:root,encoding:'utf8'}).trim().split('\n').filter(Boolean).sort(),expected)
  const file='looga-dashboard/components/wallet/WalletPayouts.tsx'
  const old=execFileSync('git',['show',base+':'+file],{cwd:root,encoding:'utf8'})
  const current=fs.readFileSync(path.join(root,file),'utf8')
  const expectedSource=old
    .replace('<span>{view.totals.progress.count} demande(s)</span>','<dd className="wallet-payout-count">{view.totals.progress.count} demande(s)</dd>')
    .replace('<span>{view.totals.paid.count} demande(s)</span>','<dd className="wallet-payout-count">{view.totals.paid.count} demande(s)</dd>')
    .replace('<dl className="wallet-payout-amounts">','<div className="wallet-payout-amounts">')
    .replace('<div><dt>Montant brut demandé</dt><dd className="wallet-payout-gross">{formatXof(row.grossAmount)}</dd></div>','<dl className="wallet-payout-gross-list"><dt>Montant brut demandé</dt><dd className="wallet-payout-gross">{formatXof(row.grossAmount)}</dd></dl>')
    .replace('<div className="wallet-payout-estimates">','<dl className="wallet-payout-estimates">')
    .replace('{formatXof(row.estimatedNet)}</dd></div></div>\n    </dl>','{formatXof(row.estimatedNet)}</dd></div></dl>\n    </div>')
  assert.equal(current,expectedSource)
})


test('R23.12 exact perimeter and local-only withdrawal preparation',()=>{
  const base='9ff12317df0688308f6fbf458d2b4807d6448e7f'
  const expected=[".github/workflows/organizer-wallet-recipe.yml","looga-dashboard/app/(dashboard)/wallet-preview/wallet.css","looga-dashboard/components/wallet/WalletBalanceCard.tsx","looga-dashboard/components/wallet/WithdrawalAmount.tsx","looga-dashboard/components/wallet/WithdrawalDestination.tsx","looga-dashboard/components/wallet/WithdrawalFlow.tsx","looga-dashboard/lib/wallet/README.md","looga-dashboard/lib/wallet/withdrawal.ts","looga-dashboard/tests/wallet-browser.cjs","looga-dashboard/tests/wallet-isolation.cjs","looga-dashboard/tests/wallet-provider-probe.txt","looga-dashboard/tests/wallet-withdrawal.cjs"]
  assert.deepEqual(execFileSync('git',['diff','--name-only',base,'09e94f1b8b830c3a3895e4b2295cdc531eb2e852'],{cwd:root,encoding:'utf8'}).trim().split('\n').filter(Boolean).sort(),expected)
  const old=file=>execFileSync('git',['show',base+':looga-dashboard/'+file],{cwd:root,encoding:'utf8'})
  const current=file=>{const source=file==='components/wallet/WalletBalanceCard.tsx'?execFileSync('git',['show','627253248226b1c364abf05121c95d134e4775cb:looga-dashboard/components/wallet/WalletBalanceCard.tsx'],{cwd:root,encoding:'utf8'}):fs.readFileSync(path.join(root,'looga-dashboard',file),'utf8');return file==='components/wallet/WalletShell.tsx'?execFileSync('git',['show','721d489dda1371582dd767fb4508757f248832db:looga-dashboard/'+file],{cwd:root,encoding:'utf8'}):file==='components/wallet/WalletOverview.tsx'?overviewBeforeVigilance(source):source}
  for(const file of ['app/(dashboard)/wallet-preview/page.tsx','components/wallet/WalletShell.tsx','components/wallet/WalletOverview.tsx','components/wallet/WalletTransactions.tsx','components/wallet/WalletPayouts.tsx','hooks/wallet/useWallet.ts','lib/wallet/types.ts','lib/wallet/provider.ts','lib/wallet/adapter.ts','lib/wallet/balance-card.ts','lib/wallet/payout-history.ts'])assert.equal(current(file),old(file))
  const allowed={
    'components/wallet/WalletBalanceCard.tsx':['react','../../lib/wallet/withdrawal','./WithdrawalFlow','../../lib/wallet/types','../../lib/wallet/balance-card'],
    'components/wallet/WithdrawalFlow.tsx':['react','../../lib/wallet/withdrawal','../../lib/wallet/payout-history','../../lib/wallet/formatters','./WithdrawalAmount','./WithdrawalDestination'],
    'components/wallet/WithdrawalAmount.tsx':['../../lib/wallet/withdrawal','../../lib/wallet/formatters'],
    'components/wallet/WithdrawalDestination.tsx':['../../lib/wallet/types','../../lib/wallet/withdrawal','../../lib/wallet/payout-history'],
    'lib/wallet/withdrawal.ts':['./types','./validation','../payouts']
  }
  for(const [file,imports] of Object.entries(allowed)){
    const source=/\/(WalletBalanceCard|WithdrawalFlow)\.tsx$/.test(file)?execFileSync('git',['show','09e94f1b8b830c3a3895e4b2295cdc531eb2e852:looga-dashboard/'+file],{cwd:root,encoding:'utf8'}):current(file)
    assert.doesNotMatch(source,/\bfetch\s*\(|\/api\/|supabase|geniuspay|useWallet|localStorage|sessionStorage|indexedDB|document\.cookie|URLSearchParams|useRouter|<form|<a\s|onSubmit|XMLHttpRequest|console\.|computeOrganizerBalance/i)
    const ast=ts.createSourceFile(file,source,ts.ScriptTarget.Latest,true,file.endsWith('tsx')?ts.ScriptKind.TSX:ts.ScriptKind.TS)
    assert.deepEqual([...new Set(ast.statements.filter(ts.isImportDeclaration).map(n=>n.moduleSpecifier.text))].sort(),imports.sort())
    for(const n of ast.statements.filter(ts.isImportDeclaration))if(n.moduleSpecifier.text==='../payouts')assert.deepEqual(n.importClause.namedBindings.elements.map(e=>e.name.text),['commissionFor'])
  }
  const card=execFileSync('git',['show','09e94f1b8b830c3a3895e4b2295cdc531eb2e852:looga-dashboard/components/wallet/WalletBalanceCard.tsx'],{cwd:root,encoding:'utf8'})
  assert.match(card,/eligibility\.allowed&&scopeKey\.trim\(\)/)
  assert.match(card,/key=\{JSON\.stringify\(\[scopeKey,balance!==null\]\)\}/)
  assert.match(card,/disabled=\{balance===null\}/)
  assert.match(card,/\{balance!==null&&opened\?<WithdrawalFlow/)
  assert.match(execFileSync('git',['show','09e94f1b8b830c3a3895e4b2295cdc531eb2e852:looga-dashboard/components/wallet/WithdrawalFlow.tsx'],{cwd:root,encoding:'utf8'}),/<button type="button" disabled>Confirmer le retrait — R23\.13<\/button>/)
})


test('R23.13 exact perimeter and local-only confirmation',()=>{
  const base='09e94f1b8b830c3a3895e4b2295cdc531eb2e852'
  const expected=[".github/workflows/organizer-wallet-recipe.yml","looga-dashboard/app/(dashboard)/wallet-preview/wallet.css","looga-dashboard/components/wallet/WalletBalanceCard.tsx","looga-dashboard/components/wallet/WithdrawalError.tsx","looga-dashboard/components/wallet/WithdrawalFlow.tsx","looga-dashboard/components/wallet/WithdrawalReview.tsx","looga-dashboard/components/wallet/WithdrawalSuccess.tsx","looga-dashboard/lib/wallet/README.md","looga-dashboard/lib/wallet/withdrawal-confirmation.ts","looga-dashboard/tests/wallet-browser.cjs","looga-dashboard/tests/wallet-isolation.cjs","looga-dashboard/tests/wallet-provider-probe.txt","looga-dashboard/tests/wallet-withdrawal-confirmation.cjs"]
  assert.deepEqual(execFileSync('git',['diff','--name-only',base,'272ed9b0b62ca75312cbad291d8df425e44fcb8f'],{cwd:root,encoding:'utf8'}).trim().split('\n').filter(Boolean).sort(),expected)
  const old=file=>execFileSync('git',['show',base+':looga-dashboard/'+file],{cwd:root,encoding:'utf8'})
  const current=file=>{const source=file==='components/wallet/WalletBalanceCard.tsx'?execFileSync('git',['show','627253248226b1c364abf05121c95d134e4775cb:looga-dashboard/components/wallet/WalletBalanceCard.tsx'],{cwd:root,encoding:'utf8'}):fs.readFileSync(path.join(root,'looga-dashboard',file),'utf8');return file==='components/wallet/WalletShell.tsx'?execFileSync('git',['show','721d489dda1371582dd767fb4508757f248832db:looga-dashboard/'+file],{cwd:root,encoding:'utf8'}):file==='components/wallet/WalletOverview.tsx'?overviewBeforeVigilance(source):source}
  for(const file of ['app/(dashboard)/wallet-preview/page.tsx','components/wallet/WalletShell.tsx','components/wallet/WalletOverview.tsx','components/wallet/WalletTransactions.tsx','components/wallet/WalletPayouts.tsx','components/wallet/WithdrawalAmount.tsx','components/wallet/WithdrawalDestination.tsx','hooks/wallet/useWallet.ts','lib/wallet/types.ts','lib/wallet/provider.ts','lib/wallet/adapter.ts','lib/wallet/withdrawal.ts','lib/wallet/balance-card.ts','lib/wallet/payout-history.ts'])assert.equal(current(file),old(file))
  const allowed={
    'components/wallet/WalletBalanceCard.tsx':['react','../../lib/wallet/withdrawal','./WithdrawalFlow','../../lib/wallet/withdrawal-confirmation','../../lib/wallet/types','../../lib/wallet/balance-card'],
    'components/wallet/WithdrawalFlow.tsx':['react','../../lib/wallet/withdrawal','../../lib/wallet/withdrawal-confirmation','../../lib/wallet/formatters','./WithdrawalAmount','./WithdrawalDestination','./WithdrawalReview','./WithdrawalSuccess','./WithdrawalError'],
    'components/wallet/WithdrawalReview.tsx':['../../lib/wallet/withdrawal-confirmation','../../lib/wallet/formatters','../../lib/wallet/payout-history'],
    'components/wallet/WithdrawalSuccess.tsx':['../../lib/wallet/withdrawal-confirmation','../../lib/wallet/formatters','../../lib/wallet/payout-history'],
    'components/wallet/WithdrawalError.tsx':[],
    'lib/wallet/withdrawal-confirmation.ts':['./withdrawal','./types']
  }
  for(const [file,imports] of Object.entries(allowed)){
    const source=current(file)
    assert.doesNotMatch(source,/\bfetch\s*\(|\/api\/|supabase|geniuspay|useWallet|localStorage|sessionStorage|indexedDB|document\.cookie|URLSearchParams|useRouter|<form|<a\s|onSubmit|XMLHttpRequest|console\.|computeOrganizerBalance|ExistingPayoutPayload/i)
    const ast=ts.createSourceFile(file,source,ts.ScriptTarget.Latest,true,file.endsWith('tsx')?ts.ScriptKind.TSX:ts.ScriptKind.TS)
    assert.deepEqual([...new Set(ast.statements.filter(ts.isImportDeclaration).map(n=>n.moduleSpecifier.text))].sort(),imports.sort())
  }
  const card=current('components/wallet/WalletBalanceCard.tsx')
  assert.match(card,/eligibility\.allowed&&scopeKey\.trim\(\)/)
  assert.match(card,/key=\{JSON\.stringify\(\[scopeKey,balance!==null\]\)\}/)
  assert.match(card,/disabled=\{balance===null\}/)
  assert.match(card,/\{balance!==null&&opened\?<WithdrawalFlow/)
  const flow=current('components/wallet/WithdrawalFlow.tsx')
  assert.match(flow,/simulate=simulateConfirmation/)
  assert.match(flow,/lock\.begin\(consent,fresh\)/)
  assert.match(flow,/await simulate\(\)/)
  assert.match(flow,/if\(lock\.finish\(token\)\)setPhase\(outcome\)/)
  assert.match(flow,/return \(\)=>lock\.cancel\(\)/)
  assert.match(current('lib/wallet/withdrawal-confirmation.ts'),/simulateConfirmation:ConfirmationSimulation=async\(\)=> 'success'/)
  assert.match(current('components/wallet/WithdrawalReview.tsx'),/disabled=\{!consent\}/)
})


test('R23.14 exact perimeter and informational destinations only',()=>{
  const base='272ed9b0b62ca75312cbad291d8df425e44fcb8f'
  const expected=["looga-dashboard/app/(dashboard)/wallet-preview/wallet.css","looga-dashboard/components/wallet/WalletAccounts.tsx","looga-dashboard/lib/wallet/README.md","looga-dashboard/tests/wallet-browser.cjs","looga-dashboard/tests/wallet-isolation.cjs"]
  assert.deepEqual(execFileSync('git',['diff','--name-only',base,'e386ecb64dc2d4663739e9d9c8676e5c48201291'],{cwd:root,encoding:'utf8'}).trim().split('\n').filter(Boolean).sort(),expected)
  const old=file=>execFileSync('git',['show',base+':looga-dashboard/'+file],{cwd:root,encoding:'utf8'})
  const current=file=>{const source=file==='components/wallet/WalletBalanceCard.tsx'?execFileSync('git',['show','627253248226b1c364abf05121c95d134e4775cb:looga-dashboard/components/wallet/WalletBalanceCard.tsx'],{cwd:root,encoding:'utf8'}):fs.readFileSync(path.join(root,'looga-dashboard',file),'utf8');return file==='components/wallet/WalletShell.tsx'?execFileSync('git',['show','721d489dda1371582dd767fb4508757f248832db:looga-dashboard/'+file],{cwd:root,encoding:'utf8'}):file==='components/wallet/WalletOverview.tsx'?overviewBeforeVigilance(source):source}
  for(const file of ['app/(dashboard)/wallet-preview/page.tsx','app/(dashboard)/wallet-preview/preview-access.ts','components/wallet/WalletShell.tsx','components/wallet/WalletNavigation.tsx','components/wallet/WalletBalanceCard.tsx','components/wallet/WithdrawalFlow.tsx','components/wallet/WithdrawalAmount.tsx','components/wallet/WithdrawalDestination.tsx','components/wallet/WithdrawalReview.tsx','components/wallet/WithdrawalSuccess.tsx','components/wallet/WithdrawalError.tsx','lib/wallet/types.ts','lib/wallet/provider.ts','lib/wallet/withdrawal.ts','lib/wallet/withdrawal-confirmation.ts'])assert.equal(current(file),old(file))
  const source=current('components/wallet/WalletAccounts.tsx')
  assert.doesNotMatch(source,/\bfetch\s*\(|\/api\/|supabase|geniuspay|useWallet|localStorage|sessionStorage|indexedDB|document\.cookie|URLSearchParams|useRouter|<form|<input|<button|<a\s|onSubmit|onClick|XMLHttpRequest|console\.|use client|contentEditable/i)
  const ast=ts.createSourceFile('WalletAccounts.tsx',source,ts.ScriptTarget.Latest,true,ts.ScriptKind.TSX)
  assert.equal(ast.statements.filter(ts.isImportDeclaration).length,0)
  assert.match(source,/data-state="unavailable"/)
  assert.match(source,/name="wallet-destination-method"/)
  assert.match(source,/Comptes enregistrés indisponibles/)
  assert.match(source,/Aucun compte connecté ou vérifié/)
  assert.match(current('lib/wallet/provider.ts'),/savedAccounts: 'unavailable'/)
  for(const method of ['Wave','Orange Money','MTN Mobile Money','Virement bancaire'])assert.ok(source.includes("label: '"+method+"'"))
  assert.ok(reconstructedWalletCss().startsWith(old('app/(dashboard)/wallet-preview/wallet.css')))
})


test('R23.15 exact perimeter and three informational document categories only',()=>{
  const base='e386ecb64dc2d4663739e9d9c8676e5c48201291'
  const expected=["looga-dashboard/app/(dashboard)/wallet-preview/wallet.css","looga-dashboard/components/wallet/WalletDocuments.tsx","looga-dashboard/lib/wallet/README.md","looga-dashboard/tests/wallet-browser.cjs","looga-dashboard/tests/wallet-isolation.cjs"]
  assert.deepEqual(execFileSync('git',['diff','--name-only',base,'dc04f0df9a9450274cab4d570935ea1fb63a1f79'],{cwd:root,encoding:'utf8'}).trim().split('\n').filter(Boolean).sort(),expected)
  const old=file=>execFileSync('git',['show',base+':looga-dashboard/'+file],{cwd:root,encoding:'utf8'})
  const current=file=>{const source=file==='components/wallet/WalletBalanceCard.tsx'?execFileSync('git',['show','627253248226b1c364abf05121c95d134e4775cb:looga-dashboard/components/wallet/WalletBalanceCard.tsx'],{cwd:root,encoding:'utf8'}):fs.readFileSync(path.join(root,'looga-dashboard',file),'utf8');return file==='components/wallet/WalletShell.tsx'?execFileSync('git',['show','721d489dda1371582dd767fb4508757f248832db:looga-dashboard/'+file],{cwd:root,encoding:'utf8'}):file==='components/wallet/WalletOverview.tsx'?overviewBeforeVigilance(source):source}
  for(const file of ['app/(dashboard)/wallet-preview/page.tsx','app/(dashboard)/wallet-preview/preview-access.ts','components/wallet/WalletShell.tsx','components/wallet/WalletNavigation.tsx','components/wallet/WalletBalanceCard.tsx','components/wallet/WalletAccounts.tsx','components/wallet/WithdrawalFlow.tsx','components/wallet/WithdrawalAmount.tsx','components/wallet/WithdrawalDestination.tsx','components/wallet/WithdrawalReview.tsx','components/wallet/WithdrawalSuccess.tsx','components/wallet/WithdrawalError.tsx','lib/wallet/types.ts','lib/wallet/provider.ts','lib/wallet/withdrawal.ts','lib/wallet/withdrawal-confirmation.ts'])assert.equal(current(file),old(file))
  const source=current('components/wallet/WalletDocuments.tsx')
  assert.doesNotMatch(source,/\bfetch\s*\(|\/api\/|supabase|geniuspay|useWallet|localStorage|sessionStorage|indexedDB|document\.cookie|URLSearchParams|useRouter|<form|<input|<button|<a\s|onSubmit|onClick|XMLHttpRequest|console\.|use client|contentEditable|createObjectURL|\bBlob\b|\bdownload\s*=|window\.open/i)
  const ast=ts.createSourceFile('WalletDocuments.tsx',source,ts.ScriptTarget.Latest,true,ts.ScriptKind.TSX)
  assert.equal(ast.statements.filter(ts.isImportDeclaration).length,0)
  assert.match(source,/data-state="unavailable"/)
  assert.match(source,/name="wallet-document-type"/)
  assert.match(source,/Documents indisponibles/)
  assert.match(source,/Information uniquement. Aucun fichier disponible./)
  assert.doesNotMatch(source,/Relevé[s]? de commissions/i)
  assert.deepEqual([...source.matchAll(/label: '([^']+)'/g)].map(m=>m[1]),['Relevés financiers','Justificatifs de reversement','Exports de transactions'])
  assert.deepEqual([...source.matchAll(/format: '([^']+)'/g)].map(m=>m[1]),['PDF','PDF','CSV'])
  assert.match(source,/recettes, commissions, reversements et soldes/)
  assert.match(current('lib/wallet/provider.ts'),/financialExports: 'unavailable', officialReceipts: 'unavailable'/)
  assert.ok(reconstructedWalletCss().startsWith(old('app/(dashboard)/wallet-preview/wallet.css')))
  const documentation=current('lib/wallet/README.md')
  assert.match(documentation,/Mandatory integration prerequisite — document-specific specifications \(user decision\)/)
  assert.match(documentation,/Before R23.20 final acceptance\/integration/)
})

test('R23.16 exact perimeter, read-only vigilance and unchanged prior overview',()=>{
  const base='dc04f0df9a9450274cab4d570935ea1fb63a1f79'
  const expected=["looga-dashboard/app/(dashboard)/wallet-preview/wallet.css","looga-dashboard/components/wallet/WalletAlerts.tsx","looga-dashboard/components/wallet/WalletOverview.tsx","looga-dashboard/lib/wallet/README.md","looga-dashboard/lib/wallet/vigilance.ts","looga-dashboard/tests/wallet-browser.cjs","looga-dashboard/tests/wallet-isolation.cjs","looga-dashboard/tests/wallet-overview.cjs"]
  assert.deepEqual(execFileSync('git',['diff','--name-only',base,'721d489dda1371582dd767fb4508757f248832db'],{cwd:root,encoding:'utf8'}).trim().split('\n').filter(Boolean).sort(),expected)
  const old=file=>execFileSync('git',['show',base+':looga-dashboard/'+file],{cwd:root,encoding:'utf8'})
  const current=file=>file==='components/wallet/WalletBalanceCard.tsx'?execFileSync('git',['show','627253248226b1c364abf05121c95d134e4775cb:looga-dashboard/components/wallet/WalletBalanceCard.tsx'],{cwd:root,encoding:'utf8'}):fs.readFileSync(path.join(root,'looga-dashboard',file),'utf8')
  assert.equal(overviewBeforeVigilance(current('components/wallet/WalletOverview.tsx')),old('components/wallet/WalletOverview.tsx'))
  assert.match(current('components/wallet/WalletOverview.tsx'),/<WalletAlerts state=\{state\} balance=\{view.balance\}\/>/)
  assert.ok(reconstructedWalletCss().startsWith(old('app/(dashboard)/wallet-preview/wallet.css')))
  assert.ok(current('lib/wallet/README.md').startsWith(old('lib/wallet/README.md')))
  for(const [file,imports] of [['components/wallet/WalletAlerts.tsx',['../../lib/wallet/types','../../lib/wallet/overview','../../lib/wallet/vigilance','../../lib/wallet/formatters']],['lib/wallet/vigilance.ts',['./types','./overview','./payout-history']]]){
    const source=current(file)
    assert.doesNotMatch(source,/\bfetch\s*\(|\/api\/|supabase|geniuspay|useWallet|localStorage|sessionStorage|indexedDB|<form|<input|<button|<a\s|onClick|onSubmit|setInterval|XMLHttpRequest|admin_note|maskedDestination|\.note\b/i)
    const ast=ts.createSourceFile(file,source,ts.ScriptTarget.Latest,true,file.endsWith('tsx')?ts.ScriptKind.TSX:ts.ScriptKind.TS)
    assert.deepEqual(ast.statements.filter(ts.isImportDeclaration).map(n=>n.moduleSpecifier.text).sort(),imports.sort())
  }
})

test('R23.17 exact perimeter and privacy boundary preserves financial logic',()=>{
  const base='721d489dda1371582dd767fb4508757f248832db'
  const expected=["looga-dashboard/app/(dashboard)/wallet-preview/wallet.css","looga-dashboard/components/wallet/WalletHeader.tsx","looga-dashboard/components/wallet/WalletPrivacyPanels.tsx","looga-dashboard/components/wallet/WalletPrivacyProvider.tsx","looga-dashboard/components/wallet/WalletPrivacyToggle.tsx","looga-dashboard/components/wallet/WalletShell.tsx","looga-dashboard/hooks/wallet/useWalletPrivacy.ts","looga-dashboard/lib/wallet/README.md","looga-dashboard/lib/wallet/privacy.ts","looga-dashboard/tests/wallet-browser.cjs","looga-dashboard/tests/wallet-isolation.cjs","looga-dashboard/tests/wallet-overview.cjs","looga-dashboard/tests/wallet-provider-probe.txt"]
  assert.deepEqual(execFileSync('git',['diff','--name-only',base,'e1bccd0eeba3eaf918f9ffc114d64c953f06abf5'],{cwd:root,encoding:'utf8'}).trim().split('\n').filter(Boolean).sort(),expected)
  const old=file=>execFileSync('git',['show',base+':looga-dashboard/'+file],{cwd:root,encoding:'utf8'})
  const current=file=>file==='components/wallet/WalletBalanceCard.tsx'?execFileSync('git',['show','627253248226b1c364abf05121c95d134e4775cb:looga-dashboard/components/wallet/WalletBalanceCard.tsx'],{cwd:root,encoding:'utf8'}):fs.readFileSync(path.join(root,'looga-dashboard',file),'utf8')
  for(const file of ['app/(dashboard)/wallet-preview/page.tsx','app/(dashboard)/wallet-preview/preview-access.ts','components/wallet/WalletBalanceCard.tsx','components/wallet/WalletOverview.tsx','components/wallet/WalletAlerts.tsx','components/wallet/WalletTransactions.tsx','components/wallet/WalletPayouts.tsx','components/wallet/WalletAccounts.tsx','components/wallet/WalletDocuments.tsx','components/wallet/WithdrawalFlow.tsx','lib/wallet/provider.ts','lib/wallet/types.ts','hooks/wallet/useWallet.ts'])assert.equal(file==='components/wallet/WalletAlerts.tsx'?execFileSync('git',['show','e1bccd0eeba3eaf918f9ffc114d64c953f06abf5:looga-dashboard/'+file],{cwd:root,encoding:'utf8'}):current(file),old(file))
  const shell=execFileSync('git',['show','e1bccd0eeba3eaf918f9ffc114d64c953f06abf5:looga-dashboard/components/wallet/WalletShell.tsx'],{cwd:root,encoding:'utf8'})
  assert.match(shell,/<WalletPrivacyProvider>/)
  assert.match(shell,/<PrivacyBalance state=/)
  assert.match(shell,/<WalletHeader><WalletPrivacyToggle\/><\/WalletHeader>/)
  for(const name of ['PrivacyOverview','PrivacyTransactions','PrivacyPayouts'])assert.ok(shell.includes(name))
  const panels=current('components/wallet/WalletPrivacyPanels.tsx')
  assert.doesNotMatch(panels,/\bfetch\s*\(|\/api\/|supabase|geniuspay|localStorage|sessionStorage|<svg|<input|<form|filter:blur|admin_note|maskedDestination|\.note\b/i)
  assert.equal((panels.match(/if\(!hidden\|\|!hasData\(safe\)\)/g)||[]).length,4)
  assert.match(panels,/const safe=authorized\?state:restricted/)
  assert.match(panels,/type="button" disabled/)
  const hook=current('hooks/wallet/useWalletPrivacy.ts')
  assert.doesNotMatch(hook,/localStorage|indexedDB|document\.cookie|fetch\s*\(|\/api\//)
  assert.equal((hook.match(/sessionStorage\.setItem\(/g)||[]).length,1)
  assert.match(hook,/sessionStorage\.setItem\(PRIVACY_KEY,String\(hidden\)\)/)
  assert.ok(reconstructedWalletCss().startsWith(old('app/(dashboard)/wallet-preview/wallet.css')))
  assert.ok(current('lib/wallet/README.md').startsWith(old('lib/wallet/README.md')))
})

test('R23.18 exact perimeter and unchanged financial and privacy protections',()=>{
  const base='e1bccd0eeba3eaf918f9ffc114d64c953f06abf5'
  const expected=["looga-dashboard/app/(dashboard)/wallet-preview/error.tsx","looga-dashboard/app/(dashboard)/wallet-preview/loading.tsx","looga-dashboard/app/(dashboard)/wallet-preview/wallet.css","looga-dashboard/components/wallet/WalletShell.tsx","looga-dashboard/components/wallet/WalletStates.tsx","looga-dashboard/hooks/wallet/useWalletResilience.ts","looga-dashboard/lib/wallet/README.md","looga-dashboard/lib/wallet/resilience.ts","looga-dashboard/tests/wallet-browser.cjs","looga-dashboard/tests/wallet-isolation.cjs","looga-dashboard/tests/wallet-overview.cjs","looga-dashboard/tests/wallet-provider-probe.txt"]
  assert.deepEqual(execFileSync('git',['diff','--name-only',base,'15e045fd726a531190c3a472eaa18cc2924b3712'],{cwd:root,encoding:'utf8'}).trim().split('\n').filter(Boolean).sort(),expected)
  const old=file=>execFileSync('git',['show',base+':looga-dashboard/'+file],{cwd:root,encoding:'utf8'})
  const current=file=>file==='components/wallet/WalletBalanceCard.tsx'?execFileSync('git',['show','627253248226b1c364abf05121c95d134e4775cb:looga-dashboard/components/wallet/WalletBalanceCard.tsx'],{cwd:root,encoding:'utf8'}):fs.readFileSync(path.join(root,'looga-dashboard',file),'utf8')
  for(const file of ['app/(dashboard)/wallet-preview/page.tsx','app/(dashboard)/wallet-preview/preview-access.ts','components/wallet/WalletPrivacyPanels.tsx','components/wallet/WalletPrivacyProvider.tsx','components/wallet/WalletPrivacyToggle.tsx','hooks/wallet/useWalletPrivacy.ts','lib/wallet/privacy.ts','hooks/wallet/useWallet.ts','lib/wallet/provider.ts','lib/wallet/types.ts','components/wallet/WithdrawalFlow.tsx','components/wallet/WalletBalanceCard.tsx','components/wallet/WalletOverview.tsx','components/wallet/WalletTransactions.tsx','components/wallet/WalletPayouts.tsx'])assert.equal(file==='components/wallet/WalletPrivacyPanels.tsx'?execFileSync('git',['show','15e045fd726a531190c3a472eaa18cc2924b3712:looga-dashboard/'+file],{cwd:root,encoding:'utf8'}):current(file),old(file))
  const shell=current('components/wallet/WalletShell.tsx')
  assert.match(shell,/useWallet\('wallet-preview-local',true\)/)
  assert.match(shell,/<PrivacyBalance state=\{safe\}\/>/)
  assert.match(shell,/<WalletPrivacyProvider authorized=\{!restricted\}>/)
  assert.match(read('loading.tsx'),/if\(!canViewWalletPreview\([\s\S]*?\)\)return null/)
  assert.doesNotMatch(read('error.tsx'),/error\.message|error\.digest|Portefeuille|wallet-preview/)
  for(const file of ["app/(dashboard)/wallet-preview/error.tsx","components/wallet/WalletStates.tsx","hooks/wallet/useWalletResilience.ts","lib/wallet/resilience.ts"])assert.doesNotMatch(current(file),/\bfetch\s*\(|\/api\/|supabase|geniuspay|localStorage|sessionStorage|setInterval/i)
  assert.ok(reconstructedWalletCss().startsWith(old('app/(dashboard)/wallet-preview/wallet.css')))
  assert.ok(current('lib/wallet/README.md').startsWith(old('lib/wallet/README.md')))
})

test('R23.19 exact perimeter, historical protections and isolated production laboratory',()=>{
  const base='15e045fd726a531190c3a472eaa18cc2924b3712'
  const expected=[".github/workflows/organizer-wallet-recipe.yml","looga-dashboard/app/(dashboard)/wallet-preview/wallet-rich.css","looga-dashboard/app/(dashboard)/wallet-preview/wallet.css","looga-dashboard/components/wallet/WalletBalanceCard.tsx","looga-dashboard/components/wallet/WalletDeferredPanels.tsx","looga-dashboard/components/wallet/WalletPrivacyPanels.tsx","looga-dashboard/components/wallet/WalletShell.tsx","looga-dashboard/lib/wallet/README.md","looga-dashboard/tests/wallet-browser.cjs","looga-dashboard/tests/wallet-isolation.cjs","looga-dashboard/tests/wallet-lighthouse.cjs","looga-dashboard/tests/wallet-provider-probe.txt"]
  assert.deepEqual(execFileSync('git',['diff','--name-only',base,'3a5e76cb85b34d9c54f76b44e3269e3faca9aafb'],{cwd:root,encoding:'utf8'}).trim().split('\n').filter(Boolean).sort(),expected)
  const old=file=>execFileSync('git',['show',base+':'+file],{cwd:root,encoding:'utf8'})
  const current=file=>file==='looga-dashboard/components/wallet/WalletAlerts.tsx'?execFileSync('git',['show','3a5e76cb85b34d9c54f76b44e3269e3faca9aafb:'+file],{cwd:root,encoding:'utf8'}):fs.readFileSync(path.join(root,file),'utf8')
  assert.equal(current('looga-dashboard/app/(dashboard)/wallet-preview/page.tsx'),old('looga-dashboard/app/(dashboard)/wallet-preview/page.tsx'))
  assert.equal(current('looga-dashboard/app/(dashboard)/wallet-preview/loading.tsx'),old('looga-dashboard/app/(dashboard)/wallet-preview/loading.tsx'))
  assert.equal(fs.existsSync(path.join(route,'WalletStyles.tsx')),false)
  const card='looga-dashboard/components/wallet/WalletBalanceCard.tsx'
  const expectedCard=old(card).replace("import { useRef,useState } from 'react'","import { lazy,Suspense,useRef,useState } from 'react'").replace("import WithdrawalFlow from './WithdrawalFlow'\n","").replace("/** R23.12","const WithdrawalFlow=lazy(()=>import('./WithdrawalFlow'))\n\n/** R23.12").replace("<WithdrawalFlow balance={balance} onClose={close} simulate={simulate}/>","<Suspense fallback={<section className=\"wallet-withdrawal\" aria-label=\"Préparation du retrait\"><p role=\"status\">Chargement de la simulation…</p><button type=\"button\" onClick={close}>Annuler</button></section>}><WithdrawalFlow balance={balance} onClose={close} simulate={simulate}/></Suspense>")
  assert.equal(current(card),expectedCard)
  assert.match(current(card),/balance!==null&&opened\?<Suspense/)
  assert.equal(current('looga-dashboard/components/wallet/WithdrawalFlow.tsx'),old('looga-dashboard/components/wallet/WithdrawalFlow.tsx'))
  const shell=current('looga-dashboard/components/wallet/WalletShell.tsx')
  const previous=file=>execFileSync('git',['show','27187bae98d207173cf30b620bb1cb790e05040d:'+file],{cwd:root,encoding:'utf8'})
  assert.equal(shell,previous('looga-dashboard/components/wallet/WalletShell.tsx').replace("from './WalletPrivacyPanels'","from './WalletDeferredPanels'"))
  assert.equal(current('looga-dashboard/tests/wallet-provider-probe.txt'),previous('looga-dashboard/tests/wallet-provider-probe.txt').replace("from '@/components/wallet/WalletPrivacyPanels'","from '@/components/wallet/WalletDeferredPanels'").replace("import '../wallet.css'","import '../wallet.css'\nimport '../wallet-rich.css'"))
  const deferred=current('looga-dashboard/components/wallet/WalletDeferredPanels.tsx')
  assert.equal((deferred.match(/lazy\(\(\)=>import\('\.\/WalletPrivacyPanels'\)/g)||[]).length,4)
  assert.equal((deferred.match(/if\(safe\.state!=='ready'&&safe\.state!=='refreshing'\)return <NoData/g)||[]).length,4)
  assert.match(deferred,/return authorized\?state:restricted/)
  assert.equal((deferred.match(/<Suspense key=\{scopeKey\} fallback=\{<NoData/g)||[]).length,4)
  assert.doesNotMatch(deferred,/\bfetch\s*\(|\/api\/|supabase|geniuspay|localStorage|sessionStorage|<input|<form|\.previous|\.data\b/i)
  for(const file of ['WalletOverview.tsx','WalletTransactions.tsx','WalletPayouts.tsx','WalletAlerts.tsx','WalletPrivacyProvider.tsx'])assert.equal(current('looga-dashboard/components/wallet/'+file),previous('looga-dashboard/components/wallet/'+file))
  assert.match(shell,/initialUnavailable:WalletDataState=\{state:'unavailable'/)
  assert.match(shell,/state\.state==='loading'&&!requested\?initialUnavailable:state/)
  assert.match(shell,/useWalletResilience\(visibleState,true,\(\)=>\{setRequested\(true\);refresh\(\)\}\)/)
  assert.equal(current('looga-dashboard/hooks/wallet/useWallet.ts'),old('looga-dashboard/hooks/wallet/useWallet.ts'))
  assert.equal(current('looga-dashboard/lib/wallet/provider.ts'),old('looga-dashboard/lib/wallet/provider.ts'))
  assert.doesNotMatch(shell,/\bfetch\s*\(|\/api\/|supabase|geniuspay|localStorage|sessionStorage/i)
  const panels='looga-dashboard/components/wallet/WalletPrivacyPanels.tsx'
  const historical=old(panels)
  const expectedPanels=historical.replace("import WalletTransactions from './WalletTransactions'\nimport WalletPayouts from './WalletPayouts'","import dynamic from 'next/dynamic'\n\n// The active tab alone loads its history renderer; keep privacy gating outside the chunks.\nconst HistoryLoading=()=> <p role=\"status\">Chargement de l’historique…</p>\nconst WalletTransactions=dynamic(()=>import('./WalletTransactions'),{loading:HistoryLoading})\nconst WalletPayouts=dynamic(()=>import('./WalletPayouts'),{loading:HistoryLoading})")
  assert.equal(current(panels),expectedPanels.replace("'use client'\n", "'use client'\nimport '../../app/(dashboard)/wallet-preview/wallet-rich.css'\n"))
  assert.equal((current(panels).match(/if\(!hidden\|\|!hasData\(safe\)\)/g)||[]).length,4)
  assert.match(current(panels),/const safe=authorized\?state:restricted/)
  assert.ok(reconstructedWalletCss().startsWith(old('looga-dashboard/app/(dashboard)/wallet-preview/wallet.css')))
  assert.ok(current('looga-dashboard/lib/wallet/README.md').startsWith(old('looga-dashboard/lib/wallet/README.md')))
  const workflow='.github/workflows/organizer-wallet-recipe.yml'
  const historicalWorkflow=execFileSync('git',['show','76f28a58e711bb9aa0ad6eff93ce54ec47cc4a5a:'+workflow],{cwd:root,encoding:'utf8'})
  assert.ok(historicalWorkflow.startsWith(old(workflow)))
  // Verify the current recipe differs only by authorized live-route/test changes and I01.10.04.01 common font delivery.
  const expectedLiveWorkflow=historicalWorkflow.replace("      - 'looga-dashboard/app/(dashboard)/wallet-preview/**'",()=>"      - 'looga-dashboard/app/(dashboard)/payouts/**'\n      - 'looga-dashboard/app/api/wallet/route.ts'\n      - 'looga-dashboard/app/(dashboard)/wallet-preview/**'").replace("run: node --test tests/wallet-isolation.cjs","run: node --test tests/wallet-isolation.cjs tests/wallet-live-mvp.cjs")
  const expectedFontWorkflow=expectedLiveWorkflow
    .replace("      - 'looga-dashboard/tests/wallet-*.cjs'","      - 'looga-dashboard/tests/wallet-*.cjs'\n      - 'looga-dashboard/app/layout.tsx'\n      - 'looga-dashboard/app/fonts.css'\n      - 'looga-dashboard/package*.json'\n      - 'looga-dashboard/tests/organizer-fonts*.cjs'")
    .replace("Measure immutable R23.18 baseline then R23.19 candidate","Measure R23.18 baseline and candidate with common local font delivery")
    .replace('            git worktree add --detach "$work" "$sha"','            git worktree add --detach "$work" "$sha"\n            if [ "$phase" = baseline ]; then node "$GITHUB_WORKSPACE/looga-dashboard/tests/organizer-fonts-baseline.cjs" "$work/looga-dashboard"; fi')
  assert.equal(current(workflow),expectedFontWorkflow.replace('branches: [feature/pro-event-studio]','branches: [develop]'))
  assert.match(current(workflow),/git worktree add --detach/)
  assert.match(current(workflow),/for phase in baseline candidate/)
  assert.match(current(workflow),/sha=15e045fd726a531190c3a472eaa18cc2924b3712/)
  const lab=current('looga-dashboard/tests/wallet-lighthouse.cjs')
  assert.match(lab,/Only disposable runner worktrees/)
  assert.match(lab,/Real production preview must remain blocked/)
  assert.match(lab,/c\.performance>=90&&c\.accessibility>=95&&c\.lcp<=2500&&c\.cls<=\.1&&c\.tbt<=200/)
  assert.match(lab,/assert\.deepEqual\(row\.forbiddenRequests,\[\]\)/)
  assert.equal(fs.existsSync(path.join(route,'lab')),false)
})


test('R23.19.04 immediate no-data panels exactly match original server markup',()=>{
  const React=require('react'),{renderToStaticMarkup}=require('react-dom/server')
  const savedTS=require.extensions['.ts'],savedTSX=require.extensions['.tsx']
  const compile=(m,filename)=>m._compile(ts.transpileModule(fs.readFileSync(filename,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.ReactJSX,target:ts.ScriptTarget.ES2020,esModuleInterop:true},fileName:filename}).outputText,filename)
  require.extensions['.ts']=compile
  require.extensions['.tsx']=compile
  try{
    const dir=path.join(root,'looga-dashboard/components/wallet')
    const immediate=require(path.join(dir,'WalletDeferredPanels.tsx'))
    for(const [oldName,newName] of [['WalletBalanceCard','NoDataBalance'],['WalletOverview','NoDataOverview'],['WalletTransactions','NoDataTransactions'],['WalletPayouts','NoDataPayouts']]){
      const original=require(path.join(dir,oldName+'.tsx')).default
      for(const status of ['loading','restricted','unavailable']){
        const state=status==='loading'?{state:status}:{state:status,message:'Never display raw provider copy'}
        const oldHtml=renderToStaticMarkup(React.createElement(original,{state}))
        const newHtml=renderToStaticMarkup(React.createElement(immediate[newName],{status}))
        assert.equal(newHtml,oldHtml,oldName+' '+status)
      }
    }
  }finally{
    if(savedTS)require.extensions['.ts']=savedTS;else delete require.extensions['.ts']
    if(savedTSX)require.extensions['.tsx']=savedTSX;else delete require.extensions['.tsx']
  }
})

test('R23.19.05 deferred CSS is a lossless partition of the validated stylesheet',()=>{
  const original=execFileSync('git',['show','ce7e68db6db207b2440ed206e059c6bf12b67e53:looga-dashboard/app/(dashboard)/wallet-preview/wallet.css'],{cwd:root,encoding:'utf8'})
  assert.equal(reconstructedWalletCss(),original)
  const initial=read('wallet.css'),rich=read('wallet-rich.css')
  assert.doesNotMatch(initial,/\.wallet-journal-day\s*\{|\.wallet-payout-card\s*\{|\.wallet-withdrawal\s*\{|\.wallet-analysis-ring\s*\{/)
  assert.match(rich,/\.wallet-journal-day\s*\{/)
  assert.match(rich,/\.wallet-payout-card\s*\{/)
  assert.match(rich,/\.wallet-withdrawal\s*\{/)
  assert.match(rich,/\.wallet-analysis-ring\s*\{/)
  assert.doesNotMatch(rich,/@import|url\s*\(/i)
  assert.equal(fs.readFileSync(path.join(root,'looga-dashboard/components/wallet/WalletDeferredPanels.tsx'),'utf8'),execFileSync('git',['show','ce7e68db6db207b2440ed206e059c6bf12b67e53:looga-dashboard/components/wallet/WalletDeferredPanels.tsx'],{cwd:root,encoding:'utf8'}))
})


test('R23.20 exact perimeter and refresh protection',()=>{
  const base='3a5e76cb85b34d9c54f76b44e3269e3faca9aafb'
  const expected=['components/wallet/WalletAlerts.tsx','lib/wallet/README.md','lib/wallet/vigilance.ts','tests/wallet-browser.cjs','tests/wallet-isolation.cjs','tests/wallet-overview.cjs'].map(p=>'looga-dashboard/'+p).sort()
  assert.deepEqual(execFileSync('git',['diff','--name-only',base,'76f28a58e711bb9aa0ad6eff93ce54ec47cc4a5a'],{cwd:root,encoding:'utf8'}).trim().split('\n').filter(Boolean).sort(),expected)
  const read=p=>fs.readFileSync(path.join(root,'looga-dashboard',p),'utf8')
  assert.match(read('lib/wallet/vigilance.ts'),/state\.state==='refreshing'\|\|state\.state==='unavailable'\)return \{state:state\.state,signals:\[\]\}/)
  assert.match(read('components/wallet/WalletAlerts.tsx'),/Les constats seront disponibles après actualisation/)
})


test('authorized live MVP delta is exact; preserve legacy financial API, Supabase and other apps',()=>{
  const base='76f28a58e711bb9aa0ad6eff93ce54ec47cc4a5a'
  const expected=[".github/workflows/organizer-dashboard-recipe.yml",".github/workflows/organizer-events-recipe.yml",".github/workflows/organizer-wallet-recipe.yml","looga-dashboard/app/(dashboard)/payouts/NewPayoutModal.tsx","looga-dashboard/app/(dashboard)/payouts/PayoutsClient.tsx","looga-dashboard/app/(dashboard)/payouts/page.tsx","looga-dashboard/app/api/wallet/route.ts","looga-dashboard/components/layout/HybridNavigation.tsx","looga-dashboard/components/wallet/LiveWalletShell.tsx","looga-dashboard/lib/wallet/README.md","looga-dashboard/lib/wallet/live-mvp.ts","looga-dashboard/lib/wallet/live-transport.ts","looga-dashboard/tests/wallet-isolation.cjs","looga-dashboard/tests/wallet-live-mvp.cjs","looga-dashboard/tests/wallet-browser.cjs","looga-dashboard/lib/events/browser-recipe.cjs","looga-dashboard/components/wallet/LivePayoutHistory.tsx","looga-dashboard/components/wallet/wallet-live.css"].sort()
  // I01.10.01: pin the historical live MVP perimeter at its audited closing commit.
  const changed=execFileSync('git',['diff','--name-only',base,'5c7881d3b252476b7cb5afba1fc4bd7d3285f9e4'],{cwd:root,encoding:'utf8'}).trim().split('\n').filter(Boolean).sort()
  assert.deepEqual(changed,expected)
  // Preserve all wallet runtime files after the authorized login integration.
  assert.equal(execFileSync('git',['diff','--name-only','5c7881d3b252476b7cb5afba1fc4bd7d3285f9e4','HEAD','--','looga-dashboard/app/(dashboard)/payouts','looga-dashboard/app/(dashboard)/wallet-preview','looga-dashboard/app/api/wallet','looga-dashboard/components/wallet','looga-dashboard/hooks/wallet','looga-dashboard/lib/wallet','looga-dashboard/lib/payouts.ts'],{cwd:root,encoding:'utf8'}).trim(),'')
  assert.equal(execFileSync('git',['diff','--name-only',base,'d692af64cd21ef98934194ceec625ab122ef9594','--','looga-dashboard/app/api/payouts','looga-dashboard/lib/payouts.ts','looga-dashboard/lib/supabase','looga-webapp','looga-client','looga-scan','back-office','packages','looga-dashboard/app/(dashboard)/wallet-preview',':(exclude)looga-webapp/tests/visual-recipe.cjs',':(literal,exclude)looga-webapp/components/profile/ProfileScreen.tsx',':(literal,exclude)looga-webapp/app/parametres/page.tsx',':(literal,exclude)looga-webapp/app/organisateur/page.tsx',':(literal,exclude)looga-webapp/components/PublicFooter.tsx',':(literal,exclude)looga-webapp/components/AboutFooter.tsx',':(literal,exclude)looga-webapp/app/tickets/[id]/page.tsx',':(literal,exclude)looga-webapp/components/tickets/TicketQRModal.tsx',':(literal,exclude)looga-webapp/app/globals.css',':(literal,exclude)looga-webapp/app/events/[id]/page.tsx',':(literal,exclude)looga-webapp/app/a-propos/page.tsx',':(literal,exclude)looga-webapp/components/LegalInfoPage.tsx',':(literal,exclude)looga-webapp/components/tickets/TicketCard.tsx',':(literal,exclude)looga-webapp/components/InfoPage.tsx',':(literal,exclude)looga-webapp/app/contact/page.tsx',':(literal,exclude)looga-dashboard/app/(dashboard)/events/[id]/edit/page.tsx'],{cwd:root,encoding:'utf8'}).trim(),'')
})


// DF07 authorizes a separate, audited event-time/security perimeter; keep the historical wallet audit intact.
test('DF07 authorized cross-app delta and continued financial isolation',()=>{
 const before='d692af64cd21ef98934194ceec625ab122ef9594'
 const approved=[
  // ORG10 public ticket selection, server offers and shared ticket contracts.
  "looga-webapp/lib/api/advanced-ticketing.ts",
  "looga-webapp/lib/api/ticket-offers.ts",
  "packages/event-ticketing/index.ts",
  "packages/event-ui/event-tickets.ts",
  "packages/event-ui/styles/event-tickets.css",
  // ORG09: public event presentation and private studio media contracts only.
  "looga-webapp/app/layout.tsx",
  "looga-webapp/app/organisateur/[id]/ProfileView.tsx",
  "looga-webapp/app/organisateur/[id]/page.tsx",
  "looga-webapp/app/organisateur/[id]/profile.css",
  "looga-webapp/lib/api/event-studio.ts",
  "packages/event-studio/index.ts",
  "back-office/app/(admin)/events/EventsTable.tsx",
  "back-office/app/api/admin/events/route.ts",
  "back-office/types/index.ts",
  "back-office/package.json",
  "back-office/package-lock.json",
  "back-office/app/layout.tsx",
  "back-office/app/globals.css",
  "looga-client/metro.config.js",
  "looga-client/src/app/(tabs)/explore.tsx",
  "looga-client/src/app/(tabs)/tickets.tsx",
  "looga-client/src/app/event/[id].tsx",
  "looga-client/src/app/payment/[eventId].tsx",
  "looga-client/src/app/ticket/[id].tsx",
  "looga-client/src/components/events/CategoryTabs.tsx",
  "looga-client/src/components/events/EventCard.tsx",
  "looga-client/src/hooks/useEvents.ts",
  "looga-client/src/lib/api/events.ts",
  "looga-client/src/lib/api/payment.ts",
  "looga-client/src/types/event.ts",
  "looga-client/src/types/ticket.ts",
  "looga-scan/app/(main)/scan.tsx",
  "looga-scan/components/events/EventSelectCard.tsx",
  "looga-scan/lib/api/events.ts",
  "looga-scan/lib/api/scan.ts",
  "looga-scan/metro.config.js",
  "looga-scan/types/scan.ts",
  "looga-webapp/app/events/[id]/page.tsx",
  "looga-webapp/app/tickets/[id]/page.tsx",
  "looga-webapp/app/tickets/page.tsx",
  "looga-webapp/components/CategoryBubbles.tsx",
  "looga-webapp/components/EventCard.tsx",
  "looga-webapp/components/PublicFooter.tsx",
  "looga-webapp/components/SecretVenue.tsx",
  "looga-webapp/components/search/EventMap.tsx",
  "looga-webapp/components/TicketModal.tsx",
  "looga-webapp/components/search/SearchFilters.tsx",
  "looga-webapp/components/tickets/TicketCard.tsx",
  "looga-webapp/lib/api/events.ts",
  "looga-webapp/lib/api/payment.ts",
  "looga-webapp/lib/api/tickets.ts",
  "looga-webapp/lib/ticketPdf.ts",
  "looga-webapp/package-lock.json",
  "looga-webapp/package.json",
  "looga-webapp/types/index.ts",
  "packages/event-time/README.md",
  "packages/event-time/conversion.ts",
  "packages/event-time/edge-preview/DF07.15-CUTOVER.md",
  "packages/event-time/edge-preview/README.md",
  "packages/event-time/edge-preview/SEC-DF07.md",
  "packages/event-time/edge-preview/patch-plan.json",
  "packages/event-time/edge-preview/prepare-edge.cjs",
  "packages/event-time/edge-preview/release/README.md",
  "packages/event-time/edge-preview/release/edge-principal/events.json",
  "packages/event-time/edge-preview/release/edge-principal/payment.json",
  "packages/event-time/edge-preview/release/edge-principal/scan.json",
  "packages/event-time/edge-preview/release/edge-principal/tickets.json",
  "packages/event-time/edge-preview/release/edge-test/events.json",
  "packages/event-time/edge-preview/release/edge-test/payment.json",
  "packages/event-time/edge-preview/release/edge-test/scan.json",
  "packages/event-time/edge-preview/release/edge-test/tickets.json",
  "packages/event-time/edge-preview/release/manifest.json",
  "packages/event-time/edge-preview/release/migration-candidate.sql",
  "packages/event-time/edge-preview/release/original-functions.sql",
  "packages/event-time/edge-preview/release/preflight-readonly.sql",
  "packages/event-time/edge-preview/release/rehearsal-baseline.sql",
  "packages/event-time/edge-preview/release/rehearsal-concurrency-verify.sql",
  "packages/event-time/edge-preview/release/rehearsal-session-a.sql",
  "packages/event-time/edge-preview/release/rehearsal-session-b.sql",
  "packages/event-time/edge-preview/release/rehearsal-verify.sql",
  "packages/event-time/edge-preview/release/sandbox/README.md",
  "packages/event-time/edge-preview/release/sandbox/index.ts",
  "packages/event-time/edge-preview/release/sandbox/sandbox.test.cjs",
  "packages/event-time/edge-preview/temporal-release/CV01-CV08.md",
  "packages/event-time/edge-preview/temporal-release/CV09-CV10.md",
  "packages/event-time/edge-preview/temporal-release/MERGE-DEVELOP.md",
  "packages/event-time/edge-preview/temporal-release/README.md",
  "packages/event-time/edge-preview/temporal-release/baseline.sql",
  "packages/event-time/edge-preview/temporal-release/cv10-end-guard.sql",
  "packages/event-time/edge-preview/temporal-release/cv10-phase1-reservation.sql",
  "packages/event-time/edge-preview/temporal-release/cv10-phase2-admission.sql",
  "packages/event-time/edge-preview/temporal-release/cv10-verify.sql",
  "packages/event-time/edge-preview/temporal-release/events-candidate.json",
  "packages/event-time/edge-preview/temporal-release/migration-temporal.sql",
  "packages/event-time/edge-preview/temporal-release/verify.sql",
  "packages/event-time/event-time.test.cjs",
  "packages/event-time/formatters.ts",
  "packages/event-time/index.ts",
  "packages/event-time/lifecycle.ts",
  "packages/event-time/payment-attempt.test.cjs",
  "packages/event-time/payment-attempt.ts",
  "packages/event-time/periods.ts",
  "packages/event-time/ticket.ts",
  "packages/event-time/types.ts",
  "packages/event-time/validation.ts",
  "packages/event-ui/category-catalog.ts",
  "packages/event-ui/city-catalog.ts",
  "looga-client/package.json",
  "looga-client/package-lock.json",
  "looga-client/app.json",
  "looga-client/src/hooks/useVisitorLocation.ts",
  "packages/event-ui/coordinates.ts",
  "packages/event-ui/nearby.ts",
  "packages/event-ui/nearby.test.cjs",
  "looga-client/src/app/(tabs)/favorites.tsx",
  "looga-client/src/lib/api/favorites.ts",
  "looga-client/src/lib/store/savedStore.ts",
  "looga-webapp/app/favorites/page.tsx",
  "looga-webapp/lib/api/favorites.ts",
  "looga-webapp/lib/store/savedStore.ts",
  "looga-webapp/lib/store/authStore.ts",
  "looga-client/src/lib/store/authStore.ts",
  "packages/event-ui/favorite-session.ts",
  "packages/event-ui/favorite-affinity.ts",
  "packages/event-ui/favorite-history.ts",
  "packages/event-ui/purchase-affinity.ts",
  "packages/event-ui/favorites-migration.ts",
  "packages/event-ui/favorites-sync.test.cjs",
  "packages/event-ui/favorites-sync.ts",
  "packages/event-ui/recommendation-profile.ts",
  "packages/event-ui/recommendations.test.cjs",
  "packages/event-ui/recommendations.ts",
  "packages/event-ui/visitor-preferences.ts",
  "packages/event-ui/public-recommendations.ts",
  "packages/event-ui/recommendation-diversity.ts",
  "looga-webapp/hooks/useRecommendationPreferences.ts",
  "looga-client/src/hooks/useRecommendationPreferences.ts",
  "looga-webapp/components/profile/RecommendationPreferences.tsx",
  "looga-webapp/app/parametres/page.tsx",
  "looga-client/src/app/recommendation-preferences.tsx",
  "looga-client/src/app/(tabs)/profile.tsx",
  "looga-webapp/components/home/Recommendations.tsx",
  "looga-webapp/app/page.tsx",
  "looga-client/src/components/events/Recommendations.tsx",
  "looga-client/src/app/(tabs)/index.tsx",
  "looga-webapp/hooks/useVisitorLocation.ts",
  "looga-webapp/app/search/page.tsx",
  "looga-webapp/components/search/SearchResults.tsx",
  "packages/event-ui/city-release/01-schema-candidate.sql",
  "packages/event-ui/city-release/02-backfill-candidate.sql",
  "packages/event-ui/city-release/03-verify-readonly.sql",
  "packages/event-ui/city-release/README.md",
  "packages/event-ui/event-card.ts",
  "packages/event-ui/event-detail.ts",
  "packages/event-ui/event-schedule.ts"
].sort()
 const diff=(...paths)=>execFileSync('git',['diff','--name-only',before,'HEAD','--',...paths],{cwd:root,encoding:'utf8'}).trim().split('\n').filter(Boolean).sort()
 assert.deepEqual(diff('looga-webapp','looga-client','looga-scan','back-office','packages'),approved)
 assert.deepEqual(diff('looga-dashboard/app/api/payouts','looga-dashboard/lib/payouts.ts','looga-dashboard/lib/supabase','looga-dashboard/app/(dashboard)/wallet-preview','looga-dashboard/app/(dashboard)/payouts','looga-dashboard/app/api/wallet','looga-dashboard/components/wallet','looga-dashboard/hooks/wallet','looga-dashboard/lib/wallet'),[])
})

test('ORG10 cross-app changes stay within the reviewed ticketing perimeter',()=>{
 // Historical approvals must not authorize new changes to those paths.
 const org10Delta=[
  'looga-webapp/app/events/[id]/page.tsx',
  'looga-webapp/app/tickets/[id]/page.tsx',
  'looga-webapp/app/tickets/page.tsx',
  'looga-webapp/components/EventCard.tsx',
  'looga-webapp/components/TicketModal.tsx',
  'looga-webapp/lib/api/advanced-ticketing.ts',
  'looga-webapp/lib/api/events.ts',
  'looga-webapp/lib/api/ticket-offers.ts',
  'looga-webapp/lib/api/tickets.ts',
  'looga-webapp/types/index.ts',
  'packages/event-ticketing/index.ts',
  'packages/event-ui/event-card.ts',
  'packages/event-ui/event-tickets.ts',
  'packages/event-ui/styles/event-tickets.css',
 ].sort()
 const current=execFileSync('git',['diff','--name-only','77ec9b3fcb0ac0b877d106066e8f3fa6f08a73b','HEAD','--',
  'looga-webapp','looga-client','looga-scan','back-office','packages'],{cwd:root,encoding:'utf8'}).trim().split('\n').filter(Boolean).sort()
 assert.deepEqual(current,org10Delta)
})
