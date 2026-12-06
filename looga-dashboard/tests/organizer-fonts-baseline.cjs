/** CI only: identical font delivery in the detached historical wallet worktree. */
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),cp=require('node:child_process')
const app=path.resolve(__dirname,'..'),root=path.resolve(app,'..'),target=path.resolve(process.argv[2]||'.')
assert.notEqual(target,app)
assert.equal(cp.execFileSync('git',['rev-parse','HEAD'],{cwd:target,encoding:'utf8'}).trim(),'15e045fd726a531190c3a472eaa18cc2924b3712')
const oldLayout=cp.execFileSync('git',['show','277704bff0af5cbc9baddcf4517e270c3c986c83:looga-dashboard/app/layout.tsx'],{cwd:root,encoding:'utf8'})
assert.equal(fs.readFileSync(path.join(target,'app/layout.tsx'),'utf8'),oldLayout)
const pkg=JSON.parse(fs.readFileSync(path.join(target,'package.json'),'utf8')),lock=JSON.parse(fs.readFileSync(path.join(target,'package-lock.json'),'utf8'))
const srcPkg=JSON.parse(fs.readFileSync(path.join(app,'package.json'),'utf8')),srcLock=JSON.parse(fs.readFileSync(path.join(app,'package-lock.json'),'utf8'))
for(const name of ['@fontsource/dm-sans','@fontsource/syne']){
 assert.equal(pkg.dependencies[name],undefined);assert.equal(lock.packages['node_modules/'+name],undefined)
 pkg.dependencies[name]=srcPkg.dependencies[name];lock.packages[''].dependencies[name]=srcPkg.dependencies[name];lock.packages['node_modules/'+name]=srcLock.packages['node_modules/'+name]
}
for(const hook of ['predev','prebuild']){
 assert.equal(pkg.scripts[hook],undefined)
 assert.equal(srcPkg.scripts[hook],'node scripts/prepare-organizer-fonts.cjs')
 pkg.scripts[hook]=srcPkg.scripts[hook]
}
fs.writeFileSync(path.join(target,'package.json'),JSON.stringify(pkg,null,2)+'\n')
fs.writeFileSync(path.join(target,'package-lock.json'),JSON.stringify(lock,null,2)+'\n')
fs.mkdirSync(path.join(target,'scripts'),{recursive:true})
for(const file of ['app/layout.tsx','app/fonts.css','scripts/prepare-organizer-fonts.cjs'])fs.copyFileSync(path.join(app,file),path.join(target,file))
const changed=cp.execFileSync('git',['status','--porcelain','--untracked-files=all'],{cwd:target,encoding:'utf8'}).split('\n').filter(Boolean).map(line=>line.slice(3).trim()).sort()
assert.deepEqual(changed,['looga-dashboard/app/fonts.css','looga-dashboard/app/layout.tsx','looga-dashboard/package-lock.json','looga-dashboard/package.json','looga-dashboard/scripts/prepare-organizer-fonts.cjs'])
console.log('PASS R23.18 historical source preserved; only common font delivery overlaid in CI worktree')
