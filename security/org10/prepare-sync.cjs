// Offline export only. This script never connects to a database.
const fs = require('node:fs')
const path = require('node:path')
const crypto = require('node:crypto')
const dir = __dirname
const files = fs.readdirSync(dir).filter(f => /^\d{14}_org10_.*\.sql$/.test(f)).sort()
const versions = files.map(f => f.slice(0, 14))
if (files.length !== 8 || new Set(versions).size !== files.length) throw new Error('Migrations ORG10 incomplètes.')
const manifest = files.map(file => ({
  file, version: file.slice(0, 14),
  sha256: crypto.createHash('sha256').update(fs.readFileSync(path.join(dir, file))).digest('hex'),
}))
const args = process.argv.slice(2)
if (!args.length) {
  process.stdout.write(JSON.stringify({ mode: 'offline', migrations: manifest }, null, 2) + '\n')
} else {
  if (args.length !== 2 || args[0] !== '--out') throw new Error('Usage : node prepare-sync.cjs [--out répertoire]')
  const out = path.resolve(args[1])
  if (fs.existsSync(out)) throw new Error('Le répertoire de sortie doit être nouveau.')
  fs.mkdirSync(out, { recursive: false })
  for (const file of files) fs.copyFileSync(path.join(dir, file), path.join(out, file), fs.constants.COPYFILE_EXCL)
  fs.writeFileSync(path.join(out, 'manifest.json'), JSON.stringify({ mode: 'offline', migrations: manifest }, null, 2) + '\n', { flag: 'wx' })
  process.stdout.write('Export local terminé. Aucun accès à une base.\n')
}
