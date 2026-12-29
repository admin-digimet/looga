/** Test-only loopback HTTP harness; not a substitute for the Next runtime. */
const http = require('node:http');
const { createExperiencePreviewResponse } = require('../lib/experience/foundation.ts');
const env = {mode:'development',enabled:'1'};
const server = http.createServer(async (req,res) => {
  try {
    const request = new Request('http://' + req.headers.host + req.url, {method:req.method});
    const response = createExperiencePreviewResponse(request,env);
    res.writeHead(response.status, Object.fromEntries(response.headers));
    res.end(Buffer.from(await response.arrayBuffer()));
  } catch {
    res.writeHead(400,{'cache-control':'no-store'});res.end('Invalid request');
  }
});
server.listen(0,'127.0.0.1',() => console.log('PORT=' + server.address().port));
process.on('SIGTERM',()=>server.close(()=>process.exit(0)));
