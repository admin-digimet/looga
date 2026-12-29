const {test,before,after}=require('node:test');
const assert=require('node:assert/strict');
const http=require('node:http');
const {spawn}=require('node:child_process');
const {once}=require('node:events');
const path=require('node:path');
let server,port;
before(async()=>{
  server=spawn(process.execPath,[path.join(__dirname,'experience-design-system-server.cjs')],{stdio:['ignore','pipe','pipe']});
  port=await new Promise((resolve,reject)=>{
    let out='';const timer=setTimeout(()=>reject(Error('harness not started')),5000);
    server.once('exit',c=>{clearTimeout(timer);reject(Error('harness exited '+c))});
    server.once('error',e=>{clearTimeout(timer);reject(e)});
    server.stdout.on('data',c=>{out+=c;const m=out.match(/PORT=(\d+)/);if(m){clearTimeout(timer);resolve(+m[1])}});
  });
});
after(async()=>{if(server&&server.exitCode===null){const done=once(server,'exit');server.kill('SIGTERM');await done}});
function call(url,method='GET',host='127.0.0.1:'+port){
  return new Promise((resolve,reject)=>{
    const req=http.request({hostname:'127.0.0.1',port,path:url,method,headers:{Host:host}},r=>{
      const bytes=[];r.on('data',x=>bytes.push(x));r.on('end',()=>resolve({status:r.statusCode,headers:r.headers,body:Buffer.concat(bytes)}));
    });req.on('error',reject);req.end();
  })
}
test('preview and original foundation return distinct safe documents',async()=>{
  const ds=await call('/experience-preview/design-system');assert.equal(ds.status,200);assert.match(ds.body.toString(),/Le design system/);
  const foundation=await call('/experience-preview');assert.equal(foundation.status,200);assert.match(foundation.body.toString(),/Fondations de Looga Experience/);
  assert.match(ds.headers['content-security-policy'],/font-src 'self'/);
});
test('both local font requests have expected bytes and no cookies',async()=>{
  for(const name of ['archivo','inter']){
    const font=await call('/experience/fonts/'+name+'-variable.woff2');assert.equal(font.status,200);assert.equal(font.headers['content-type'],'font/woff2');assert.equal(font.body.subarray(0,4).toString(),'wOF2');assert.equal(font.headers['set-cookie'],undefined);
  }
});
test('no remote host or mutations accepted by the harness',async()=>{
  for(const method of ['POST','PUT','DELETE','PATCH']) assert.equal((await call('/experience-preview/design-system',method)).status,404);
  for(const host of ['example.org','localhost.example.org','192.168.1.2']) assert.equal((await call('/experience-preview/design-system','GET',host)).status,404);
});
test('query data cannot alter the rendered content',async()=>{
  const a=await call('/experience-preview/design-system');
  const b=await call('/experience-preview/design-system?title=%3Cscript%3E&mode=production');
  assert.equal(b.status,200);assert.deepEqual(a.body,b.body);
});
test('no historic route or arbitrary public file is served by the harness',async()=>{
  for(const url of ['/','/tickets','/api/auth','/experience/fonts/other.woff2','/experience-preview/design-system/other']) assert.equal((await call(url)).status,404);
});
