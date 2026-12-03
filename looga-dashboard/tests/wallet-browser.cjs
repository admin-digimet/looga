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
