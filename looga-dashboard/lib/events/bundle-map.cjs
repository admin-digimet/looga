// CI-only Webpack instrumentation. No source maps or production runtime changes.
const fs=require('node:fs'),path=require('node:path')
const config='next.config.ts'
const source=fs.readFileSync(config,'utf8')
const marker='/* config options here */'
if(!source.includes(marker))throw Error('Webpack instrumentation anchor missing')
const plugin=`webpack(config, {isServer}) {
    if (!isServer && process.env.LOOGA_BUNDLE_MAP_DIR) {
      config.plugins.push({apply(compiler: any) {
        compiler.hooks.done.tap('LoogaBundleMap', (stats: any) => {
          const fs = require('node:fs')
          const path = require('node:path')
          const out=process.env.LOOGA_BUNDLE_MAP_DIR!
          fs.mkdirSync(out,{recursive:true})
          const json=stats.toJson({all:false,assets:true,chunks:true,chunkModules:true,modules:true,nestedModules:true,ids:true,entrypoints:true,modulesSpace:Infinity,chunkModulesSpace:Infinity,nestedModulesSpace:Infinity,groupModulesByAttributes:false,groupModulesByCacheStatus:false,groupModulesByExtension:false,groupModulesByLayer:false,groupModulesByPath:false,groupModulesByType:false,groupModulesByOrigin:false})
          fs.writeFileSync(path.join(out,'webpack-client.json'),JSON.stringify(json))
          const flatten=(modules:any[]):any[]=>modules.flatMap(m=>[...(m.name?[{name:m.name,size:m.size??0}]:[]),...flatten(m.modules??[]),...flatten(m.children??[])])
          const chunks=(json.chunks??[]).map((c:any)=>({id:c.id,files:c.files,initial:c.initial,modules:flatten(c.modules??[])}))
          fs.writeFileSync(path.join(out,'chunk-map.json'),JSON.stringify(chunks,null,2))
          for(const c of chunks){
            const modules=c.modules.filter((m:any)=>!m.name.includes(' + ')).sort((a:any,b:any)=>b.size-a.size)
            console.log('BUNDLE_MAP '+JSON.stringify({phase:process.env.LOOGA_BUNDLE_PHASE,id:c.id,files:c.files,initial:c.initial,moduleCount:modules.length,top:modules.slice(0,12),chart:modules.filter((m:any)=>/recharts|RevenueChart/.test(m.name)).length,css:modules.filter((m:any)=>/\\.css/.test(m.name)).map((m:any)=>m.name).slice(0,20)}))
          }
        })
      }})
    }
    return config
  },`
fs.writeFileSync(config,source.replace(marker,plugin))
