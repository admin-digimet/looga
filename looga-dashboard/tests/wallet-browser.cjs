const { chromium } = require('playwright')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const axe = require.resolve('axe-core/axe.min.js')
const origin = process.env.WALLET_ORIGIN || 'http://127.0.0.1:3100'
const mode = process.env.WALLET_EXPECT
const phase = process.env.WALLET_PHASE || mode
const out = process.env.WALLET_OUTPUT || 'wallet-recipe-output'

async function run() {
  assert.ok(['enabled','blocked'].includes(mode))
  fs.mkdirSync(out,{recursive:true})
  const browser = await chromium.launch({headless:true})
  const report = []
  try {
    for (const width of mode === 'enabled' ? [320,360,390,430,768,1024,1280,1440,1920] : [390,1440]) {
      const context = await browser.newContext({viewport:{width,height:900}})
      const forbidden = [], errors = []
      await context.route('**/*', async route => {
        const url = new URL(route.request().url())
        if (url.origin !== origin || /^\/api\//.test(url.pathname) || /\/payment(?:\/|$)/i.test(url.pathname)) {
          forbidden.push(url.pathname)
          return route.abort()
        }
        return route.continue()
      })
      const page = await context.newPage()
      page.on('pageerror', e => errors.push(e.message))
      const response = await page.goto(origin+'/wallet-preview'+(mode==='blocked'&&width===390?'?tab=documents':''),{waitUntil:'networkidle'})
      assert.ok(response, 'Missing wallet navigation response')
      assert.ok(response.status() < 500, 'Wallet server error: HTTP '+response.status()+' at '+page.url())
      const wallet = page.locator('.looga-wallet')
      if (mode === 'enabled') {
        await wallet.getByRole('heading',{name:'Portefeuille',exact:true}).waitFor()
        assert.equal(await wallet.getByRole('heading',{level:1}).count(),1)
        assert.equal(await wallet.getByRole('heading',{level:2,name:'Vue d’ensemble',exact:true}).count(),1)
        assert.equal(await wallet.getByRole('heading',{level:3,name:'Informations financières indisponibles',exact:true}).count(),1)
        assert.equal(await wallet.getByText('Ton centre financier Looga.',{exact:true}).count(),1)
        assert.equal(await page.locator('main').count(),1)
        assert.equal(await wallet.locator('.wallet-content > .wallet-header + .wallet-balance-card + .wallet-navigation + .wallet-overview').count(),1)
        const nav=wallet.getByRole('navigation',{name:'Navigation du portefeuille'})
        const tabs=[['overview','Vue d’ensemble'],['transactions','Transactions'],['payouts','Reversements'],['accounts','Comptes'],['documents','Documents']]
        assert.equal(await nav.getByRole('link').count(),5)
        assert.equal(await wallet.locator('a').count(),5)
        assert.equal(await wallet.locator('[role="button"],[role="tab"],[tabindex="0"]').count(),0)
        for(const [id,label] of tabs) {
          const link=nav.getByRole('link',{name:label,exact:true})
          assert.equal(await link.getAttribute('href'),id==='overview'?'/wallet-preview':'/wallet-preview?tab='+id)
          assert.ok((await link.boundingBox()).height>=44)
        }
        assert.equal(await nav.locator('[aria-current="page"]').count(),1)
        assert.equal(await nav.locator('[aria-current="page"]').innerText(),'Vue d’ensemble')
        const geometry = await wallet.evaluate(el=>{
          const content=el.querySelector('.wallet-content'), header=el.querySelector('.wallet-header')
          const panel=el.querySelector('.wallet-overview-empty')
          const bounds=content.getBoundingClientRect()
          return {width:bounds.width,headerBeforePanel:header.getBoundingClientRect().bottom<=panel.getBoundingClientRect().top,
            fits:[content,header,panel,...el.querySelectorAll('h1,h2,h3,p')].every(n=>n.scrollWidth<=n.clientWidth+1),
            bg:getComputedStyle(el).backgroundColor,fg:getComputedStyle(el).color}
        })
        assert.ok(geometry.width>0 && geometry.width<=1440.5)
        assert.equal(geometry.headerBeforePanel,true)
        assert.equal(geometry.fits,true)
        assert.equal(geometry.bg,'rgb(244, 243, 239)')
        assert.equal(geometry.fg,'rgb(25, 25, 25)')
        assert.equal(await wallet.getByRole('heading',{name:'Informations financières indisponibles'}).count(),1)
        const card=wallet.getByRole('region',{name:'Solde du portefeuille'})
        const assertHiddenCard=async()=>{
          assert.equal(await card.count(),1)
          assert.equal(await card.getAttribute('data-state'),'unavailable')
          for(const key of ['gross','fee','net']) assert.equal(await card.getByTestId('wallet-'+key).innerText(),'—')
          assert.equal(await card.getByRole('button',{name:'Retirer mes fonds'}).isDisabled(),true)
          assert.equal(await wallet.locator('button').count(),1)
          assert.equal(await wallet.locator('input,form').count(),0)
          assert.equal(await card.evaluate(el=>el.scrollWidth<=el.clientWidth+1),true)
          assert.equal(await card.evaluate(el=>getComputedStyle(el).backgroundColor),'rgb(25, 25, 25)')
        }
        await assertHiddenCard()
        const kpis=wallet.getByTestId('wallet-kpis')
        assert.equal(await kpis.locator('dd').count(),4)
        assert.deepEqual(await kpis.locator('dd').allTextContents(),['—','—','—','—'])
        for(const key of ['wallet-distribution','wallet-payout-chart','wallet-recent']){
          assert.equal(await wallet.getByTestId(key).count(),1)
          assert.equal(await wallet.getByTestId(key).locator('svg,button').count(),0)
        }
        assert.equal(await wallet.evaluate(el=>Array.from(el.querySelectorAll('.wallet-analysis-panel')).every(n=>n.scrollWidth<=n.clientWidth+1)),true)
        assert.doesNotMatch(await wallet.innerText(),/FCFA|\d{3,}/)
        assert.equal(await wallet.evaluate(el=>el.scrollWidth<=el.clientWidth+1),true)
        assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth+1),true)
        assert.equal(await page.locator('a[href^="/wallet-preview"]:not(.wallet-nav-link)').count(),0)
        assert.equal(await page.locator('a[href="/payouts"]').count(),1)
        await page.addScriptTag({path:axe})
        const result = await page.evaluate(async()=>window.axe.run('.looga-wallet',{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21a','wcag21aa']}}))
        assert.deepEqual(result.violations.map(v=>v.id),[])
        await page.screenshot({path:path.join(out,phase+'-'+width+'.png'),fullPage:true})
        // Exercise a deep tab on every viewport, including automatic rail visibility.
        const assertTab=async(id,label)=>{
          await wallet.getByRole('heading',{level:2,name:label,exact:true}).waitFor()
          await page.waitForFunction(id=> (new URL(location.href).searchParams.get('tab')||'overview')===id,id)
          assert.equal(await nav.locator('[aria-current="page"]').count(),1)
          assert.equal(await nav.locator('[aria-current="page"]').innerText(),label)
          assert.equal(await wallet.getByRole('heading',{level:1,name:'Portefeuille'}).count(),1)
          assert.equal(await wallet.getByRole('heading',{level:2}).count(),1)
          await assertHiddenCard()
          if(id==='transactions'){
            const journal=wallet.getByTestId('wallet-journal')
            assert.equal(await journal.getAttribute('data-state'),'unavailable')
            assert.equal(await journal.locator('details,summary,button').count(),0)
          }
          assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),true)
          assert.equal(await wallet.evaluate(el=>el.scrollWidth<=el.clientWidth+1),true)
          await page.waitForFunction(()=>{
            const n=document.querySelector('.wallet-navigation'),a=n?.querySelector('[aria-current="page"]')
            if(!n||!a)return false
            const r=n.getBoundingClientRect(),s=a.getBoundingClientRect()
            return s.left>=r.left-1&&s.right<=r.right+1
          })
        }
        const journalResponse=await page.goto(origin+'/wallet-preview?tab=transactions',{waitUntil:'networkidle'})
        assert.equal(journalResponse.status(),200)
        await assertTab('transactions','Transactions')
        await page.addScriptTag({path:axe})
        const journalAxe=await page.evaluate(async()=>window.axe.run('.looga-wallet',{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21a','wcag21aa']}}))
        assert.deepEqual(journalAxe.violations.map(v=>v.id),[])
        const deepResponse=await page.goto(origin+'/wallet-preview?tab=documents',{waitUntil:'networkidle'})
        assert.equal(deepResponse.status(),200,'Deep link must render successfully')
        await assertTab('documents','Documents')
        await page.addScriptTag({path:axe})
        const documentAxe=await page.evaluate(async()=>window.axe.run('.looga-wallet',{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21a','wcag21aa']}}))
        assert.deepEqual(documentAxe.violations.map(v=>v.id),[])
        if(width===390||width===1440) {
          await nav.getByRole('link',{name:'Vue d’ensemble',exact:true}).click()
          await assertTab('overview','Vue d’ensemble')
          for(const [id,label] of tabs.slice(1)) {
            const link=nav.getByRole('link',{name:label,exact:true})
            await link.focus()
            await page.keyboard.press('Enter')
            await assertTab(id,label)
          }
          await page.reload({waitUntil:'networkidle'})
          await assertTab('documents','Documents')
          await page.goBack()
          await assertTab('accounts','Comptes')
          await page.goForward()
          await assertTab('documents','Documents')
          for(const query of ['?tab=unknown','?tab=transactions&tab=accounts','?tab=https%3A%2F%2Fexample.com']) {
            await page.goto(origin+'/wallet-preview'+query,{waitUntil:'networkidle'})
            await wallet.getByRole('heading',{level:2,name:'Vue d’ensemble',exact:true}).waitFor()
            assert.equal(await nav.locator('[aria-current="page"]').innerText(),'Vue d’ensemble')
          }
          // Explicitly verify Tab reaches the next link and Enter activates it.
          await nav.getByRole('link',{name:'Vue d’ensemble',exact:true}).focus()
          await page.keyboard.press('Tab')
          assert.equal(await nav.getByRole('link',{name:'Transactions',exact:true}).evaluate(el=>el===document.activeElement),true)
          await page.keyboard.press('Enter')
          await assertTab('transactions','Transactions')
        }
        report.push({phase,width,scenario:'wallet-url-navigation',status:'passed',financialRequests:0,externalRequests:0})
      } else {
        // App Router may stream a notFound boundary with HTTP 200.
        await page.waitForFunction(()=>document.querySelector('.looga-wallet')===null && (document.body.innerText.includes('404')||document.body.innerText.includes('This page could not be found')))
        assert.equal(await wallet.count(),0)
        assert.equal(await page.getByRole('heading',{name:'Portefeuille',exact:true}).count(),0)
        assert.ok(response.status()===404||response.status()===200)
      }
      assert.deepEqual(forbidden,[])
      assert.deepEqual(errors,[])
      report.push({phase,width,expected:mode,status:'passed',http:response.status(),financialRequests:0,externalRequests:0})
      await context.close()
    }
    if(mode==='enabled') {
      // CI-only probe: real React hook with deferred, in-memory transport.
      const context = await browser.newContext()
      const forbidden = [], errors = []
      await context.route('**/*', async route => {
        const url = new URL(route.request().url())
        if (url.origin !== origin || /^\/api\//.test(url.pathname)) {
          forbidden.push(url.pathname)
          return route.abort()
        }
        return route.continue()
      })
      const page = await context.newPage()
      page.on('pageerror', e=>errors.push(e.message))
      await page.goto(origin+'/wallet-preview/provider-probe',{waitUntil:'networkidle'})
      const value = name => page.getByTestId(name)
      const wait = async (name,expected) => page.waitForFunction(([name,expected])=>document.querySelector('[data-testid="'+name+'"]')?.textContent===expected,[name,String(expected)])
      const click = name => page.getByRole('button',{name,exact:true}).click()
      const count = async () => Number(await value('count').innerText())
      const next = async action => { const n=await count(); await click(action); await page.waitForFunction(n=>Number(document.querySelector('[data-testid="count"]')?.textContent)>n,n) }
      const storage = () => page.evaluate(()=>JSON.stringify([Object.entries(localStorage).sort(),Object.entries(sessionStorage).sort()]))
      await page.waitForFunction(()=>Number(document.querySelector('[data-testid="count"]')?.textContent)>0)
      const before=await storage()
      const card=page.getByRole('region',{name:'Solde du portefeuille'})
      const format=n=>new Intl.NumberFormat('fr-FR',{maximumFractionDigits:0}).format(n)+' FCFA'
      const assertCard=async(state,gross,fee,net)=>{
        assert.equal(await card.getAttribute('data-state'),state)
        for(const [key,val] of [['gross',gross],['fee',fee],['net',net]]) {
          assert.equal(await card.getByTestId('wallet-'+key).innerText(),val===null?'—':format(val))
        }
        assert.equal(await card.getByRole('button',{name:'Retirer mes fonds'}).isDisabled(),true)
      }
      await wait('state','loading');await wait('amount','none');await assertCard('loading',null,null,null)
      await click('Resolve 1000');await wait('state','ready');await wait('amount',1000);await wait('source','preview')
      await assertCard('ready',1000,80,920)
      await next('Refresh');await wait('state','refreshing');await wait('amount',1000);await assertCard('refreshing',1000,80,920)
      await next('Refresh');await click('Resolve 2000');await wait('state','ready');await wait('amount',2000);await assertCard('ready',2000,160,1840)
      await click('Resolve aborted');await wait('amount',2000)
      await next('Refresh');await click('Network error');await wait('state','unavailable');await wait('amount',2000);await assertCard('unavailable',null,null,null)
      await next('Refresh');await click('Malformed');await wait('state','unavailable');await wait('amount',2000)
      await next('Switch identity');await wait('state','loading');await wait('amount','none');await wait('source','none')
      await click('Resolve 1000');await wait('state','ready');await wait('amount',1000)
      await next('Refresh');await click('Resolve zero');await wait('state','ready');await wait('amount',0);await assertCard('ready',0,0,0)
      await next('Refresh');await click('Resolve inconsistent');await wait('state','ready');await wait('amount',1200);await assertCard('inconsistent',1200,null,null)
      await page.addScriptTag({path:axe})
      const cardAxe=await page.evaluate(async()=>window.axe.run('.looga-wallet',{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21a','wcag21aa']}}))
      assert.deepEqual(cardAxe.violations.map(v=>v.id),[])
      await page.setViewportSize({width:320,height:900})
      assert.equal(await card.evaluate(el=>el.scrollWidth<=el.clientWidth+1),true)
      await next('Refresh');await click('Deny response');await wait('state','restricted');await wait('amount','none');await assertCard('restricted',null,null,null)
      await next('Refresh');await click('Revoke');await wait('state','restricted');await wait('amount','none')
      await click('Resolve aborted');await wait('amount','none')
      await next('Regrant');await wait('state','loading');await wait('amount','none')
      await click('Malformed');await wait('state','unavailable');await wait('amount','none')
      const overview=page.locator('.wallet-overview')
      const kpis=overview.getByTestId('wallet-kpis')
      const chart=overview.getByTestId('wallet-payout-chart')
      const recent=overview.getByTestId('wallet-recent')
      await next('Refresh');await click('Resolve overview');await wait('amount',1250000)
      assert.deepEqual(await kpis.locator('dd').allTextContents(),[2500000,1000000,250000,1250000].map(format))
      assert.equal(await overview.getByTestId('wallet-distribution').locator('circle').count(),3)
      assert.equal(await recent.locator('li').count(),5)
      assert.equal(await chart.getAttribute('data-state'),'unavailable')
      assert.equal(await chart.locator('button').count(),0)
      await click('Toggle chart capability')
      await chart.getByRole('button',{name:'6 mois',exact:true}).waitFor()
      assert.equal(await chart.getByTestId('wallet-chart-total').innerText(),format(2100))
      await chart.getByRole('button',{name:'3 mois',exact:true}).click()
      assert.equal(await chart.getByTestId('wallet-chart-total').innerText(),format(2000))
      assert.equal(await chart.locator('dd').count(),3)
      assert.doesNotMatch(await overview.innerText(),/fixture private note/)
      for(const width of [320,360,390,430,768,1024,1280,1440,1920]){
        await page.setViewportSize({width,height:900})
        assert.equal(await overview.evaluate(el=>[el,...el.querySelectorAll('.wallet-analysis-panel')].every(n=>n.scrollWidth<=n.clientWidth+1)),true)
      }
      const analysisAxe=await page.evaluate(async()=>window.axe.run('.looga-wallet',{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21a','wcag21aa']}}))
      assert.deepEqual(analysisAxe.violations.map(v=>v.id),[])
      await next('Refresh');await wait('state','refreshing')
      assert.equal(await chart.getByTestId('wallet-chart-total').innerText(),format(2000))
      await click('Network error');await wait('state','unavailable')
      assert.deepEqual(await kpis.locator('dd').allTextContents(),['—','—','—','—'])
      assert.equal(await recent.locator('li').count(),0)
      await next('Refresh');await click('Resolve overview');await wait('state','ready')
      await next('Refresh');await click('Deny response');await wait('state','restricted')
      assert.deepEqual(await kpis.locator('dd').allTextContents(),['—','—','—','—'])
      assert.equal(await chart.locator('button,svg').count(),0)
      assert.equal(await recent.locator('li').count(),0)
      report.push({phase,scenario:'financial-overview-isolation',status:'passed',financialRequests:0,externalRequests:0})
      const journal=page.getByTestId('wallet-journal')
      const checkJournal=async(expected,count)=>{
        await page.waitForFunction(expected=>document.querySelector('[data-testid="wallet-journal"]')?.getAttribute('data-state')===expected,expected)
        assert.equal(await journal.locator('details').count(),count)
      }
      await checkJournal('restricted',0)
      await next('Refresh');await click('Resolve 1000');await wait('state','ready')
      await checkJournal('unavailable',0)
      await click('Enable journal');await checkJournal('ready',4)
      assert.deepEqual(await journal.locator('h3 time').evaluateAll(nodes=>nodes.map(n=>n.getAttribute('datetime'))),['2026-12-03','2026-12-02','2026-12-01'])
      const summaries=journal.locator('summary')
      assert.match(await summaries.nth(0).innerText(),/\+25/)
      assert.doesNotMatch(await summaries.nth(1).innerText(),/−150/)
      assert.match(await summaries.nth(1).innerText(),/non confirmée/)
      assert.match(await summaries.nth(3).innerText(),/−2/)
      await summaries.first().focus();await page.keyboard.press('Enter')
      assert.equal(await journal.locator('details[open]').count(),1)
      assert.match(await journal.locator('details[open]').innerText(),/Mouvement confirmé/)
      await page.keyboard.press('Space')
      assert.equal(await journal.locator('details[open]').count(),0)
      assert.doesNotMatch(await journal.innerText(),/private|fixture-sale|fixture-payout/)
      for(const width of [320,360,390,430,768,1024,1280,1440,1920]){
        await page.setViewportSize({width,height:900})
        assert.equal(await journal.evaluate(el=>[el,...el.querySelectorAll('.wallet-journal-row,summary,dd')].every(n=>n.scrollWidth<=n.clientWidth+1)),true)
      }
      await summaries.first().click()
      const journalAxe=await page.evaluate(async()=>window.axe.run('.looga-wallet',{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21a','wcag21aa']}}))
      assert.deepEqual(journalAxe.violations.map(v=>v.id),[])
      await click('Empty journal');await checkJournal('empty',0)
      await click('Invalid journal');await checkJournal('invalid',0)
      await click('Restrict journal');await checkJournal('restricted',0)
      await click('Enable journal');await checkJournal('ready',4)
      await next('Refresh');await checkJournal('refreshing',4)
      await click('Network error');await checkJournal('unavailable',0)
      await next('Switch identity');await checkJournal('loading',0)
      await click('Resolve 2000');await checkJournal('ready',4)
      await next('Refresh');await click('Deny response');await checkJournal('restricted',0)
      report.push({phase,scenario:'transaction-journal-isolation',status:'passed',financialRequests:0,externalRequests:0})
      assert.equal(await storage(),before)
      assert.deepEqual(forbidden,[]);assert.deepEqual(errors,[])
      report.push({phase,scenario:'provider-hook-isolation',status:'passed',financialRequests:0,externalRequests:0})
      await context.close()
    }
    if(mode==='enabled') {
      const context=await browser.newContext()
      await context.addCookies([{name:'ci-signed-out',value:'1',url:origin}])
      const page=await context.newPage()
      await page.goto(origin+'/wallet-preview',{waitUntil:'networkidle'})
      assert.equal(new URL(page.url()).pathname,'/login')
      assert.equal(await page.locator('.looga-wallet').count(),0)
      report.push({phase,scenario:'signed-out',status:'passed'})
      await context.close()
    }
  } finally {
    fs.writeFileSync(path.join(out,phase+'.json'),JSON.stringify(report,null,2))
    await browser.close()
  }
  console.log('WALLET_BROWSER_SUMMARY '+JSON.stringify(report))
}
run().catch(e=>{console.error(e);process.exitCode=1})
