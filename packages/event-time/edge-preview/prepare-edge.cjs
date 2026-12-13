// Applies a reviewed, exact-anchor patch to local Supabase CLI downloads only.
const fs=require('node:fs'),path=require('node:path');
const plan=require('./patch-plan.json');
const root=process.argv[2];if(!root)throw Error('Usage: node prepare-edge.cjs <supabase/functions directory>');
const result=[];
for(const [slug,changes] of Object.entries(plan.changes)){
 const file=path.join(root,slug,'index.ts');let source=fs.readFileSync(file,'utf8');
 for(const p of changes){const count=source.split(p.before).length-1;if(count!==p.count)throw Error(slug+': source drift; inspect version before applying');source=source.split(p.before).join(p.after)}
 if(slug==='events')source='import { normalizeEventWrite } from "../_shared/event-time-write.ts";\n'+source;
 result.push({file,source});
}
// Validate every source before writing any file; never contacts Supabase.
const shared=path.join(root,'_shared'),dest=path.join(shared,'event-time');
const sources=['types','conversion','validation','lifecycle','formatters','periods','index'];
const copied=sources.map(n=>({file:path.join(dest,n+'.ts'),source:fs.readFileSync(path.join(__dirname,'..',n+'.ts'),'utf8').replace(/from '\.\/([a-z-]+)'/g,"from './$1.ts'")}));
const adapter=fs.readFileSync(path.join(__dirname,'../../../looga-dashboard/lib/api/eventTemporalWrite.ts'),'utf8').replace("from '../../../packages/event-time'","from './event-time/index.ts'");
fs.mkdirSync(dest,{recursive:true});
for(const f of [...result,...copied,{file:path.join(shared,'event-time-write.ts'),source:adapter}])fs.writeFileSync(f.file,f.source);
console.log('Four local candidate entrypoints prepared. No deployment performed.');
