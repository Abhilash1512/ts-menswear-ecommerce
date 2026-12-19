const http = require('node:http');
const SITE = 'https://tsmenwear.netlify.app';
const BACKEND = 'http://127.0.0.1:3001';
const allowed = new Set(['GET /api/products','GET /api/auth/me','POST /api/auth/google','POST /api/auth/logout']);
let windowStart = Date.now(), attempts = 0;
const server = http.createServer(async (req,res) => {
  res.setHeader('Cache-Control','no-store');
  res.setHeader('X-Content-Type-Options','nosniff');
  res.setHeader('Content-Type','application/json');
  const fail = (status,error) => {res.statusCode=status;res.end(JSON.stringify({error}));};
  try {
    const path = new URL(req.url,'http://127.0.0.1:3002').pathname;
    if (req.method === 'GET' && path === '/health') return res.end(JSON.stringify({success:true,gateway:'Running'}));
    if (!allowed.has(req.method+' '+path)) return fail(403,'Access denied');
    const headers = {'x-forwarded-proto':'https','x-forwarded-host':'tsmenwear.netlify.app'};
    let body;
    if (path.startsWith('/api/auth/')) {
      if (req.headers.origin && req.headers.origin !== SITE) return fail(403,'Access denied');
      if (req.headers.cookie) headers.cookie=req.headers.cookie;
      if (req.method === 'POST') {
        if (req.headers.origin !== SITE) return fail(403,'Origin denied');
        headers.origin=SITE;
        if (path.endsWith('/google')) {
          if(Date.now()-windowStart>=60000){windowStart=Date.now();attempts=0;}
          if(++attempts>30)return fail(429,'Try again in one minute');
          if (!/^application\/json(?:;|$)/i.test(req.headers['content-type']||'')) return fail(415,'JSON required');
          headers['content-type']='application/json';
        }
        const chunks=[];let size=0;
        for await (const chunk of req) {size+=chunk.length;if(size>32768){fail(413,'Body too large');return;}chunks.push(chunk);}
        body=Buffer.concat(chunks);
      }
    }
    const upstream=await fetch(BACKEND+path,{method:req.method,headers,body,redirect:'error',signal:AbortSignal.timeout(15000)});
    const payload=await upstream.text();
    res.statusCode=upstream.status;
    res.setHeader('Content-Type',upstream.headers.get('content-type')||'text/plain');
    if(path.startsWith('/api/auth/')) {
      const cookies=upstream.headers.getSetCookie().filter(c=>c.startsWith('ts_customer_session='));
      if(cookies.length)res.setHeader('Set-Cookie',cookies.map(c=>/;\s*Secure(?:;|$)/i.test(c)?c:c+'; Secure'));
    }
    res.end(payload);
  } catch {if(!res.headersSent)fail(502,'Backend unavailable');else res.end();}
});
server.requestTimeout=20000;
server.listen(3002,'127.0.0.1',()=>console.log('TS Menswear Public Gateway Running on http://127.0.0.1:3002'));
