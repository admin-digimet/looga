const { chromium } = require('playwright'),
  assert = require('node:assert/strict'),
  { randomBytes } = require('node:crypto')
const origin = 'http://127.0.0.1:3101'
async function run() {
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined })
  try {
    for (const width of [390, 1440]) {
      const page = await browser.newPage({ viewport: { width, height: 850 } })
      const token = randomBytes(32).toString('hex'),
        pass = randomBytes(16).toString('hex') + 'Aa1!'
      let accepted = 0
      await page.route('**/*', async (route) => {
        const url = new URL(route.request().url())
        if (url.origin !== origin) return route.abort()
        if (url.pathname !== '/auth/agent/activate') return route.continue()
        const body = route.request().postDataJSON()
        assert.ok(body.token === token)
        if (body.action === 'accept') accepted++
        return route.fulfill({
          json:
            body.action === 'inspect'
              ? { email: 'agent@example.invalid', organization: 'Test' }
              : body.action === 'signup'
                ? { registered: true }
                : { ok: true },
        })
      })
      await page.goto(origin + '/auth/agent#' + token)
      await page.locator('[name=password]').fill(pass)
      assert.ok(!page.url().includes(token))
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
      await page.locator('[name=confirm]').fill(pass)
      await page.getByText('Créer mon compte', { exact: true }).click()
      await page.getByText('Se connecter et accepter').waitFor()
      await page.locator('[name=password]').fill(pass)
      await page.getByText('Se connecter et accepter').click()
      await page.getByText('Compte rattaché').waitFor()
      assert.equal(accepted, 1)
      if (process.env.TEAM_OUTPUT)
        await page.screenshot({ path: process.env.TEAM_OUTPUT + '/activation-' + width + '.png' })
      console.log(width, 'signup + accept, fragment cleared, mock OK')
      await page.close()
    }
  } finally {
    await browser.close()
  }
}
run().catch((e) => {
  console.error(e.name)
  process.exitCode = 1
})
