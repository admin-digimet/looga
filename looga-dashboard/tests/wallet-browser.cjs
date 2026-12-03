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
      const response = await page.goto(origin+'/wallet-preview',{waitUntil:'networkidle'})
      const wallet = page.locator('.looga-wallet')
      if (mode === 'enabled') {
        await wallet.getByRole('heading',{name:'Portefeuille',exact:true}).waitFor()
        assert.equal(await wallet.getByRole('heading',{level:1}).count(),1)
        assert.equal(await wallet.getByRole('heading',{level:2,name:'Vue d’ensemble',exact:true}).count(),1)
        assert.equal(await wallet.getByRole('heading',{level:3,name:'Informations financières indisponibles',exact:true}).count(),1)
        assert.equal(await wallet.getByText('Ton centre financier Looga.',{exact:true}).count(),1)
        assert.equal(await page.locator('main').count(),1)
        assert.equal(await wallet.locator('.wallet-content > .wallet-header + .wallet-overview').count(),1)
        assert.equal(await wallet.locator('a,[role="button"],[role="tab"],[tabindex="0"]').count(),0)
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
        assert.equal(await wallet.locator('button,input,form').count(),0)
        assert.doesNotMatch(await wallet.innerText(),/FCFA|\d{3,}/)
        assert.equal(await wallet.evaluate(el=>el.scrollWidth<=el.clientWidth+1),true)
        assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth+1),true)
        assert.equal(await page.locator('a[href="/wallet-preview"]').count(),0)
        assert.equal(await page.locator('a[href="/payouts"]').count(),1)
        await page.addScriptTag({path:axe})
        const result = await page.evaluate(async()=>window.axe.run('.looga-wallet',{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21a','wcag21aa']}}))
        assert.deepEqual(result.violations.map(v=>v.id),[])
        await page.screenshot({path:path.join(out,phase+'-'+width+'.png'),fullPage:true})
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
      await wait('state','loading');await wait('amount','none')
      await click('Resolve 1000');await wait('state','ready');await wait('amount',1000);await wait('source','preview')
      await next('Refresh');await wait('state','refreshing');await wait('amount',1000)
      await next('Refresh');await click('Resolve 2000');await wait('state','ready');await wait('amount',2000)
      await click('Resolve aborted');await wait('amount',2000)
      await next('Refresh');await click('Network error');await wait('state','unavailable');await wait('amount',2000)
      await next('Refresh');await click('Malformed');await wait('state','unavailable');await wait('amount',2000)
      await next('Switch identity');await wait('state','loading');await wait('amount','none');await wait('source','none')
      await click('Resolve 1000');await wait('state','ready');await wait('amount',1000)
      await next('Refresh');await click('Deny response');await wait('state','restricted');await wait('amount','none')
      await next('Refresh');await click('Revoke');await wait('state','restricted');await wait('amount','none')
      await click('Resolve aborted');await wait('amount','none')
      await next('Regrant');await wait('state','loading');await wait('amount','none')
      await click('Malformed');await wait('state','unavailable');await wait('amount','none')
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
