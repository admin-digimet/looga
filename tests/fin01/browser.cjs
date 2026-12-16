const { chromium } = require('playwright'),
  assert = require('node:assert/strict'),
  fs = require('node:fs')
const origin = 'http://127.0.0.1:3210',
  folder = 'docs/finance/fin01/preuves/'
const date = '2026-10-14T18:10:00Z'
const sale = {
  type: 'Vente',
  id: 'LAB-V01',
  event: 'Festival des lumières',
  eventId: 'festival',
  date,
  quantity: 12,
  gross: 120000,
  fee: 9600,
  net: 110400,
  status: 'Confirmée',
}
const snapshot = {
  scope: 'lab',
  org: 'org',
  uid: 'test',
  asOf: date,
  anomaly: false,
  summary: { gross: 1000000, fees: 80000, net: 920000, paid: 200000, held: 50000, available: 670000 },
  entries: [
    sale,
    ...Array.from({ length: 11 }, (_, i) => ({
      ...sale,
      id: 'LAB-S' + (i + 10),
      event: 'Scène Abidjan',
      eventId: 'scene',
      quantity: 8,
      gross: 80000,
      fee: 6400,
      net: 73600,
      date: '2026-10-12T18:' + String(10 + i) + ':00Z',
    })),
    { type: 'Reversement', id: 'LAB-R2', date, status: 'Effectué', net: -200000 },
  ],
  payouts: ['En attente', 'Effectué', 'Refusé', 'En cours'].map((status, i) => ({
    status,
    id: 'LAB-R' + (i + 1),
    date,
    method: ['Wave', 'MTN MoMo', 'Orange Money', 'Moov Money'][i],
    amount: [30000, 200000, 10000, 20000][i],
    mask: '•••• 0000',
    paidAt: i === 1 ? date : null,
  })),
}
;(async () => {
  const browser = await chromium.launch({ executablePath: '/usr/bin/chromium', args: ['--no-sandbox'] })
  try {
    for (const width of [390, 768, 1440]) {
      const p = await browser.newPage({ viewport: { width, height: width === 390 ? 844 : 1000 } })
      p.setDefaultTimeout(15000)
      let calls = 0,
        status = 200,
        payload = snapshot,
        posts = 0,
        issues = []
      p.on('pageerror', (e) => issues.push(e.message.slice(0, 90)))
      await p.route('**/*', async (r) => {
        const u = new URL(r.request().url())
        if (u.origin !== origin) return r.abort()
        if (u.pathname.startsWith('/api/') && r.request().method() !== 'GET') {
          posts++
          return r.abort()
        }
        if (u.pathname === '/api/wallet') {
          calls++
          await new Promise((res) => setTimeout(res, 120))
          if (status === 307)
            return r.fulfill({ status: 200, contentType: 'text/html', body: '<html>Connexion</html>' })
          return r.fulfill({ status, json: status === 200 ? payload : {} })
        }
        return r.continue()
      })
      const button = (name) => p.getByRole('button', { name, exact: true })
      const click = (name) => button(name).click()
      const shot = async (name) => {
        await p.waitForTimeout(250)
        assert(
          await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
          name + ' overflow',
        )
        await p.screenshot({ path: folder + width + '-' + name + '.jpg', quality: 79 })
      }
      const goto = async (path) => {
        await p.goto(origin + path)
        await p.evaluate(() => document.fonts.ready)
      }
      await goto('/payouts')
      await button('Afficher les montants').waitFor()
      assert.equal(await button('Retirer mes fonds').isDisabled(), true)
      assert.equal(await p.locator('dialog').count(), 0)
      assert.equal(calls, 1)
      await shot('01-masque')
      await button('Afficher les montants').press('Enter')
      await p
        .locator('.fin-amount')
        .filter({ hasText: /670.000/ })
        .waitFor()
      await shot('02-visible')
      await p.reload()
      await button('Masquer les montants').waitFor()
      await p
        .locator('.fin-grid')
        .first()
        .evaluate((el) => el.scrollIntoView({ block: 'center' }))
      await shot('03-synthese')
      const before = calls
      await click('Transactions')
      await p.getByRole('heading', { name: 'Transactions' }).evaluate((el) => el.scrollIntoView())
      await shot('04-transactions')
      await p
        .getByRole('button', { name: /Festival des lumières/ })
        .first()
        .click()
      await shot('05-detail')
      await p.keyboard.press('Escape')
      await click('Masquer les montants')
      await p
        .getByRole('button', { name: /Festival des lumières/ })
        .first()
        .click()
      assert(!/110.400|120.000|9.600/.test(await p.locator('dialog').innerText()))
      await p.keyboard.press('Escape')
      await click('Afficher les montants')
      await click('Suivant')
      await click('Précédent')
      await p.getByRole('searchbox').fill('festival')
      assert.equal(await p.locator('.fin-line').count(), 1)
      for (const format of ['CSV', 'Excel']) {
        p.once('dialog', (d) => d.accept())
        const [file] = await Promise.all([p.waitForEvent('download'), click('Exporter ' + format)])
        const text = fs.readFileSync(await file.path(), 'utf8')
        assert(text.includes('110400') && !text.includes('Scène Abidjan'))
      }
      await p.getByRole('searchbox').clear()
      await p.getByLabel('Tri', { exact: true }).selectOption('1')
      assert.match(await p.locator('.fin-line').first().innerText(), /Scène/)
      await p.getByLabel('Type', { exact: true }).selectOption('Reversement')
      assert.equal(await p.locator('.fin-line').count(), 1)
      await click('Reversements')
      await p.getByRole('heading', { name: 'Reversements' }).evaluate((el) => el.scrollIntoView())
      await shot('06-reversements')
      await p.getByLabel('Statut', { exact: true }).selectOption('Refusé')
      assert.equal(await p.locator('.fin-line').count(), 1)
      await click('Documents')
      await p.getByRole('heading', { name: 'Mes documents' }).evaluate((el) => el.scrollIntoView())
      await shot('07-documents')
      await p.locator('summary').first().press('Enter')
      await p.locator('details[open]').waitFor()
      await p
        .getByRole('heading', { name: 'Comprendre mon portefeuille' })
        .evaluate((el) => el.scrollIntoView())
      await shot('08-faq')
      assert.equal(calls, before)
      status = 503
      await p.evaluate(() => {
        for (let i = 0; i < 4; i++) window.dispatchEvent(new Event('online'))
      })
      await button('Réessayer').waitFor()
      assert.equal(calls, before + 1)
      assert.match(await p.locator('.fin-amount').innerText(), /670.000/)
      await p.evaluate(() => scrollTo(0, 0))
      await shot('12-erreur')
      status = 200
      payload = {
        ...snapshot,
        entries: [],
        payouts: [],
        summary: { available: 0, gross: 0, net: 0, fees: 0, held: 0, paid: 0 },
      }
      await click('Réessayer')
      await button('Réessayer').waitFor({ state: 'hidden' })
      await click('Transactions')
      await p
        .locator('.fin-empty')
        .first()
        .evaluate((el) => el.scrollIntoView({ block: 'center' }))
      await shot('13-vide')
      await p.evaluate(() => window.signOutLab())
      await p.locator('.fin-card').waitFor({ state: 'hidden' })
      await p.reload()
      await button('Afficher les montants').waitFor()
      payload = { ...snapshot, org: 'other' }
      await click('Actualiser')
      await p.locator('.fin-card').waitFor({ state: 'hidden' })
      payload = snapshot
      await p.reload()
      await button('Afficher les montants').waitFor()
      status = 307
      await click('Actualiser')
      await p.locator('.fin-card').waitFor({ state: 'hidden' })
      status = 200
      console.log(width, 'wallet OK, calls', calls, 'tabs 0, online x4 coalesced')
      await goto('/simulation')
      await click('Retrait fictif')
      await p.getByLabel('Montant à retirer').fill('999')
      assert(await button('Continuer').isDisabled())
      await p.getByLabel('Montant à retirer').fill('670001')
      assert(await button('Continuer').isDisabled())
      await click('Retirer la totalité')
      assert(await button('Continuer').isEnabled())
      await p.getByLabel('Montant à retirer').fill('50000')
      await shot('09-retrait')
      await click('Continuer')
      await p.getByLabel('Numéro +225').fill('000')
      await p.getByLabel('Nom et prénom').fill('Compte Fictif')
      assert(await button('Continuer').isDisabled())
      await p.getByLabel('Numéro +225').fill('0000000000')
      await click('Enregistrer')
      await click('Ajouter un compte')
      await p.getByLabel('Opérateur').selectOption('Moov Money')
      await p.getByLabel('Numéro +225').fill('0000000001')
      await p.getByLabel('Nom et prénom').fill('Agent Démo')
      await click('Enregistrer')
      await button('Par défaut').last().click()
      await click('Modifier')
      await button('Supprimer').first().click()
      await shot('10-mobile-money')
      await click('Continuer')
      assert(await button('Confirmer le retrait').isDisabled())
      await click('Retour')
      await click('Continuer')
      await p.getByRole('checkbox').check()
      await shot('11-confirmation')
      await button('Confirmer le retrait').evaluate((el) => {
        el.click()
        el.click()
      })
      await p.getByText(/620.000/).waitFor()
      assert.equal(posts, 0)
      assert.deepEqual(issues, [])
      console.log(width, 'simulation OK, no API writes, no overflow, 13 captures')
      await p.close()
    }
  } finally {
    await browser.close()
  }
})()
