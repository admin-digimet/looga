const { chromium } = require('playwright'),
  { buildSync } = require('esbuild'),
  fs = require('fs'),
  path = require('path'),
  assert = require('node:assert/strict')
const dir = process.env.LAB_DIR,
  root = path.resolve('looga-dashboard'),
  out = 'docs/organizer/acc01/preuves'
assert(dir)
fs.writeFileSync(dir + '/router.js', 'export const useRouter=()=>({refresh(){}})')
buildSync({
  entryPoints: ['tests/acc01/lab.jsx'],
  jsx: 'automatic',
  outfile: dir + '/lab.js',
  bundle: true,
  define: { 'process.env.NODE_ENV': '"production"' },
  alias: {
    '@': root,
    'next/navigation': dir + '/router.js',
    react: root + '/node_modules/react',
    'react-dom': root + '/node_modules/react-dom',
  },
})
let css =
  '*{box-sizing:border-box}body{margin:0;background:#f8f7f5;font-family:DM,sans-serif;--font-dm-sans:DM;--font-syne:Syne}button,input,select,textarea{font:inherit}button,fieldset{border:none;margin:0;padding:0}a{text-decoration:none}h1,h2,h3,p{margin:0}'
for (const file of fs.readdirSync(root + '/public/fonts/organizer').filter((f) => f.endsWith('woff2')))
  css +=
    '@font-face{font-family:' +
    (file.startsWith('syne') ? 'Syne' : 'DM') +
    ';font-weight:' +
    file.match(/latin-(\d+)/)[1] +
    ';src:url(/' +
    file +
    ')}'
const html =
  '<meta charset="utf-8"><style>' +
  css +
  fs.readFileSync(dir + '/lab.css') +
  '</style><div style="text-align:center;padding:8px;font-size:12px">ACC01 · Simulation locale</div><main id="lab"></main><script src="/lab.js"></script>'
async function main() {
  const browser = await chromium.launch({
    executablePath: process.env.CHROMIUM || '/usr/bin/chromium',
    args: ['--no-sandbox'],
  })
  try {
    for (const width of [390, 768, 1440]) {
      const page = await browser.newPage({ locale: 'fr-FR', viewport: { width, height: 880 } })
      page.setDefaultTimeout(6500)
      const errors = []
      page.on('pageerror', (e) => errors.push(e.message))
      page.on('dialog', (d) => d.accept())
      await page.route('**/*', (route) => {
        const u = new URL(route.request().url()),
          p = u.pathname
        if (u.hostname !== 'localhost') return route.abort()
        if (p.endsWith('.woff2')) return route.fulfill({ path: root + '/public/fonts/organizer' + p })
        if (p === '/lab.js') return route.fulfill({ path: dir + p })
        if (p === '/brand' || p === '/banner')
          return route.fulfill({
            contentType: 'image/svg+xml',
            body: '<svg xmlns="http://www.w3.org/2000/svg" width="800" height="300"><rect width="800" height="300" fill="#28183e"/><circle cx="400" cy="155" r="115" fill="#ff671f"/><path d="M0,110 Q400,400 800,110V300H0" fill="#6048aa"/><text x="400" y="180" text-anchor="middle" font-weight="bold" font-size="96" fill="white">SL</text></svg>',
          })
        return route.fulfill({ contentType: 'text/html', body: html })
      })
      for (let n = 1; n <= 30; n++) {
        await page.goto('http://localhost/?' + n)
        const click = (name) => page.getByRole('button', { name, exact: true }).click()
        if (n < 29 && n !== 25) {
          assert.equal(await page.locator('nav select option').count(), 5)
          assert.equal(await page.locator('a[href="/settings"]').count(), 0)
          const t =
            n >= 10 && n <= 15 ? 1 : n >= 16 && n <= 19 ? 2 : n === 20 ? 3 : n >= 21 && n <= 24 ? 4 : 0
          if (width < 901) await page.locator('nav select').selectOption(String(t))
          else await page.locator('nav button').nth(t).click()
          if (n === 6) {
            await page.locator('input[type=file]').setInputFiles('tests/org07/specimen.png')
            await page.getByAltText('Aperçu de la photo').waitFor()
          }
          if (n === 9) await page.locator('input[type=date]').fill('2000-02-29')
          if (n === 8 || n >= 26) {
            const name = page.getByLabel('Nom', { exact: true })
            assert(await page.getByRole('button', { name: 'Enregistrer', exact: true }).isDisabled())
            await name.fill('Essai-Lagune')
            if (n >= 27) {
              await page.locator('form').evaluate((el) => {
                el.requestSubmit()
                el.requestSubmit()
              })
              if (n === 27) await page.getByRole('heading', { name: 'Camille Essai-Lagune' }).waitFor()
              else {
                await page.getByRole('alert').waitFor()
                assert.equal(await name.inputValue(), 'Essai-Lagune')
              }
              assert.equal(await page.evaluate(() => window.calls), 1)
            }
          }
          if (n === 14) await click('Ajouter le téléphone')
          if (n === 15) await click('Confirmer le numéro')
          if (n === 16 || n === 17) {
            await click('Modifier le mot de passe')
            if (n === 17) {
              await page.getByLabel('Nouveau mot de passe', { exact: true }).fill('a')
              assert(
                await page.getByRole('button', { name: 'Enregistrer le mot de passe' }).isDisabled(),
              )
              await page.getByRole('alert').waitFor()
              await page.getByLabel('Nouveau mot de passe', { exact: true }).evaluate((e) => {
                e.value = ''
              })
            }
          }
          if (n === 18 || n === 19) await page.getByText('Session actuelle').waitFor()
          if (n === 19) await click('Déconnecter tous les autres appareils')
          if (n === 20) assert.equal(await page.locator('.account-panel form').count(), 0)
          if (n >= 22 && n <= 24) {
            await click('Supprimer mon compte')
            if (n > 22) await click('Vérifier les obligations')
            if (n === 23) await page.getByText(/Une organisation dépend/).waitFor()
            if (n === 24) {
              await page.getByLabel('Saisis SUPPRIMER').fill('SUPPRIMER')
              assert(await page.getByRole('button', { name: 'Confirmer la suppression' }).isDisabled())
            }
          }
        }
        if (n === 29) assert(await page.getByText('Retirer mes fonds').isDisabled())
        await page.evaluate(() => document.fonts.ready)
        assert.deepEqual(errors, [])
        const overflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)
        assert(overflow <= 1, [n, width, overflow].join('/'))
        assert.equal(
          await page.locator('input[type=password]').evaluateAll((els) => els.some((e) => e.value)),
          false,
        )
        await page.screenshot({
          path: out + '/' + String(n).padStart(2, '0') + '-' + width + '.jpg',
          type: 'jpeg',
          quality: 78,
          fullPage: true,
        })
      }
      console.log(width, '30 vues, géométrie, navigation, double soumission, états sensibles OK')
      await page.close()
    }
  } finally {
    await browser.close()
  }
}
main().catch((e) => {
  console.error(e)
  process.exitCode = 1
})
