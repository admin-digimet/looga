const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { spawn } = require('node:child_process');
const { once } = require('node:events');
const http = require('node:http');
const path = require('node:path');
let server, port;
before(async () => {
  server=spawn(process.execPath,[path.join(__dirname,'experience-foundation-server.cjs')],{stdio:['ignore','pipe','pipe']});
  let out='';
  port=await new Promise((resolve,reject)=>{
    const timer=setTimeout(()=>reject(new Error('Local test server did not start')),5000);
    server.once('error',error=>{clearTimeout(timer);reject(error)});
    server.once('exit',code=>{clearTimeout(timer);reject(new Error('Harness exited: '+code))});
    server.stdout.on('data',chunk=>{
      out+=chunk;
      const m=out.match(/PORT=(\d+)/);
      if(m){clearTimeout(timer);resolve(Number(m[1]))}
    });
  });
});
after(async () => {
  if(server && server.exitCode===null){const done=once(server,'exit');server.kill('SIGTERM');await done}
});
function call({method='GET',url='/experience-preview',host}={}) {
  return new Promise((resolve,reject)=>{
    const req=http.request({hostname:'127.0.0.1',port,path:url,method,headers:{Host:host||'127.0.0.1:'+port}},response=>{
      let body='';response.setEncoding('utf8');response.on('data',data=>body+=data);
      response.on('end',()=>resolve({status:response.statusCode,headers:response.headers,body}));
    });
    req.on('error',reject);req.end();
  });
}
test('GET: actual local HTTP returns the isolated HTML',async()=>{
  const r=await call();assert.equal(r.status,200);assert.match(r.body,/Fondations de Looga Experience/);
  assert.match(r.headers['content-security-policy'],/connect-src 'none'/);
  assert.match(r.headers['cache-control'],/no-store/);
  assert.equal(r.headers['set-cookie'],undefined);
});
test('requests to legacy routes are not handled by the isolated harness',async()=>{
  for(const url of ['/','/search','/events/fixture','/tickets','/api/avatar']){
    const r=await call({url});assert.equal(r.status,404);assert.equal(r.body,'Introuvable');
  }
});
test('spoofed external, LAN and similar hosts do not pass gate',async()=>{
  for(const host of ['public.example','localhost.example.com','192.168.1.1']){
    const r=await call({host});assert.equal(r.status,404);assert.equal(r.body,'Introuvable');
  }
});
test('local non-GET requests never change state',async()=>{
  for(const method of ['POST','PUT','DELETE','PATCH']) {
    const r=await call({method});assert.equal(r.status,404);assert.equal(r.headers['set-cookie'],undefined);
  }
});
test('query parameters are not interpreted as data or permissions',async()=>{
  const plain=await call();
  const query=await call({url:'/experience-preview?title=%3Cscript%3E&account=synthetic&enabled=0'});
  assert.equal(query.status,200);
  assert.equal(query.body,plain.body);
  assert.doesNotMatch(query.body,/<script\b|account=synthetic/);
});
