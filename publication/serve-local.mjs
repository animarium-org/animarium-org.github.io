// Static localhost server for the local Animarium checkout. No response rewriting.
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import {fileURLToPath} from 'node:url';
const root=fs.realpathSync(fileURLToPath(new URL('../',import.meta.url)));
const types={html:'text/html; charset=utf-8',js:'text/javascript',mjs:'text/javascript',css:'text/css',json:'application/json',pdf:'application/pdf',png:'image/png',svg:'image/svg+xml',webp:'image/webp',jpg:'image/jpeg',jpeg:'image/jpeg',woff2:'font/woff2',woff:'font/woff',ico:'image/x-icon',txt:'text/plain; charset=utf-8',zip:'application/zip',xml:'application/xml'};
export const server=http.createServer((req,res)=>{
 const fail=(status=404)=>{res.writeHead(status);res.end()};
 if(!['127.0.0.1:'+server.address().port,'localhost:'+server.address().port].includes(req.headers.host))return fail(403);
 if(!['GET','HEAD'].includes(req.method))return fail(405);
 let url;
 try{url=decodeURIComponent(req.url.split('?')[0])}catch{return fail(400)}
 if(!/^\/[a-zA-Z0-9._/-]*$/.test(url)||/\/\.|\/\/|\.\.|\/_meta\b|__staging__|__backup__|__previous__/.test(url))return fail();
 if(url.startsWith('/publication/')&&!/^\/publication\/(?:reader-shell-v1\/style\.css|ai-reader-v1\/(?:reader\.js|related\.js|related\.css|style\.css))$/.test(url))return fail();
 try{
   let file=fs.realpathSync(path.join(root,url));
   if(fs.statSync(file).isDirectory()){
     if(!url.endsWith('/')){res.writeHead(301,{Location:url+'/'+req.url.slice(req.url.split('?')[0].length)});res.end();return}
     file=fs.realpathSync(path.join(file,'index.html'));
   }
   const ext=path.extname(file).slice(1),stat=fs.statSync(file);
   if(!file.startsWith(root+path.sep)||!stat.isFile()||!Object.hasOwn(types,ext))return fail();
   res.writeHead(200,{'Content-Type':types[ext],'Content-Length':stat.size,'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'});
   if(req.method==='HEAD')res.end();else fs.createReadStream(file).on('error',()=>res.destroy()).pipe(res);
 }catch{fail()}
});
if(process.argv[1] && path.resolve(process.argv[1])===fileURLToPath(import.meta.url))server.listen(8765,'127.0.0.1',()=>console.log('http://127.0.0.1:8765/'));
