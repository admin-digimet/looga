// Offline export only. This script never connects to a database.
const fs = require('node:fs')
const path = require('node:path')
const crypto = require('node:crypto')
const dir = __dirname
const files = fs.readdirSync(dir).filter(f => /^\d{14}_org10_.*\.sql$/.test(f)).sort()
const versions = files.map(f => f.slice(0, 14))
if (files.length !== 13 || new Set(versions).size !== files.length) throw new Error('Migrations ORG10 incomplètes.')
// Hash and export the same UTF-8 SQL bytes on Windows and Linux.
const canonicalSql = file => fs.readFileSync(path.join(dir, file), 'utf8').replace(/\r\n/g, '\n')
const manifest = files.map(file => ({
  file, version: file.slice(0, 14),
  sha256: crypto.createHash('sha256').update(canonicalSql(file), 'utf8').digest('hex'),
}))
const args = process.argv.slice(2)
if (!args.length) {
  process.stdout.write(JSON.stringify({ mode: 'offline', migrations: manifest }, null, 2) + '\n')
} else {
  if (args.length !== 2 || args[0] !== '--out') throw new Error('Usage : node prepare-sync.cjs [--out répertoire]')
  const out = path.resolve(args[1])
  if (fs.existsSync(out)) throw new Error('Le répertoire de sortie doit être nouveau.')
  fs.mkdirSync(out, { recursive: false })
  for (const file of files) fs.writeFileSync(path.join(out, file), canonicalSql(file), { flag: 'wx' })
  fs.writeFileSync(path.join(out, 'manifest.json'), JSON.stringify({ mode: 'offline', migrations: manifest }, null, 2) + '\n', { flag: 'wx' })
  process.stdout.write('Export local terminé. Aucun accès à une base.\n')
}
