const { chromium } = require('playwright'),
  { buildSync } = require('esbuild'),
  fs = require('fs'),
  path = require('path'),
  assert = require('node:assert/strict')
const dir = process.env.LAB_DIR,
  root = path.resolve('looga-dashboard'),
  out = 'docs/organizer/org07/preuves'
assert(dir)
fs.writeFileSync(dir + '/router.js', 'export const useRouter=()=>({refresh(){}})')
buildSync({
  entryPoints: ['tests/org07/lab.jsx'],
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
  '</style><main></main><script src="/lab.js"></script>'
async function main() {
  const browser = await chromium.launch({
    executablePath: process.env.CHROMIUM || '/usr/bin/chromium',
    args: ['--no-sandbox'],
  })
  try {
    for (const width of [390, 768, 1440]) {
      const page = await browser.newPage({ viewport: { width, height: 880 } })
      page.setDefaultTimeout(3500)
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
      for (let n = 1; n <= 26; n++) {
        await page.goto('http://localhost/?' + n)
        const click = (name) => page.getByRole('button', { name, exact: true }).click()
        if (n < 21) {
          const t = { 4: 1, 5: 1, 6: 2, 7: 3, 16: 5 }[n] || (n >= 10 && n <= 15 ? 4 : 0)
          if (width < 901) await page.locator('nav select').selectOption(String(t))
          else await page.locator('nav button').nth(t).click()
          if (n === 8 || n === 9)
            assert.equal(
              await page.getByRole('progressbar').getAttribute('aria-valuenow'),
              n === 8 ? '40' : '100',
            )
          if (n === 11) {
            await click('Demander la vérification')
            assert(await page.getByText('Envoyer ma demande').isDisabled())
          }
          if (n === 16) {
            assert.equal(await page.locator('[role=switch]:disabled').count(), 7)
            assert.equal(await page.getByText('Enregistrer', { exact: true }).count(), 0)
          }
          if (n >= 17) {
            await page.getByLabel('Nom de l’organisation').fill('Lagune Studio')
            if (n === 18) {
              await page.locator('.org7 form').evaluate((form) => {
                form.requestSubmit()
                form.requestSubmit()
              })
            } else if (n > 17) await click('Enregistrer')
            if (n === 18) await page.locator('[role=status]').waitFor()
            if (n === 18) assert.equal(await page.evaluate(() => window.calls), 1)
            if (n === 19) {
              await page.getByRole('alert').waitFor()
              assert.equal(await page.getByLabel('Nom de l’organisation').inputValue(), 'Lagune Studio')
            }
            if (n === 20) await page.getByRole('dialog').waitFor()
          }
        }
        if (n >= 23 && n <= 25) {
          await click('Consulter')
          if (n === 24) {
            await click('Demander un complément')
            await page.locator('textarea').first().fill('Ajouter un spécimen lisible.')
          }
          if (n === 25) {
            await click('Valider l’organisation')
            await click('Confirmer la décision')
            await page.getByText('Retirer le badge').waitFor()
          }
        }
        if (n === 26) assert(await page.getByText('Retirer mes fonds').isDisabled())
        await page.evaluate(() => document.fonts.ready)
        assert.deepEqual(errors, [])
        const overflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)
        assert(overflow <= 1, [n, width, overflow].join('/'))
        await page.screenshot({
          path: out + '/' + String(n).padStart(2, '0') + '-' + width + '.jpg',
          type: 'jpeg',
          quality: 83,
          fullPage: true,
        })
      }
      await page.goto('http://localhost/?8')
      const save = page.getByRole('button', { name: 'Enregistrer', exact: true })
      assert(await save.isDisabled())
      const name = page.getByLabel('Nom de l’organisation')
      await name.fill('X')
      assert(await save.isDisabled())
      await name.fill('Test')
      await page.getByRole('button', { name: 'Annuler', exact: true }).press('Enter')
      assert.equal(await name.inputValue(), 'Studio Lagune')
      await name.fill('Autre')
      await page.getByRole('button', { name: 'Compléter', exact: true }).nth(1).click()
      await page.getByLabel('Ville principale publique').selectOption('Assinie')
      assert(await save.isEnabled())
      await page.reload()
      assert.equal(await name.inputValue(), 'Studio Lagune')
      console.log(width, '26 captures OK · double envoi, annulation clavier, navigation, rechargement')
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
