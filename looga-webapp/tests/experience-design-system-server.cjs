require('./experience-design-system-loader.cjs');
const http=require('node:http');
const fs=require('node:fs');
const path=require('node:path');
const {createDesignSystemResponse}=require('../lib/experience/design-system-preview.ts');
const {EXPERIENCE_FONT_PATHS}=require('../lib/experience/design-system.ts');
const {createExperiencePreviewResponse}=require('../lib/experience/foundation.ts');
const env={mode:'development',enabled:'1'};
const server=http.createServer(async(req,res)=>{
  try {
    const url=new URL('http://'+req.headers.host+req.url);
    if (req.method==='GET' && EXPERIENCE_FONT_PATHS.includes(url.pathname) && ['localhost','127.0.0.1','[::1]'].includes(url.hostname)){
      res.writeHead(200,{'content-type':'font/woff2','cache-control':'no-store','x-content-type-options':'nosniff'});
      res.end(fs.readFileSync(path.join(__dirname,'../public',url.pathname)));return;
    }
    const request=new Request(url,{method:req.method});
    const response=url.pathname==='/experience-preview'?createExperiencePreviewResponse(request,env):createDesignSystemResponse(request,env);
    res.writeHead(response.status,Object.fromEntries(response.headers));res.end(Buffer.from(await response.arrayBuffer()));
  }catch{res.writeHead(400,{'cache-control':'no-store'});res.end('Invalid request')}
});
server.listen(0,'127.0.0.1',()=>console.log('PORT='+server.address().port));
process.on('SIGTERM',()=>server.close(()=>process.exit(0)));
