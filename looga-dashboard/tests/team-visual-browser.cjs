const { chromium } = require('playwright'),
  assert = require('node:assert/strict'),
  fs = require('node:fs'),
  path = require('node:path')
const origin = 'http://127.0.0.1:3101',
  out = process.env.TEAM_OUTPUT
async function main() {
  fs.mkdirSync(out, { recursive: true })
  const b = await chromium.launch({ headless: true, executablePath: process.env.CHROMIUM_PATH || undefined })
  try {
    for (const [width, height] of [
      [320, 568],
      [390, 844],
      [768, 1024],
      [1440, 900],
    ]) {
      const c = await b.newContext({ viewport: { width, height } }),
        calls = [],
        errors = []
      let invitations = []
      let rows = [
        {
          id: '11111111-1111-4111-8111-111111111111',
          name: 'Koffi Kouamé',
          is_active: true,
          created_at: '2026-12-01T00:00:00Z',
        },
        { id: 'ci-agent-2', name: 'Awa Traoré', is_active: false, created_at: '2026-12-01T00:00:00Z' },
      ]
      await c.route('**/api/team**', async (r) => {
        const req = r.request(),
          method = req.method(),
          url = new URL(req.url())
        calls.push({ method, path: url.pathname })
        if (url.pathname==='/api/team/invitations' && method==='GET')return r.fulfill({json:{invitations}})
        if (method === 'GET') return r.fulfill({ json: rows })
        if (method === 'PATCH') {
          const data = req.postDataJSON()
          assert.equal(typeof data.is_active, 'boolean')
          rows = rows.map((x) => (url.pathname.endsWith(x.id) ? { ...x, is_active: data.is_active } : x))
          return r.fulfill({ json: { ok: true } })
        }
        if (method === 'POST') {
          const d = req.postDataJSON()
          assert.equal(url.pathname,'/api/team/invitations')
          assert.deepEqual(Object.keys(d).sort(),['action','email','name'])
          assert.equal(d.action,'create')
          invitations=[{...d,id:'fixture',version:1,status:'pending',delivery:'not_sent',expires_at:'2030-01-01T00:00:00Z'}]
          return r.fulfill({ status: 201, json: { ok: true, delivery: 'not_sent' } })
        }
        return r.abort()
      })
      await c.route('**/*', (r) => (new URL(r.request().url()).origin === origin ? r.fallback() : r.abort()))
      const p = await c.newPage()
      p.on('pageerror', (e) => errors.push(e.message))
      assert.equal((await p.goto(origin + '/team')).status(), 200)
      const section = p.locator('.live-team')
      await section.getByRole('link', { name: 'Koffi Kouamé', exact: true }).waitFor()
      await section.getByLabel('Rechercher un agent').fill('traore')
      await section.getByRole('link', { name: 'Awa Traoré', exact: true }).waitFor()
      assert.equal(await section.getByRole('link', { name: 'Koffi Kouamé', exact: true }).count(), 0)
      await section.getByRole('button', { name: 'Réinitialiser' }).click()
      await section.getByRole('button', { name: 'Désactiver', exact: true }).click()
      const dialog = section.getByRole('dialog')
      await dialog.waitFor()
      assert.equal(calls.filter((x) => x.method === 'PATCH').length, 0)
      await p.keyboard.press('Escape')
      await dialog.waitFor({ state: 'hidden' })
      const trigger = section.getByRole('button', { name: 'Désactiver', exact: true })
      await trigger.press('Enter')
      await dialog.waitFor()
      assert.equal(calls.filter((x) => x.method === 'PATCH').length, 0)
      await dialog.getByRole('button', { name: 'Confirmer la désactivation' }).press('Enter')
      await section
        .locator('article')
        .filter({ hasText: 'Koffi Kouamé' })
        .getByText('Inactif', { exact: true })
        .waitFor()
      const first = section.locator('article').filter({ hasText: 'Koffi Kouamé' })
      await first.getByRole('button', { name: 'Activer', exact: true }).click()
      await dialog.getByRole('button', { name: 'Confirmer la réactivation' }).waitFor()
      assert.ok(await dialog.evaluate((el) => el.scrollWidth <= el.clientWidth + 1))
      await dialog.getByText('Annuler').click()
      await section.getByRole('button', { name: '+ Inviter un agent', exact: true }).click()
      await section.getByLabel('Nom complet').fill('Agent CI')
      await section.getByLabel('Email', { exact: true }).fill('ci-agent@example.invalid')
      assert.equal(await section.locator('input[type=password]').count(),0)
      await section.getByRole('button', { name: 'Envoyer l’invitation' }).click()
      await section.getByText('Agent CI',{exact:true}).waitFor()
      await section.getByText('Invitation enregistrée. Aucun e-mail envoyé.').waitFor()
      assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1))
      await p.screenshot({ path: path.join(out, 'live-team-' + width + '.png'), fullPage: true })
      await section.getByRole('link', { name: 'Voir Koffi Kouamé', exact: true }).click()
      await p.waitForURL('**/team/11111111-1111-4111-8111-111111111111')
      await p.locator('.live-team').getByRole('heading', { name: 'Koffi Kouamé', exact: true }).waitFor()
      await p
        .locator('.live-team')
        .getByRole('link', { name: /CI Festival/ })
        .waitFor()
      assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1))
      await p.getByRole('heading', { name: 'Rôles et accès' }).waitFor()
      await p.screenshot({ path: path.join(out, 'live-detail-' + width + '.png'), fullPage: true })
      assert.equal(calls.filter((x) => x.method === 'POST').length, 1)
      assert.equal(calls.filter((x) => x.method === 'PATCH').length, 1)
      await p.route('**/api/team', (r) => r.fulfill({ status: 503, json: { error: 'indisponible' } }))
      await p.goto(origin + '/team')
      await section.getByRole('alert').waitFor()
      assert.equal(await section.getByText('Aucun agent').count(), 0)
      assert.equal(await section.locator('.lt-kpi strong').first().textContent(), '—')
      assert.deepEqual(errors, [])
      await c.close()
      console.log('V06 PASS', width, height)
    }
  } finally {
    await b.close()
  }
}
main().catch((e) => {
  console.error(e)
  process.exitCode = 1
})
